'use client'

// ====================================================
// /spacetrain — สเตจรถไฟอวกาศ (Space Train) จากข้อมูลเกมของเรา
//   ข้อมูล: /api/space-train (ซีซั่น แผนที่ สเตจ รางวัล กติกา ข้อความ) · /api/space-train/<แผนที่>-<สเตจ> (ราง — โหลดตอนเลือกสเตจ)
//   ที่มา/กติกาของข้อมูล: src/lib/spaceTrain.ts
//   หัวหน้า = ชานชาลาอวกาศของเกม (space_train_ui spacetrain_result_bg) + โลโก้โหมด
//   → เลือก Train 1–10 + ระดับ → บัฟธาตุ / ค่าตั๋ว / พลังแนะนำ / รางวัล → แผนผังราง 2 เลน
//   → รางวัล (กล่องดาว / รางวัลสเตจ / อันดับ) · เรนเจอร์ให้เช่า · ศัตรู · วิธีเล่น
//   วันเริ่ม-จบซีซั่น = เซิร์ฟเวอร์เกมส่งมา ไม่อยู่ในไฟล์เกม → ไม่แสดง
// ?s=2612 → ซีซั่นนั้น · ?t=3 → Train 3 · ?d=easy|normal|hard
// ====================================================

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch } from '@/lib/staticApi'
import type { TIcon } from '@/lib/infinityTower'
import type { SpaceTrainIndex, SpaceTrainStageLines, StDiff, StDiffInfo, StLineStats, StMap, StSeason } from '@/lib/spaceTrain'
import { GameIcon } from '../infinity-tower/atlas'
import SiteHeader from '@/components/SiteHeader'
import { Chip, fmt, H, ItemIcon, tx, type L, type Tfn } from '../main-stage/StageParts'
import { COUNTER, DIFF_NAME, DIFF_TONE, diffRate, EL_TONE, ElIcon, elName, enemyThumb, IC, itemIcon, storyImg, titleIcon } from './StParts'
import { Enemies, HowTo, Rentals, Rewards, Section } from './StSections'
import { SFX } from '@/contexts/SoundContext'

const StTrack = dynamic(() => import('./StTrack'), { ssr: false })
const DIFFS: StDiff[] = ['EASY', 'NORMAL', 'HARD']

export default function SpaceTrainPage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])

  const [data, setData] = useState<SpaceTrainIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [ym, setYm] = useState<string | null>(null)
  const [seq, setSeq] = useState(1)
  const [diff, setDiff] = useState<StDiff>('HARD')

  useEffect(() => {
    apiFetch('/api/space-train').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: SpaceTrainIndex) => {
        setData(d)
        const q = new URLSearchParams(location.search)
        const s = q.get('s'), t = Number(q.get('t')), dq = (q.get('d') ?? '').toUpperCase()
        setYm(d.seasons.some(x => x.ym === s) ? s : d.current ?? d.seasons.at(-1)?.ym ?? null)
        if (t >= 1 && t <= 10) setSeq(t)
        if ((DIFFS as string[]).includes(dq)) setDiff(dq as StDiff)
      }).catch(() => setFailed(true))
  }, [])

  const season = useMemo(() => data?.seasons.find(s => s.ym === ym) ?? null, [data, ym])
  const map = useMemo(() => (season?.map ? data?.maps.find(m => m.id === season.map) ?? null : null), [data, season])
  const stage = map?.stages.find(s => s.seq === seq) ?? map?.stages[0] ?? null
  const info = stage?.diffs.find(d => d.diff === diff) ?? stage?.diffs.at(-1) ?? null
  const isCurrent = !!season && season.ym === data?.current
  const seasonsDesc = useMemo(() => [...(data?.seasons ?? [])].reverse(), [data])

  // จำตัวเลือกไว้ใน URL
  useEffect(() => {
    if (!data || !ym) return
    const u = new URL(location.href)
    if (ym !== data.current) u.searchParams.set('s', ym); else u.searchParams.delete('s')
    if (seq !== 1) u.searchParams.set('t', String(seq)); else u.searchParams.delete('t')
    if (diff !== 'HARD') u.searchParams.set('d', diff.toLowerCase()); else u.searchParams.delete('d')
    history.replaceState(null, '', u)
  }, [data, ym, seq, diff])

  const monthOf = (s: StSeason | { ym: string }, style: 'long' | 'short' = 'long') =>
    new Date(2000 + Number(s.ym.slice(0, 2)), Number(s.ym.slice(2)) - 1, 1).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { month: style, year: 'numeric' })

  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader icon="/home-icons/mission-spacetrain.webp" title={data ? tx(data.ui.EVENT_TITLE_SPACE_TRAIN, lang) || 'Space Train' : 'Space Train'}>
        {data && season && (
          <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 flex items-center gap-1.5">
            {/* ระดับ (ใช้ทั้งหน้า: สเตจ / กล่องดาว) — แบบปุ่ม Lv. ของ /labyrinth */}
            {map && (
              <div role="group" aria-label={T('ระดับความยาก', 'Difficulty')} className="flex shrink-0 rounded-xl bg-black/35 p-0.5 ring-1 ring-white/10">
                {DIFFS.map(d => (
                  <button key={d} onClick={() => setDiff(d)} aria-pressed={diff === d}
                    title={DIFF_NAME(d, T)}
                    className={`flex h-9 items-center gap-1 rounded-[10px] px-1.5 text-[13px] font-semibold sm:px-2 ${diff === d ? `ring-1 ${DIFF_TONE[d]}` : 'text-gray-300 hover:bg-white/10'}`}>
                    <GameIcon icon={IC.diffBadge(d)} className={`h-7 shrink-0 ${d === 'HARD' ? 'w-[34px]' : 'w-6'} ${diff === d ? '' : 'opacity-75'}`} />
                    <span className={diff === d ? '' : 'hidden sm:inline'}>{DIFF_NAME(d, T)}</span>
                  </button>
                ))}
              </div>
            )}
            <label className="relative min-w-0 flex-1 sm:flex-none sm:w-[260px]">
              <span className="sr-only">{T('เลือกซีซั่น', 'Choose season')}</span>
              <select value={ym ?? ''} onChange={e => setYm(e.target.value)}
                className="w-full appearance-none rounded-xl bg-black/35 pl-3 pr-9 h-10 text-[14px] text-white ring-1 ring-white/10 outline-none focus:ring-cyan-300/50">
                {seasonsDesc.map(s => (
                  <option key={s.ym} value={s.ym} className="bg-[#140f2a]">
                    {T(`ครั้งที่ ${s.no}`, `Season ${s.no}`)} · {monthOf(s, 'short')}{s.ym === data.current ? T(' · ปัจจุบัน', ' · Now') : ''}
                  </option>
                ))}
              </select>
              <span className="material-icons-round pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">expand_more</span>
            </label>
            {!isCurrent && data.current && (
              <button onClick={() => setYm(data.current)} aria-label={T('กลับไปซีซั่นปัจจุบัน', 'Back to the current season')}
                className="shrink-0 inline-flex items-center justify-center gap-1 rounded-xl bg-cyan-400/15 w-10 sm:w-auto sm:px-3 h-10 text-[13px] text-cyan-50 ring-1 ring-cyan-300/30 hover:bg-cyan-400/25">
                <span className="material-icons-round text-[18px]">first_page</span><span className="hidden sm:inline">{T('ปัจจุบัน', 'Current')}</span>
              </button>
            )}
          </div>
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && <p className="py-16 text-center text-gray-300">{T('โหลดข้อมูลรถไฟอวกาศไม่ได้', 'Could not load the Space Train data')}</p>}
        {!data && !failed && <div className="h-[280px] rounded-2xl bg-white/[0.04] animate-pulse" />}

        {data && season && (
          <>
            <Hero data={data} season={season} map={map} lang={lang} T={T} month={monthOf(season)} current={isCurrent} mapMonth={map ? monthOf({ ym: map.id }) : ''} />

            {map ? (
              <>
                <Section icon={IC.trainSmall} title={T('เลือกขบวนรถไฟ', 'Choose a train')}
                  right={<span className="hidden sm:inline-flex items-center gap-1 text-[12px] text-gray-400"><GameIcon icon={IC.buff} size={16} />{T('สีรถไฟ = ธาตุที่ได้บัฟในสเตจนั้น (สีเทา = ไม่มีบัฟ)', 'Train colour = buffed element on that stage (grey = none)')}</span>}>
                  <TrainPicker map={map} seq={stage?.seq ?? 1} diff={diff} onSeq={setSeq} />
                </Section>
                {stage && info && <StageDetail key={`${map.id}-${stage.seq}`} data={data} map={map} seq={stage.seq} info={info} lang={lang} T={T} current={isCurrent} />}
              </>
            ) : (
              <p className="rounded-2xl border border-white/10 bg-[#140f2a]/95 p-6 text-center text-gray-300">{T('ไม่มีรางของซีซั่นนี้ในไฟล์เกม', 'This season\'s tracks are not in the game files')}</p>
            )}

            <Rewards data={data} lang={lang} T={T} current={isCurrent} diff={diff} />
            {isCurrent && <Rentals data={data} lang={lang} T={T} />}
            <HowTo data={data} lang={lang} T={T} />
            <Enemies data={data} T={T} />
          </>
        )}
      </main>
    </div>
  )
}

// ── หัวหน้า (โครงเดียวกับ /labyrinth: ข้อความ + การ์ดตัวเลขซ้าย · ภาพประจำโหมดขวา) ──
function Hero({ data, season, map, lang, T, month, current, mapMonth }: {
  data: SpaceTrainIndex; season: StSeason; map: StMap | null; lang: L; T: Tfn; month: string; current: boolean; mapMonth: string
}) {
  const r = data.rules
  const stats: { k: string; icon: TIcon; v: string; l: string }[] = [
    { k: 'ticket', icon: IC.ticket, v: `${r.COIN_MAX_COUNT ?? 20}`, l: T(`ตั๋ว (+1 ทุก ${Math.round((r.COIN_CHARGE_TIME ?? 3600) / 60)} นาที)`, `Tickets (+1 / ${Math.round((r.COIN_CHARGE_TIME ?? 3600) / 60)} min)`) },
    { k: 'entry', icon: IC.trainSmall, v: `${r.ENTER_MAX_NUM_PER_DAY ?? 10}`, l: T('เข้าเล่นได้ต่อวัน', 'Entries per day') },
    { k: 'time', icon: IC.timer, v: `${r.PLAY_TIME_SEC ?? 90}${T(' วิ', 's')}`, l: T('เวลาต่อรอบ', 'Time per run') },
    { k: 'fever', icon: IC.fever, v: `${r.FEVER_TIME_SEC ?? 5}${T(' วิ', 's')}`, l: T(`ไฟเวอร์ (เกจ ${r.FEVER_TIME_GAUGE_MAX ?? 100})`, `Fever (gauge ${r.FEVER_TIME_GAUGE_MAX ?? 100})`) },
  ]
  return (
    <section className="relative overflow-hidden rounded-2xl border border-indigo-200/20 bg-[#0b1230] shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
      <GameIcon icon={{ atlas: 'stui', frame: 'spacetrain_result_bg.png' }} fit="cover" className="absolute inset-0 w-full h-full opacity-90" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0a0d24]/95 via-[#0a0d24]/70 to-[#0a0d24]/15" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0a0d24]/90 to-transparent" />
      <div className="relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center gap-3 sm:gap-4 lg:gap-6 p-3 sm:p-5 lg:px-6 lg:py-6">
        <div className="min-w-0 flex flex-col">
          <GameIcon icon={titleIcon(lang)} alt={tx(data.ui.EVENT_TITLE_SPACE_TRAIN, lang) || 'Space Train'}
            className="h-[44px] sm:h-[56px] lg:h-[64px] w-auto self-start drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-indigo-400/25 px-2 text-[11px] font-bold leading-6 text-indigo-50 ring-1 ring-indigo-300/40">{T(`ครั้งที่ ${season.no}`, `SEASON ${season.no}`)}</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-2 text-[11.5px] font-semibold leading-6 text-white ring-1 ring-white/15"><GameIcon icon={IC.timer} className="h-4 w-4 shrink-0" />{month}</span>
            {current && <span className="rounded-md bg-emerald-400/20 px-2 text-[11px] font-bold leading-6 text-emerald-100 ring-1 ring-emerald-300/40">{T('ซีซั่นปัจจุบัน', 'Current season')}</span>}
            <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-2 text-[11px] font-semibold leading-6 text-gray-200 ring-1 ring-white/15"><GameIcon icon={IC.trainLevel} className="h-4 w-4 shrink-0" />{T(`เปิดที่ Lv.${r.ENTER_LIMIT_LEVEL ?? 40}`, `Opens at Lv.${r.ENTER_LIMIT_LEVEL ?? 40}`)}</span>
          </div>
          <p className="mt-2.5 font-[family-name:var(--font-line)] text-[16px] sm:text-[19px] lg:text-[22px] leading-snug text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{tx(season.name, lang)}</p>
          <p className="mt-1 text-[12px] sm:text-[12.5px] lg:text-[13.5px] leading-snug text-white/75 max-w-[620px]">{[tx(data.ui.SPACE_TRAIN_STORY_01, lang), tx(data.ui.SPACE_TRAIN_STORY_02, lang)].filter(Boolean).join(' ')}</p>
          {season.inferred && map && (
            <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-amber-100/90">
              <GameIcon icon={IC.infoSmall} className="mt-0.5 h-4 w-4 shrink-0" />
              {T(`ไฟล์เกมไม่มีรางของเดือนนี้ — แสดงแผนที่ชุด ${mapMonth} ที่ซีซั่นนี้น่าจะใช้ซ้ำ (ยังไม่ได้ยืนยันในเกม)`, `No tracks for this month in the game files — showing the ${mapMonth} map set this season likely reuses (not confirmed in game)`)}
            </p>
          )}
          <ul className="mt-3 lg:mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 lg:gap-2">
            {stats.map(x => (
              <li key={x.k} className="flex flex-col gap-0.5 rounded-xl bg-black/40 px-2.5 py-1.5 lg:py-2 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="flex items-center gap-1.5">
                  <GameIcon icon={x.icon} className="h-7 w-7 lg:h-8 lg:w-8 shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
                  <span className="font-[family-name:var(--font-line)] text-[16px] lg:text-[19px] leading-none text-white tabular-nums">{x.v}</span>
                </span>
                <span className="block truncate text-[10.5px] lg:text-[11.5px] leading-tight text-gray-300" title={x.l}>{x.l}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <div className="relative overflow-hidden rounded-xl ring-2 ring-white/25 shadow-[0_8px_20px_rgba(0,0,0,0.45)] aspect-[1136/640] bg-[#141a40]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={storyImg(2)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        </div>
      </div>
    </section>
  )
}

// ── เลือก Train ──
function TrainPicker({ map, seq, diff, onSeq }: { map: StMap; seq: number; diff: StDiff; onSeq: (n: number) => void }) {
  return (
    <ul className="grid grid-cols-5 gap-1.5 sm:gap-2 lg:grid-cols-10">
      {map.stages.map(s => {
        const on = s.seq === seq
        const di = s.diffs.find(d => d.diff === diff) ?? s.diffs.at(-1)
        const up = di?.buffs.find(b => b.endsWith('_UP'))?.replace('_UP', '').toLowerCase()
        return (
          <li key={s.seq}>
            <button data-sound={SFX.select} onClick={() => onSeq(s.seq)} aria-pressed={on} aria-label={`Train ${s.seq}`}
              className={`group relative flex w-full flex-col items-center rounded-xl pb-1.5 pt-1 ring-1 transition-all ${on ? 'bg-gradient-to-b from-violet-500/35 to-indigo-900/40 ring-violet-300/60 shadow-[0_0_18px_-4px_rgba(167,139,250,0.8)]' : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.08]'}`}>
              {/* รูปรถไฟของเกม (space_train_ui) ลงสีตามธาตุที่ได้บัฟแบบในเกม — ไม่มีบัฟ = สีเทา · ไอคอนธาตุมุมขวาบน */}
              <span className={`relative block w-[78%] aspect-[178/208] transition-transform ${on ? 'scale-105' : 'opacity-80 group-hover:opacity-100'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/spacetrain/train-${up ?? 'none'}.webp`} alt="" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-contain" />
              </span>
              <span className="font-[family-name:var(--font-line)] text-[13px] leading-none text-white sm:text-[14px]">TRAIN {s.seq}</span>
              {up && <span className="absolute right-1 top-1"><ElIcon el={up} className="w-4 h-4 drop-shadow" /></span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// ── รายละเอียดสเตจ (โครงเดียวกับช่องที่เลือกของ /labyrinth: หัวเป็นฉากของเกม + ชิป · เนื้อหา 2 คอลัมน์) ──
function StageDetail({ data, map, seq, info, lang, T, current }: { data: SpaceTrainIndex; map: StMap; seq: number; info: StDiffInfo; lang: L; T: Tfn; current: boolean }) {
  const [lines, setLines] = useState<SpaceTrainStageLines | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setLines(null); setErr(false)
    apiFetch(`/api/space-train/${map.id}-${seq}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: SpaceTrainStageLines) => { if (live) setLines(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [map.id, seq])

  const sr = current ? data.stageRewards.find(s => s.seq === seq) : null
  const reward = info.reward ? data.items[info.reward.item] : null
  const [a, b] = info.stats
  // ศัตรูที่วางตายตัวรวม 2 เลน แยกธาตุ
  const enemyEls = useMemo(() => {
    const m: Record<string, number> = {}
    for (const s of info.stats) for (const [el, n] of Object.entries(s.enemies)) m[el] = (m[el] ?? 0) + n
    return Object.entries(m).sort((x, y) => y[1] - x[1])
  }, [info])
  const enemyTotal = enemyEls.reduce((s, [, n]) => s + n, 0)
  const topEl = enemyEls.find(([el]) => el !== 'none')?.[0]
  // ไอคอน "ศัตรู" = ศัตรูของเกรดในระดับนี้ (ง่าย/ปกติ/ยาก = เกรด 1/2/3) ธาตุที่มีมากสุดบนราง
  const grades = [...new Set(data.enemies.map(e => e.grade))].sort()
  const g = grades[DIFFS.indexOf(info.diff)]
  const laneEnemy = (data.enemies.find(e => e.grade === g && e.element === (topEl ?? 'fire')) ?? data.enemies.find(e => e.grade === g) ?? data.enemies[0])?.code ?? 'u60021'
  const up = info.buffs.find(x => x.endsWith('_UP'))?.replace('_UP', '').toLowerCase()
  const down = info.buffs.find(x => x.endsWith('_DOWN'))?.replace('_DOWN', '').toLowerCase()
  const rate = diffRate(data.rules, info.diff)
  // พลังโจมตีของศัตรูบนราง (ตายตัว + จุดสุ่มที่ออกศัตรูได้) → จำนวน
  const atks = useMemo(() => {
    if (!lines) return []
    const m = new Map<number, number>()
    for (const id of info.lines) for (const o of lines.lines[id] ?? []) {
      if (o[3] > 0 && (o[1] === 'u' || (o[1] === 'x' && data.pools[o[2]]?.some(p => p.kind === 'u')))) m.set(o[3], (m.get(o[3]) ?? 0) + 1)
    }
    return [...m].sort((x, y) => x[0] - y[0])
  }, [lines, info, data])
  const stars = (a?.starPoints ?? 0) + (b?.starPoints ?? 0)

  // ธาตุที่แนะนำ: ได้บัฟ HP / ชนะทางศัตรูธาตุที่มีมากสุด (ถ้าเป็นธาตุเดียวกันรวมเป็นอันเดียว) · ธาตุที่โดนลด
  const recs: { el: string; good: boolean; why: string }[] = []
  if (up) recs.push({ el: up, good: true, why: [T('ได้บัฟ HP', 'HP buff'), ...(topEl && COUNTER[topEl] === up ? [T(`ชนะทางศัตรูธาตุ${elName(topEl, T)}`, `beats ${elName(topEl, T)} enemies`)] : [])].join(' · ') })
  if (topEl && COUNTER[topEl] !== up) recs.push({ el: COUNTER[topEl], good: true, why: T(`ชนะทางศัตรูธาตุ${elName(topEl, T)}`, `Beats ${elName(topEl, T)} enemies`) })
  if (down) recs.push({ el: down, good: false, why: T('โดนลด HP', 'HP debuff') })

  return (
    <section className="rounded-2xl border border-white/10 bg-[#140f2a]/95 overflow-hidden">
      {/* ── หัว: ห้องโดยสารของเกม ── */}
      <div className="relative flex min-h-[150px] flex-col justify-end gap-3 overflow-hidden bg-[#0b0d24] sm:min-h-[180px] md:flex-row md:items-end md:justify-between">
        <GameIcon icon={{ atlas: 'stui', frame: 'spacetrain_battle_space_bg.png' }} fit="cover" className="absolute inset-0 h-full w-full" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-black/10" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 to-transparent" />

        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 sm:left-4">
          <span className="inline-flex h-7 items-center gap-1 rounded-full bg-black/55 pl-1.5 pr-2.5 text-[12px] text-white ring-1 ring-white/15">
            <GameIcon icon={IC.trainSmall} className="h-5 w-5" />TRAIN<b className="font-[family-name:var(--font-line)] text-[14px] font-normal tabular-nums">{seq}</b><span className="text-white/50">/{map.stages.length}</span>
          </span>
          <span className={`inline-flex h-7 items-center gap-1 rounded-full pl-1 pr-2.5 text-[12px] font-semibold ring-1 ${DIFF_TONE[info.diff]}`}><GameIcon icon={IC.diffBadge(info.diff)} className={`h-5 shrink-0 ${info.diff === 'HARD' ? 'w-6' : 'w-[17px]'}`} />{DIFF_NAME(info.diff, T)}</span>
        </div>

        <div className="relative px-3 pb-3 pt-14 sm:px-4 sm:pb-4">
          <h3 className="font-[family-name:var(--font-line)] text-[22px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:text-[26px]">{tx(data.ui[`SPACE_TRAIN_MAP_NAME_${seq}`], lang) || `Train ${seq}`}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {map.config && <Chip icon={IC.ticket} label={T('ตั๋วปลดล็อก', 'Unlock cost')}>×{info.cost}</Chip>}
            {map.config && <Chip icon={IC.power} label={T('พลังแนะนำต่อเรนเจอร์', 'Recommended power per Ranger')}>{fmt(info.power ?? 0)}</Chip>}
            <Chip icon={IC.starPoint} label={T('คะแนนดาวรวม 2 เลน', 'Star points, both lanes')}>{fmt(stars)}</Chip>
            <Chip label={T('ตัวคูณคะแนนของระดับ', 'Difficulty point multiplier')}><span className="pl-1.5 text-[11px] text-gray-300">{T('คะแนน', 'Points')}</span>×{rate}</Chip>
          </div>
        </div>

        {/* ขวา: ธาตุที่แนะนำ */}
        {recs.length > 0 && (
          <div className="relative z-10 mx-3 mb-3 rounded-xl bg-black/55 p-2.5 ring-1 ring-white/15 backdrop-blur-sm sm:mx-4 sm:mb-4 md:w-[300px] md:shrink-0">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-300">{T('ธาตุที่แนะนำ', 'Recommended elements')}</p>
            <ul className="space-y-1.5">
              {recs.map(x => (
                <li key={`${x.el}-${x.good}`} className="flex items-center gap-2">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-2 ${x.good ? 'bg-emerald-500/15 ring-emerald-300/60' : 'bg-rose-500/15 ring-rose-300/60'}`}><ElIcon el={x.el} className="w-5 h-5" /></span>
                  <span className="min-w-0 text-[12.5px] leading-tight">
                    <b className={x.good ? 'text-emerald-200' : 'text-rose-200'}>{x.good ? '✓' : '✗'} {elName(x.el, T)}</b>
                    <span className="block text-gray-300">{x.why}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ── เนื้อหา ── */}
      <div className="space-y-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-2">
          {/* ธาตุของสเตจ: บัฟ/ดีบัฟ + ธาตุศัตรู */}
          <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
            <H icon={IC.buff}>{T('บัฟ/ดีบัฟธาตุของสเตจ', 'Stage element buffs')}</H>
            {info.buffs.length ? (
              <ul className="space-y-2">
                {info.buffs.map(bf => {
                  const el = bf.replace(/_(UP|DOWN)$/, '').toLowerCase()
                  const isUp = bf.endsWith('_UP')
                  const pct = Math.round(((isUp ? data.rules.STAGE_BUFF ?? 1.2 : data.rules.STAGE_DEBUFF ?? 0.8) - 1) * 100)
                  return (
                    <li key={bf} className={`flex gap-2 rounded-lg p-2 ring-1 ${isUp ? 'bg-emerald-500/10 ring-emerald-300/25' : 'bg-rose-500/10 ring-rose-300/25'}`}>
                      <ElIcon el={el} className="mt-0.5 w-6 h-6 shrink-0" />
                      <span className="min-w-0 text-[12.5px]">
                        <b className={isUp ? 'text-emerald-200' : 'text-rose-200'}>{tx(data.ui[`SPACE_TRAIN_BUFF_TIP_TITLE_${bf}`], lang) || bf}</b>
                        <span className="ml-1 tabular-nums text-white">HP {pct > 0 ? '+' : ''}{pct}%</span>
                        <span className="block text-gray-300">{tx(data.ui[`SPACE_TRAIN_BUFF_TIP_DESC_${bf}`], lang)}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="rounded-lg bg-black/20 px-3 py-2 text-[12.5px] text-gray-400">{map.config ? T('สเตจนี้ไม่มีบัฟธาตุ', 'No element buff on this stage') : T('ไม่มีข้อมูลบัฟของแผนที่ชุดนี้ในไฟล์เกมแล้ว', 'This map set\'s buff data is no longer in the game files')}</p>
            )}
            {enemyTotal > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-[11.5px] text-gray-400">{T(`ศัตรูที่วางตายตัวบนราง ${enemyTotal} ตัว (ไม่รวมจุดสุ่ม)`, `${enemyTotal} fixed enemies on the tracks (random spots excluded)`)}</p>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-white/10">
                  {enemyEls.map(([el, n]) => <span key={el} className={`${(EL_TONE[el] ?? EL_TONE.none).bar} border-r border-black/40 last:border-r-0`} style={{ width: `${(n / enemyTotal) * 100}%` }} title={`${elName(el, T)} ${n}`} />)}
                </div>
                <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-gray-200">
                  {enemyEls.map(([el, n]) => <li key={el} className="flex items-center gap-1"><ElIcon el={el} className="w-3.5 h-3.5" />{elName(el, T)} <b className="tabular-nums text-white">{n}</b></li>)}
                </ul>
              </div>
            )}
            {atks.length > 0 && (
              <div className="mt-3">
                <p className="mb-1 text-[11.5px] text-gray-400">{T('พลังโจมตีศัตรูบนราง (ชนแล้วเลือดลดเท่านี้ ก่อนคูณธาตุ) · แตะศัตรูบนรางเพื่อดูดาเมจตามธาตุ', 'Enemy ATK on the tracks (HP lost on hit, before the element multiplier) · tap an enemy on the track for per-element damage')}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {atks.map(([v, n]) => (
                    <li key={v} className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 py-0.5 pl-2 pr-1 text-[12px] ring-1 ring-rose-300/25">
                      <span className="material-icons-round text-[14px] text-rose-300">bolt</span><b className="tabular-nums text-rose-50">{fmt(v)}</b>
                      <span className="rounded-full bg-black/30 px-1.5 text-[11px] tabular-nums text-gray-300">×{n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* รางวัลของสเตจ */}
          <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
            <H icon={{ atlas: 'stui', frame: 'spacetrain_reward_stage_reward_icon.png' }}>{tx(data.ui.SPACE_TRAIN_REWARD_STAGE_TITLE, lang) || T('รางวัลสเตจ', 'Stage Rewards')}</H>
            {reward && info.reward && (
              <div className="mb-2 flex items-center gap-2.5 rounded-lg bg-black/25 p-2 ring-1 ring-white/[0.06]">
                <ItemIcon icon={reward.icon} alt={tx(reward.name, lang)} className="w-9 h-9" />
                <span className="min-w-0 flex-1 text-[12.5px] leading-tight">
                  <span className="block text-gray-400">{T(`เปิดสเตจ · ${fmt(info.rewardPoint ?? 0)} คะแนน`, `Stage clear · ${fmt(info.rewardPoint ?? 0)} pts`)}</span>
                  <span className="block truncate text-gray-100">{tx(reward.name, lang)}</span>
                </span>
                <b className="text-[13px] tabular-nums text-white">×{fmt(info.reward.amount)}</b>
              </div>
            )}
            {sr ? (
              <>
                <p className="mb-1.5 text-[11.5px] text-gray-400">{T('คะแนนสูงสุดของ Train นี้ถึงเป้า = ได้รางวัลขั้นนั้น', 'Reach each target with this Train\'s best score')}</p>
                <ol className="grid grid-cols-3 gap-2">
                  {sr.tiers.map((t, i) => {
                    const it = data.items[t.reward.item]
                    return (
                      <li key={i} className="flex flex-col items-center gap-1 rounded-lg bg-black/25 p-2 text-center ring-1 ring-white/[0.06]">
                        <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="w-10 h-10" />
                        <span className="line-clamp-2 min-h-[2.4em] text-[11.5px] leading-tight text-gray-200">{tx(it?.name, lang)} ×{fmt(t.reward.amount)}</span>
                        <span className="rounded-full bg-cyan-400/15 px-2 text-[12px] font-semibold tabular-nums leading-5 text-cyan-50 ring-1 ring-cyan-300/30">{fmt(t.point)}</span>
                      </li>
                    )
                  })}
                </ol>
              </>
            ) : !reward && (
              <p className="rounded-lg bg-black/20 px-3 py-2 text-[12.5px] text-gray-400">{T('ไฟล์เกมเก็บรางวัลไว้เฉพาะซีซั่นปัจจุบัน', 'The game files only keep the current season\'s rewards')}</p>
            )}
          </div>
        </div>

        {/* แผนผังราง + สรุป 2 เลน */}
        <div>
          <H icon={IC.location}>{T('แผนผังราง', 'Track map')}</H>
          <div className="mb-2.5 grid gap-2 sm:grid-cols-2">
            {[a, b].map((s, i) => s && <LaneStats key={i} s={s} lane={i + 1} rate={rate} enemy={laneEnemy} T={T} />)}
          </div>
          {err && <p className="py-6 text-center text-gray-400">{T('โหลดรางไม่ได้', 'Could not load the track')}</p>}
          {!lines && !err && <div className="h-[200px] rounded-xl bg-white/[0.04] animate-pulse" />}
          <Legend T={T} />
          {lines && <StTrack key={info.diff} lines={[lines.lines[info.lines[0]] ?? [], lines.lines[info.lines[1]] ?? []]} data={data} T={T} />}
        </div>
      </div>
    </section>
  )
}

function LaneStats({ s, lane, rate, enemy, T }: { s: StLineStats; lane: number; rate: number; enemy: string; T: Tfn }) {
  const fixed = Object.values(s.enemies).reduce((x, y) => x + y, 0)
  const buffs = Object.values(s.buffs).reduce((x, y) => x + y, 0)
  const items: { icon?: React.ReactNode; label: string; v: string }[] = [
    { icon: <GameIcon icon={IC.starNormal} size={26} />, label: T('กล่องดาวธรรมดา', 'Normal boxes'), v: fmt(s.normal) },
    { icon: <GameIcon icon={IC.starRare} size={26} />, label: T('กล่องดาวหายาก', 'Rare boxes'), v: fmt(s.rare) },
    { icon: <span className="block h-[26px] w-[26px] overflow-hidden rounded-full bg-black/50 ring-1 ring-rose-300/70"><GameIcon icon={enemyThumb(enemy)} className="w-full h-full" fit="cover" /></span>, label: T('ศัตรู (+สุ่ม)', 'Enemies (+random)'), v: `${fixed} +${s.randomEnemies}` },
    { icon: <GameIcon icon={{ atlas: 'stpylon', frame: 'spacetrain_battle_pylon_76x122_3.png' }} size={26} />, label: T('กรวย', 'Cones'), v: fmt(s.obstacles) },
    { icon: <GameIcon icon={itemIcon('bi-34_heal')} size={26} />, label: T('ไอเทม/บัฟ (+สุ่ม)', 'Items/buffs (+random)'), v: `${s.items + buffs} +${s.randomOther}` },
  ]
  return (
    <div className="rounded-xl bg-black/25 p-2.5 ring-1 ring-white/10">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-white">{T(`เลน ${lane}`, `Lane ${lane}`)}</span>
        <span className="inline-flex items-center gap-1 text-[12px] text-amber-100" title={T('คะแนนจากกล่องดาวทั้งหมดบนเลนนี้ (ยังไม่รวมคะแนนระยะทาง/เวลา และตัวคูณระดับ)', 'Points from every star box on this lane (before distance/time points and the difficulty multiplier)')}>
          <GameIcon icon={IC.starPoint} size={18} />{T('ดาวรวม', 'Star pts')} <b className="tabular-nums text-white">{fmt(s.starPoints)}</b><span className="text-gray-400">×{rate}</span>
        </span>
      </div>
      <ul className="grid grid-cols-5 gap-1 text-center">
        {items.map((it, i) => (
          <li key={i} className="flex flex-col items-center gap-0.5 rounded-lg bg-white/[0.04] py-1.5" title={it.label}>
            {it.icon}<span className="text-[12.5px] font-semibold tabular-nums text-white">{it.v}</span>
            <span className="text-[10px] leading-tight text-gray-400">{it.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Legend({ T }: { T: Tfn }) {
  const rows: { node: React.ReactNode; label: string }[] = [
    { node: <GameIcon icon={IC.starNormal} size={20} />, label: T('กล่องดาว 10', 'Star box 10') },
    { node: <GameIcon icon={IC.starRare} size={20} />, label: T('กล่องดาว 50', 'Star box 50') },
    { node: <GameIcon icon={{ atlas: 'stpylon', frame: 'spacetrain_battle_pylon_76x122_3.png' }} size={20} />, label: T('กรวย', 'Cone') },
    { node: <span className="h-4 w-4 rounded-full bg-rose-500/85 ring-2 ring-rose-200/70" />, label: T('สุ่มศัตรู', 'Random enemy') },
    { node: <span className="h-4 w-4 rounded-full bg-sky-500/85 ring-2 ring-sky-200/70" />, label: T('สุ่มไอเทม', 'Random item') },
    { node: <span className="h-4 w-4 rounded-full bg-violet-500/85 ring-2 ring-violet-200/70" />, label: T('สุ่มแผ่นบัฟ', 'Random buff pad') },
    { node: <span className="h-4 w-4 rounded-full bg-amber-500/85 ring-2 ring-amber-100/70" />, label: T('สุ่มกรวย/ของ', 'Cone or bonus') },
    { node: <span className="rounded bg-black/75 px-1 text-[9px] leading-[14px] tabular-nums text-rose-100">1.5K</span>, label: T('พลังโจมตีศัตรู (ชนแล้วเลือดลด)', 'Enemy ATK (HP lost on hit)') },
  ]
  return (
    <ul className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-black/20 px-2.5 py-1.5 text-[11.5px] text-gray-300 ring-1 ring-white/[0.06]">
      {rows.map((r, i) => <li key={i} className="flex items-center gap-1">{r.node}{r.label}</li>)}
    </ul>
  )
}
