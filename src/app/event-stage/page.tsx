'use client'

// ====================================================
// /event-stage — สเตจอีเว้นท์ (ทุกครั้ง) จากข้อมูลเกมของเรา
//   ข้อมูล: /api/event-stage (อีเว้นท์ทุกครั้ง + ป้อม + กติกา) · /api/event-stage/ev<เลข> (ศัตรูแบ่งตามช่วง — โหลดตอนเปิดระดับ)
//           /api/event-stage/s<ครั้ง> (รางวัลคะแนน/อันดับ — โหลดตอนเลือกครั้ง)
//   ที่มา/กติกาของข้อมูล: src/lib/eventStage.ts
//   หัวหน้า = ฉากหน้าหลักของเกม (event_stage_img eventstage_main_bg) + ชื่อโหมด + ภาพประจำธาตุของอีเว้นท์
//   → เลือกระดับ (ปุ่มของเกม) → ทางวิ่ง + ป้อม · คำนวณคะแนน · ไอเทมจากป้อม · ศัตรูตามช่วง (รางวัลอยู่ก่อนเลือกระดับ · กดเปิด Popup)
//   วันเริ่ม-จบ / เรนเจอร์บัฟ = เซิร์ฟเวอร์เกมส่งมา ไม่อยู่ในไฟล์เกม → ไม่แสดง
//
// ยังไม่มีปุ่มในหน้าแรก (เข้าได้ทางลิงก์เท่านั้น) · ออกแบบมือถือก่อน
// ?s=89 → เปิดอีเว้นท์ครั้งนั้น
// ====================================================

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch } from '@/lib/staticApi'
import type { TEnemy } from '@/lib/infinityTower'
import type { MainStageDetail } from '@/lib/mainStage'
import type { EvDiff, EventSeasonRewards, EventStageIndex, EvSeason, EvStage } from '@/lib/eventStage'
import { GameIcon } from '../infinity-tower/atlas'
import TowerEnemyPopup from '../infinity-tower/TowerEnemyPopup'
import { EnemySkeleton } from '../infinity-tower/TowerLoading'
import SiteHeader from '@/components/SiteHeader'
import { Chip, ELEMENT_ICON, EnemyList, fmt, H, thumbOf, triggerText, TRIGGER_TONE, tx, type L, type Tfn } from '../main-stage/StageParts'
import { RewardEntry } from './RewardPopup'
import { DIFF_TONE, elementName, EvLevelButton, EvLevelLabel, evMaxMeters, ItemOdds, PointCalc, titleIcon, TowerCard, TowerRoute } from './EvParts'

const StageScene = dynamic(() => import('../main-stage/StageScene'), { ssr: false })
const SCENE_FIELD = 1600
const DIFF_IDX: Record<EvDiff, number> = { easy: 0, normal: 1, hard: 2 }

export default function EventStagePage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])

  const [data, setData] = useState<EventStageIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [no, setNo] = useState<number | null>(null)
  const [diff, setDiff] = useState<EvDiff>('hard')
  const [rewards, setRewards] = useState<EventSeasonRewards | null>(null)
  const [rewardErr, setRewardErr] = useState(false)
  const [enemy, setEnemy] = useState<TEnemy | null>(null)

  useEffect(() => {
    apiFetch('/api/event-stage').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: EventStageIndex) => {
        setData(d)
        const q = Number(new URLSearchParams(location.search).get('s'))
        setNo(d.seasons.some(s => s.no === q) ? q : d.seasons[0]?.no ?? null)
      }).catch(() => setFailed(true))
  }, [])

  const season = useMemo(() => data?.seasons.find(s => s.no === no) ?? null, [data, no])
  const idx = data && season ? data.seasons.indexOf(season) : -1
  const stage = season?.stages.find(s => s.diff === diff) ?? season?.stages.at(-1) ?? null

  // รางวัลของครั้งที่เลือก + จำไว้ใน URL
  useEffect(() => {
    if (no == null) return
    const u = new URL(location.href)
    if (data && no !== data.seasons[0]?.no) u.searchParams.set('s', String(no)); else u.searchParams.delete('s')
    history.replaceState(null, '', u)
    let live = true
    setRewards(null); setRewardErr(false)
    apiFetch(`/api/event-stage/s${no}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: EventSeasonRewards) => { if (live) setRewards(d) }).catch(() => { if (live) setRewardErr(true) })
    return () => { live = false }
  }, [no, data])

  const monthName = (s: EvSeason, style: 'long' | 'short' = 'long') => s.year
    ? new Date(s.year, s.month - 1, 1).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { month: style, year: 'numeric' })
    : ''
  const now = new Date()
  const isNow = (s: EvSeason) => s.year === now.getFullYear() && s.month === now.getMonth() + 1
  const topPoint = rewards?.point.at(-1)?.from ?? null
  const levelButtons = data && season ? season.stages.map(s => (
    <EvLevelButton key={s.code} s={s} lang={lang} T={T} name={tx(data.ui[`EVENT_STAGE_SELECTED_LEVEL_${DIFF_IDX[s.diff]}`], lang)}
      on={stage?.code === s.code} onClick={() => setDiff(s.diff)} />
  )) : null

  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader icon="/home-icons/mission-event-stage.webp"
        title={data ? tx(data.ui.FRIEND_HOME_EVENT_STAGE, lang) || 'Event Stage' : 'Event Stage'}>
        {data && season && (
          <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 flex items-center gap-1.5">
            <button onClick={() => setNo(data.seasons[idx + 1]?.no ?? no)} disabled={idx >= data.seasons.length - 1} aria-label={T('ครั้งก่อน', 'Previous event')}
              className="shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-black/35 ring-1 ring-white/10 text-gray-200 hover:bg-white/10 disabled:opacity-30">
              <span className="material-icons-round">chevron_left</span>
            </button>
            <label className="relative min-w-0 flex-1 sm:flex-none sm:w-[320px]">
              <span className="sr-only">{T('เลือกอีเว้นท์', 'Choose event')}</span>
              <select value={no ?? ''} onChange={e => setNo(Number(e.target.value))}
                className="w-full appearance-none rounded-xl bg-black/35 pl-3 pr-9 h-10 text-[14px] text-white ring-1 ring-white/10 outline-none focus:ring-amber-300/50">
                {data.seasons.map(s => (
                  <option key={s.no} value={s.no} className="bg-[#1a1028]">
                    {T(`ครั้งที่ ${s.no}`, `#${s.no}`)} · {monthName(s, 'short')} · {elementName(s.element, T)}{isNow(s) ? T(' · กำลังจัด', ' · Now') : ''}
                  </option>
                ))}
              </select>
              <span className="material-icons-round pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">expand_more</span>
            </label>
            <button onClick={() => setNo(data.seasons[idx - 1]?.no ?? no)} disabled={idx <= 0} aria-label={T('ครั้งถัดไป', 'Next event')}
              className="shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-black/35 ring-1 ring-white/10 text-gray-200 hover:bg-white/10 disabled:opacity-30">
              <span className="material-icons-round">chevron_right</span>
            </button>
            {idx > 0 && (
              <button onClick={() => setNo(data.seasons[0].no)} className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400/15 px-3 h-10 text-[13px] text-amber-100 ring-1 ring-amber-300/30 hover:bg-amber-400/25">
                <span className="material-icons-round text-[18px]">first_page</span>{T('ล่าสุด', 'Latest')}
              </button>
            )}
          </div>
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && <p className="py-16 text-center text-gray-300">{T('โหลดสเตจอีเว้นท์ไม่ได้', 'Could not load the event stages')}</p>}
        {!data && !failed && <div className="h-[260px] rounded-2xl bg-white/[0.04] animate-pulse" />}

        {data && season && (
          <>
            <Hero s={season} data={data} lang={lang} T={T} month={monthName(season)} now={isNow(season)} latest={idx === 0} />

            {/* ── รางวัลอีเว้นท์ (กดแล้วเปิด Popup) ── */}
            <RewardEntry key={season.no} data={rewards} lang={lang} T={T} err={rewardErr} />

            {/* ── เลือกระดับ ── */}
            {/* ปุ่มระดับ 3 ปุ่ม (ใช้ทั้งที่หัวข้อบนมือถือ และบนฉากต่อสู้บนจอใหญ่) */}
            <section className="rounded-2xl border border-white/10 bg-[#181026]/95 overflow-hidden">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/10 px-3 py-2.5">
                <h2 className="font-[family-name:var(--font-line)] text-[17px] text-white">{tx(data.ui.EVENT_STAGE_SELECT_LEVEL_TITLE, lang) || T('เลือกระดับความยาก', 'Select difficulty')}</h2>
              </div>
              {/* มือถือ: ปุ่มระดับอยู่ใต้หัวข้อ · จอ ≥768px: ย้ายไปวางบนฉากต่อสู้ฝั่งขวา (StageDetail → picker) ไม่ให้โล่ง */}
              <div className="grid grid-cols-3 gap-1 p-2 sm:gap-3 sm:p-3 md:hidden">{levelButtons}</div>
              {stage && <StageDetail key={stage.code} s={stage} season={season} data={data} lang={lang} T={T} topPoint={topPoint} onEnemy={setEnemy}
                picker={<div className="grid w-full grid-cols-3 gap-1">{levelButtons}</div>} />}
            </section>
          </>
        )}
      </main>

      {enemy && (
        <TowerEnemyPopup enemy={enemy} name={tx(enemy.name, lang)} bossLabel={T('บอส', 'Boss')} T={T} onClose={() => setEnemy(null)} />
      )}
    </div>
  )
}

/** หัวหน้า: ฉากลูกอมของเกม + ชื่อโหมด + ครั้งที่ / เดือน / ธาตุ + ภาพประจำธาตุ + ศัตรูของครั้งนี้ */
function Hero({ s, data, lang, T, month, now, latest }: { s: EvSeason; data: EventStageIndex; lang: L; T: Tfn; month: string; now: boolean; latest: boolean }) {
  const el = ELEMENT_ICON[s.element]
  const content = tx(data.ui[`EVENT_STAGE_CONTENT_${s.element}`], lang)
  const r = data.rules
  return (
    <section className="relative overflow-hidden rounded-2xl border border-pink-200/20 bg-[#2a1636] shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
      <GameIcon icon={{ atlas: 'evmain', frame: 'eventstage_main_bg.png' }} fit="cover" className="absolute inset-0 w-full h-full opacity-90" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#1a0d26]/95 via-[#1a0d26]/70 to-[#1a0d26]/10" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#1a0d26]/90 to-transparent" />
      <div className="relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)] md:items-center gap-3 sm:gap-4 lg:gap-6 p-3 sm:p-5 lg:px-6 lg:py-6">
        <div className="min-w-0 flex flex-col">
          <GameIcon icon={titleIcon(lang)} alt={tx(data.ui.FRIEND_HOME_EVENT_STAGE, lang)} className="h-[44px] sm:h-[56px] lg:h-[64px] w-auto self-start drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-pink-400/25 px-2 text-[11px] font-bold leading-6 text-pink-50 ring-1 ring-pink-300/40">{T(`ครั้งที่ ${s.no}`, `EVENT #${s.no}`)}</span>
            {month && <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-2 text-[11.5px] font-semibold leading-6 text-white ring-1 ring-white/15"><span className="material-icons-round text-[15px] text-amber-300">event</span>{month}</span>}
            {el && (
              <span className="inline-flex items-center gap-1 rounded-md bg-black/40 pl-1 pr-2 text-[11.5px] font-semibold leading-6 text-white ring-1 ring-white/15">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/tierlist/el-${el}.png`} alt="" className="w-4 h-4" />{T('ศัตรูธาตุ', 'Enemy element')} {elementName(s.element, T)}
              </span>
            )}
            {now ? <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/25 px-2 text-[11px] font-bold leading-6 text-emerald-100 ring-1 ring-emerald-300/40"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />{T('กำลังจัดเดือนนี้', 'This month')}</span>
              : latest && <span className="rounded-md bg-amber-400/20 px-2 text-[11px] font-bold leading-6 text-amber-100 ring-1 ring-amber-300/40">{T('ล่าสุดในไฟล์เกม', 'Latest in game files')}</span>}
          </div>
          {content && <p className="mt-2.5 font-[family-name:var(--font-line)] text-[16px] sm:text-[19px] lg:text-[22px] leading-snug text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{content}</p>}
          <p className="mt-1 text-[12px] sm:text-[12.5px] lg:text-[13.5px] leading-snug text-white/75 max-w-[620px]">{tx(data.ui.EVENT_STAGE_TUTORIAL_BATTLE_STEP_1, lang)}</p>

          {/* กติกาหลัก */}
          <ul className="mt-3 lg:mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 lg:gap-2">
            {[
              { icon: 'timer', v: `${r.timeSec}${T(' วิ', 's')}`, l: T('เวลาต่อรอบ', 'Per run') },
              { icon: 'more_time', v: `+${r.bonusSec}${T(' วิ', 's')}`, l: T('ทำลายป้อม 1 ป้อม', 'Per tower') },
              { icon: 'groups', v: `${r.teamSize}`, l: T('เรนเจอร์ในทีมอีเว้นท์', 'Event team size') },
              { icon: 'trending_up', v: `+${Math.round(r.buffPerRanger * 100)}%`, l: T('คะแนน/เรนเจอร์บัฟ', 'Per buffed ranger') },
            ].map(x => (
              <li key={x.icon} className="flex flex-col gap-0.5 rounded-xl bg-black/40 px-2.5 py-1.5 lg:py-2 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="flex items-center gap-1.5">
                  <span className="flex h-6 w-6 lg:h-7 lg:w-7 shrink-0 items-center justify-center rounded-full bg-amber-400/15 ring-1 ring-amber-300/30">
                    <span className="material-icons-round text-[15px] lg:text-[17px] text-amber-300">{x.icon}</span>
                  </span>
                  <span className="font-[family-name:var(--font-line)] text-[16px] lg:text-[19px] leading-none text-white tabular-nums">{x.v}</span>
                </span>
                <span className="block truncate text-[10.5px] lg:text-[11.5px] leading-tight text-gray-300">{x.l}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ภาพประจำธาตุ + ศัตรู (แถบล่างบนภาพ) */}
        <div className="min-w-0">
          <div className="relative overflow-hidden rounded-xl ring-2 ring-white/25 shadow-[0_8px_20px_rgba(0,0,0,0.45)] aspect-[476/212]">
            <GameIcon icon={{ atlas: 'evinfo', frame: `event_stage_main_info_img_${s.element}.png` }} fit="cover" className="absolute inset-0 w-full h-full" />
            {s.enemies.length > 0 && (
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-2 pb-1.5 pt-6 sm:px-2.5 sm:pb-2">
                <span className="mb-1 shrink-0 rounded bg-black/50 px-1.5 text-[10px] font-bold uppercase leading-5 tracking-wider text-white/85 ring-1 ring-white/15">{T('ศัตรู', 'Enemies')}</span>
                <ul className="flex gap-1">
                  {s.enemies.slice(0, 6).map(u => (
                    <li key={u} className="rounded-lg bg-black/45 p-0.5 ring-1 ring-white/20 backdrop-blur-sm">
                      <GameIcon icon={thumbOf(u)} alt={u} className="w-8 h-8 sm:w-10 sm:h-10 lg:w-11 lg:h-11" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function StageDetail({ s, season, data, lang, T, topPoint, onEnemy, picker }: {
  s: EvStage; season: EvSeason; data: EventStageIndex; lang: L; T: Tfn; topPoint: number | null; onEnemy: (e: TEnemy) => void
  /** ปุ่มเลือกระดับ — แสดงบนฉากฝั่งขวาเฉพาะจอ ≥768px */
  picker?: React.ReactNode
}) {
  const [detail, setDetail] = useState<MainStageDetail | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setDetail(null); setErr(false)
    apiFetch(`/api/event-stage/${s.code}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MainStageDetail) => { if (live) setDetail(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [s.code])
  const name = tx(data.ui[`EVENT_STAGE_SELECTED_LEVEL_${DIFF_IDX[s.diff]}`], lang)

  return (
    <div className="border-t border-white/10 bg-black/25">
      {/* ── หัวด่าน: ฉากต่อสู้ของเกม ── */}
      <div className="relative overflow-hidden min-h-[130px] sm:min-h-[170px] md:min-h-[250px] flex flex-col justify-end md:flex-row md:items-stretch md:justify-between md:gap-4 bg-[#120a20]">
        <StageScene bg={s.diff === 'hard' ? 'eventstage_battle02' : 'eventstage_battle01'} field={SCENE_FIELD} seed={s.code} />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 to-transparent" />
        {/* จอ ≥1024px: ข้อมูลด่านขยาย 1.2 เท่า ชิดล่างซ้าย (พื้นที่ฉากเหลือเยอะ) */}
        {/* มุมซ้ายบน: ระดับความยาก + ธาตุของด่าน (แบบ special-stage / หน้าต่างเข้าด่านของเกม) */}
        <div className="absolute left-3 top-3 sm:left-4 z-10 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300/50 bg-black/60 px-2.5 py-0.5 min-h-[30px] text-[12.5px]">
            <span className="text-amber-100/80">{T('ระดับ', 'Difficulty')}</span>
            <EvLevelLabel diff={s.diff} name={name} lang={lang} />
          </span>
          {ELEMENT_ICON[season.element] && (
            <Chip label={T('ธาตุของด่าน', 'Stage element')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/tierlist/el-${ELEMENT_ICON[season.element]}.png`} alt="" className="ml-1 w-4 h-4" />
              <span>{elementName(season.element, T)}</span>
            </Chip>
          )}
        </div>
        <div className="relative px-3 pt-12 pb-3 sm:px-4 sm:pb-4 md:self-end lg:origin-bottom-left lg:scale-[1.2] lg:pb-5 xl:scale-[1.25]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{s.code} · {T(`ครั้งที่ ${season.no}`, `Event #${season.no}`)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Chip label={T('ไปได้ไกลสุด (ป้อมสุดท้าย)', 'Max distance (final tower)')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ระยะ', 'Distance')}</span>~{fmt(evMaxMeters(s))} m</Chip>
            <Chip label={T('เลเวลศัตรู', 'Enemy level')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ศัตรู Lv.', 'Enemy Lv.')}</span>{s.enemyLevel[0]}–{s.enemyLevel[1]}</Chip>
            <Chip label={T('ป้อม', 'Towers')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ป้อม', 'Towers')}</span>{s.towers.length}</Chip>
            <span className={`rounded-full px-2 text-[11.5px] font-bold leading-7 ring-1 ${DIFF_TONE[s.diff]}`}>{T(`คะแนน ×${s.point}`, `Points ×${s.point}`)}</span>
          </div>
        </div>
        {picker && (
          <div className="relative hidden md:flex md:items-center shrink-0 w-[390px] lg:w-[450px] my-3 mr-3 rounded-2xl bg-black/45 px-2 py-2 ring-1 ring-white/15 backdrop-blur-[3px] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
            {picker}
          </div>
        )}
      </div>

      <div className="p-3 sm:p-4 space-y-4">
        {/* ทางวิ่ง + ป้อม */}
        <section>
          <H>{T('ทางวิ่งและป้อม', 'Route & towers')}</H>
          <TowerRoute s={s} structures={data.structures} T={T} />
          <ol className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {s.towers.map((t, i) => <TowerCard key={i} i={i} t={t} st={data.structures[t.code]} T={T} />)}
          </ol>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <PointCalc key={s.code} s={s} rules={data.rules} topPoint={topPoint} T={T} />
          <ItemOdds rules={data.rules} T={T} />
        </div>

        {/* ศัตรูตามช่วง */}
        <section>
          <H>{T('ศัตรู', 'Enemies')} · {s.enemyCount}</H>
          {err && <p className="text-sm text-rose-300">{T('โหลดศัตรูไม่ได้', 'Could not load enemies')}</p>}
          {!detail && !err && <EnemySkeleton />}
          {detail && (
            <ol className="space-y-3">
              {detail.waves.map((w, i) => (
                <li key={i} className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5">
                    <span className={`flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ring-1 ${TRIGGER_TONE[w.trigger] ?? TRIGGER_TONE.SPECIAL}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1 text-[13px] text-white">{triggerText(w, T)}</span>
                    {w.delay > 0 && <span className="shrink-0 text-[11px] text-gray-400">+{w.delay}{T(' วิ', 's')}</span>}
                    <span className="shrink-0 rounded-full bg-white/10 px-1.5 text-[11px] leading-5 text-gray-300 tabular-nums">{w.enemies.length}</span>
                  </div>
                  <EnemyList list={w.enemies} lang={lang} T={T} onEnemy={onEnemy} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}
