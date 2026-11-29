'use client'

// ====================================================
// /special-stage — สเตจพิเศษ (ดาวทุกดวง) จากข้อมูลเกมของเรา
//   ข้อมูล: /api/special-stage (ดาว + ด่านทั้งหมด) + /api/special-stage/<stage> (ศัตรูแบ่งตามช่วง — โหลดตอนเปิดด่าน)
//   ที่มา/กติกาของข้อมูล: src/lib/specialStage.ts
//   การ์ดดาว = อนิเมชันดาวของเกม (res/<sa>/sp_planet_<sa>.sam) + ปุ่มด่าน 6 ปุ่มวางรอบดาวตามตำแหน่งในเกม (buttonPointX/Y)
//   → กดแล้วรายละเอียดด่านกางลงมาใต้การ์ด (ฉากต่อสู้ spbattleNN + ป้อมศัตรู twsNN + รางวัล + ศัตรู)
//
// ออกแบบมือถือก่อน: ค่าเริ่มของ class = จอมือถือ · sm:/lg: = จอใหญ่ขึ้น
// ?s=sp1601 → กางด่านนั้นให้เลย
// ====================================================

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch } from '@/lib/staticApi'
import type { TEnemy, TIcon } from '@/lib/infinityTower'
import type { MainStageDetail } from '@/lib/mainStage'
import type { SpArea, SpecialStageIndex, SpStage } from '@/lib/specialStage'
import { GameIcon } from '../infinity-tower/atlas'
import TowerEnemyPopup from '../infinity-tower/TowerEnemyPopup'
import { EnemySkeleton, SamLoop } from '../infinity-tower/TowerLoading'
import SiteHeader from '@/components/SiteHeader'
import { Chip, EnemyList, fmt, H, RewardGrid, RewardList, triggerText, TRIGGER_TONE, tx, type L, type Tfn } from '../main-stage/StageParts'

// canvas → ฝั่ง browser เท่านั้น
const StageScene = dynamic(() => import('../main-stage/StageScene'), { ssr: false })

/** ความยาวสนามที่ใช้วาดฉากหัวด่าน (pt) — เท่ากันทุกด่าน */
const SCENE_FIELD = 1600
const IC: Record<string, TIcon> = {
  heart: { atlas: 'popup', frame: 'pop_gift_icon_03.png' },
  coin: { atlas: 'popup', frame: 'pop_gift_icon_02.png' },
  exp: { atlas: 'popup', frame: 'pop_gift_icon_09.png' },
  trophy: { atlas: 'main', frame: 'endless_reward_icon_trophy.png' },
}
const EL_IMG: Record<string, string> = { fire: 'fire', water: 'water', tree: 'wood', light: 'light', dark: 'dark' }
const DAY_TH = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา']
const DAY_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
/** ระดับความยาก (difficulty หลักสิบ) → ข้อความเกม + สี */
const TIER: Record<number, { key: string; cls: string }> = {
  1: { key: 'SPECIAL_AREA_DIFF_TEXT_EASY', cls: 'bg-emerald-500/85' },
  2: { key: 'SPECIAL_AREA_DIFF_TEXT_NORMAL', cls: 'bg-amber-500/85' },
  3: { key: 'SPECIAL_AREA_DIFF_TEXT_HARD', cls: 'bg-orange-600/90' },
  4: { key: 'SPECIAL_AREA_DIFF_TEXT_SUPERHARD', cls: 'bg-rose-600/90' },
}

type Status = 'open' | 'today-off' | 'upcoming' | 'ended' | 'closed'
function statusOf(a: SpArea, now: number): Status {
  if (!a.useable) return 'closed'
  if (a.open === 'PERIOD' && a.period) {
    if (now < a.period[0]) return 'upcoming'
    if (now > a.period[1]) return 'ended'
    return 'open'
  }
  if (a.open === 'DAY_WEEK' && a.days) return a.days[(new Date(now).getDay() + 6) % 7] ? 'open' : 'today-off'
  return 'open'
}

type Filter = 'all' | 'today' | 'DAILY' | 'DAY_WEEK' | 'PERIOD'
const FILTERS: Filter[] = ['all', 'today', 'DAILY', 'DAY_WEEK', 'PERIOD']

export default function SpecialStagePage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])

  const [data, setData] = useState<SpecialStageIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [enemy, setEnemy] = useState<TEnemy | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [now] = useState(() => Date.now())

  useEffect(() => {
    apiFetch('/api/special-stage').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: SpecialStageIndex) => setData(d)).catch(() => setFailed(true))
  }, [])

  // ไม่ให้ Google เก็บหน้านี้ระหว่างที่ยังทำไม่เสร็จ
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'; m.content = 'noindex'
    document.head.appendChild(m)
    return () => { m.remove() }
  }, [])

  // ?s=sp1601 → กางด่านนั้น
  const first = useRef(true)
  useEffect(() => {
    if (!data || !first.current) return
    first.current = false
    const s = new URLSearchParams(location.search).get('s')
    if (s && data.areas.some(a => a.stages.some(st => st.code === s))) {
      setOpen(s)
      requestAnimationFrame(() => document.getElementById(`st-${s}`)?.closest('article')?.scrollIntoView({ block: 'start' }))
    }
  }, [data])

  const toggle = (code: string) => {
    const next = open === code ? null : code
    setOpen(next)
    const url = new URL(location.href)
    if (next) url.searchParams.set('s', next); else url.searchParams.delete('s')
    history.replaceState(null, '', url)
  }

  const areas = useMemo(() => (data?.areas ?? []).filter(a => {
    if (filter === 'all') return true
    if (filter === 'today') return statusOf(a, now) === 'open'
    return a.open === filter
  }), [data, filter, now])

  const filterName: Record<Filter, string> = {
    all: T('ทั้งหมด', 'All'), today: T('เปิดวันนี้', 'Open today'), DAILY: T('ทุกวัน', 'Daily'),
    DAY_WEEK: T('ตามวัน', 'Weekly'), PERIOD: T('ช่วงอีเวนต์', 'Event'),
  }

  return (
    <div className="min-h-screen pb-10">
      <SiteHeader icon="/home-icons/mission-special-stage.webp" title="Special Stage">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 overflow-x-auto">
          <div role="tablist" aria-label={T('ตัวกรอง', 'Filter')} className="flex w-max items-center gap-1 rounded-2xl bg-black/35 p-1 ring-1 ring-white/10">
            {FILTERS.map(f => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={`rounded-xl px-3 h-8 text-[13px] whitespace-nowrap transition-colors ${filter === f ? 'bg-gradient-to-b from-sky-500/60 to-indigo-700/50 text-white ring-1 ring-sky-300/40' : 'text-gray-300 hover:bg-white/10'}`}>
                {filterName[f]}
              </button>
            ))}
          </div>
        </div>
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-5">
        {failed && <p className="mt-10 text-center text-rose-300">{T('โหลดข้อมูลสเตจพิเศษไม่ได้', 'Could not load the special stages')}</p>}
        {!data && !failed && <p className="mt-10 text-center text-gray-400">{T('กำลังโหลด…', 'Loading…')}</p>}
        {data && areas.length === 0 && <p className="mt-10 text-center text-gray-400">{T('ไม่มีดาวในหมวดนี้', 'No planets here')}</p>}

        {data && (
          <ol className="space-y-3 sm:space-y-4">
            {areas.map(a => (
              <AreaCard key={a.code} a={a} data={data} lang={lang} T={T} now={now}
                open={a.stages.some(s => s.code === open) ? open : null} onToggle={toggle} onEnemy={setEnemy} />
            ))}
          </ol>
        )}
      </main>

      {enemy && (
        <TowerEnemyPopup enemy={enemy} name={tx(enemy.name, lang)} bossLabel={T('บอส', 'Boss')} T={T} onClose={() => setEnemy(null)} />
      )}
    </div>
  )
}

// ── การ์ดดาว ──

function AreaCard({ a, data, lang, T, now, open, onToggle, onEnemy }: {
  a: SpArea; data: SpecialStageIndex; lang: L; T: Tfn; now: number
  open: string | null; onToggle: (code: string) => void; onEnemy: (e: TEnemy) => void
}) {
  const st = statusOf(a, now)
  const sel = a.stages.find(s => s.code === open) ?? null
  const hearts = [...new Set(a.stages.map(s => s.needHeart))]
  const levels = a.stages.map(s => s.minLevel)
  const entries = [...new Set(a.stages.map(s => s.entries))]
  const date = (ms: number) => new Date(ms).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const STATUS: Record<Status, [string, string]> = {
    open: [T('เปิดอยู่', 'Open'), 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/30'],
    'today-off': [T('วันนี้ไม่เปิด', 'Not today'), 'bg-white/10 text-gray-300 ring-white/15'],
    upcoming: [T('ยังไม่เปิด', 'Upcoming'), 'bg-sky-500/20 text-sky-200 ring-sky-400/30'],
    ended: [T('จบแล้ว', 'Ended'), 'bg-white/10 text-gray-400 ring-white/15'],
    closed: [T('ปิดในเกม', 'Closed in game'), 'bg-rose-500/15 text-rose-200 ring-rose-400/25'],
  }

  return (
    <li>
      <article id={`area-${a.code}`} className={`overflow-hidden rounded-2xl border bg-gradient-to-b from-[#1d1036] to-[#120a20] ${open ? 'border-sky-300/50' : 'border-white/10'} ${st === 'closed' || st === 'ended' ? 'opacity-90' : ''}`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 sm:p-4">
          {/* ดาว + ปุ่มด่าน 6 ปุ่มรอบดาว (ตำแหน่งตามเกม) */}
          <Planet a={a} open={open} onToggle={onToggle} />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-[family-name:var(--font-line)] text-[20px] sm:text-[22px] leading-tight text-white">{tx(a.name, lang)}</h2>
              {EL_IMG[a.element] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/tierlist/el-${EL_IMG[a.element]}.png`} alt={a.element} className="w-5 h-5" />
              )}
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${STATUS[st][1]}`}>{STATUS[st][0]}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-gray-500">{a.code}</p>

            {/* ตารางเปิด */}
            <div className="mt-2 space-y-1.5 text-[12.5px] text-gray-300">
              {a.open === 'DAILY' && <p className="flex items-center gap-1.5"><span className="material-icons-round text-[16px] text-sky-300">event_repeat</span>{T('เปิดทุกวัน', 'Open every day')}</p>}
              {a.open === 'DAY_WEEK' && a.days && (
                <div className="flex flex-wrap gap-1" aria-label={T('วันที่เปิด', 'Open days')}>
                  {a.days.map((on, i) => (
                    <span key={i} className={`min-w-8 rounded-md px-1.5 py-0.5 text-center text-[11.5px] font-semibold ${on ? 'bg-sky-500/30 text-white ring-1 ring-sky-300/40' : 'bg-white/[0.04] text-gray-600'}`}>
                      {lang === 'th' ? DAY_TH[i] : DAY_EN[i]}
                    </span>
                  ))}
                </div>
              )}
              {a.open === 'PERIOD' && a.period && (
                <p className="flex items-center gap-1.5"><span className="material-icons-round text-[16px] text-sky-300">date_range</span>{date(a.period[0])} – {date(a.period[1])}</p>
              )}
              {a.hours.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5">
                  <span className="material-icons-round text-[16px] text-sky-300">schedule</span>
                  {a.hours.map(([s, e]) => <span key={s} className="rounded bg-white/[0.06] px-1.5 tabular-nums">{s}–{e}</span>)}
                </p>
              )}
            </div>

            {/* สรุปของดาว */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Chip icon={IC.heart} label={T('ใช้หัวใจ', 'Hearts')}>×{hearts.length > 1 ? `${Math.min(...hearts)}–${Math.max(...hearts)}` : hearts[0]}</Chip>
              <Chip label={T('เข้าได้ต่อวัน', 'Entries per day')}><span className="pl-1.5 text-[11px] text-gray-300">{T('เข้าได้', 'Entries')}</span>{entries.join('/')}{T(' ครั้ง', '')}</Chip>
              <Chip label={T('เลเวลผู้เล่นขั้นต่ำ', 'Min player level')}><span className="pl-1.5 text-[11px] text-gray-300">Lv.</span>{Math.min(...levels)}–{Math.max(...levels)}</Chip>
            </div>
          </div>
        </div>

        {sel && <StageDetail s={sel} a={a} data={data} lang={lang} T={T} onEnemy={onEnemy} />}
      </article>
    </li>
  )
}

/** ดาว + ปุ่มด่านรอบดาว — buttonPointX/Y เป็น pt จากกลางดาว (y ขึ้นบน) · กล่อง 230×210 = ขนาดแบบในเกม */
function Planet({ a, open, onToggle }: { a: SpArea; open: string | null; onToggle: (code: string) => void }) {
  const W = 230, Hh = 210
  return (
    <div className="relative mx-auto shrink-0" style={{ width: W, height: Hh }}>
      <SamLoop base={`${a.code}/sp_planet_${a.code}`} clip="idle" className="absolute inset-[16px_30px] pointer-events-none" />
      {a.stages.map(s => {
        const on = open === s.code
        return (
          <button key={s.code} id={`st-${s.code}`} onClick={() => onToggle(s.code)}
            aria-label={`${tx(s.name, 'en')}`} aria-expanded={on}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full w-10 h-10 text-[15px] font-bold transition-transform
              ${s.boss ? 'bg-gradient-to-b from-rose-500 to-red-800 text-white ring-2 ring-rose-300/70 shadow-[0_0_14px_rgba(244,63,94,0.6)]'
                : 'bg-[#1a0d33] text-lime-300 ring-2 ring-fuchsia-400/80 shadow-[0_0_12px_rgba(192,132,252,0.6)]'}
              ${on ? 'scale-125 z-10 ring-white' : 'hover:scale-110'}`}
            style={{ left: W / 2 + s.pt[0], top: Hh / 2 - s.pt[1] }}>
            {s.boss ? <span className="material-icons-round text-[20px]">pets</span> : s.idx}
          </button>
        )
      })}
    </div>
  )
}

// ── รายละเอียดด่าน ──

function StageDetail({ s, a, data, lang, T, onEnemy }: { s: SpStage; a: SpArea; data: SpecialStageIndex; lang: L; T: Tfn; onEnemy: (e: TEnemy) => void }) {
  const [detail, setDetail] = useState<MainStageDetail | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setDetail(null); setErr(false)
    apiFetch(`/api/special-stage/${s.code}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MainStageDetail) => { if (live) setDetail(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [s.code])
  const tier = s.tier != null ? TIER[s.tier] : null

  return (
    <div className="border-t border-white/10 bg-black/25">
      {/* ── หัวด่าน: ฉากต่อสู้ของเกม + ป้อมศัตรู ── */}
      <div className="relative overflow-hidden min-h-[150px] sm:min-h-[190px] flex flex-col justify-end bg-[#120a20]">
        <StageScene bg={s.bg} field={SCENE_FIELD} seed={s.bg} />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 to-transparent" />
        <span className="absolute right-2 top-2 sm:right-auto sm:left-4 sm:top-3 z-10 flex gap-1.5">
          <Chip icon={IC.heart} label={T('ใช้หัวใจ', 'Hearts')}>×{s.needHeart}</Chip>
        </span>
        <div className="relative flex flex-1 items-end gap-3 px-3 py-3 sm:px-4 sm:py-4">
          <div className="min-w-0 flex-1 self-stretch flex flex-col sm:justify-end">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{tx(a.name, lang)} · {s.code}</p>
            <p className="font-[family-name:var(--font-line)] text-[22px] sm:text-[26px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
              {tx(s.name, lang)}
              {s.boss && <span className="ml-2 align-middle rounded-md bg-rose-500/90 px-1.5 py-0.5 text-[11px] font-bold text-white">{T('บอส', 'BOSS')}</span>}
              {tier && <span className={`ml-2 align-middle rounded-md px-1.5 py-0.5 text-[11px] font-bold text-white ${tier.cls}`} title={`difficulty ${s.difficulty}`}>{tx(data.ui[tier.key], lang)}</span>}
            </p>
            <div className="mt-auto pt-1.5 sm:mt-1.5 sm:pt-0 flex flex-wrap items-center gap-1.5">
              {s.enemyTowerHp != null && (
                <Chip label={T('HP ป้อมศัตรู', 'Enemy castle HP')}><span className="pl-1.5 text-[11px] font-bold text-rose-300">HP</span>{fmt(s.enemyTowerHp)}</Chip>
              )}
              {s.distance != null && (
                <Chip label={T('ระยะสนาม', 'Field length')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ระยะ', 'Distance')}</span>{fmt(s.distance)}<span className="text-[11px] text-gray-300">pt</span></Chip>
              )}
              <Chip label={T('เข้าได้ต่อวัน', 'Entries per day')}><span className="pl-1.5 text-[11px] text-gray-300">{T('เข้าได้', 'Entries')}</span>{s.entries}{T(' ครั้ง/วัน', '/day')}</Chip>
              <Chip label={T('เลเวลผู้เล่นขั้นต่ำ', 'Min player level')}><span className="pl-1.5 text-[11px] text-gray-300">Lv.</span>{s.minLevel}+</Chip>
              {EL_IMG[s.element] && (
                <Chip label={T('ธาตุของด่าน', 'Stage element')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/tierlist/el-${EL_IMG[s.element]}.png`} alt={s.element} className="ml-1 w-4 h-4" />
                  <span className="capitalize">{s.element}</span>
                </Chip>
              )}
            </div>
          </div>
          {s.tower && (
            <SamLoop key={s.tower} base={`${s.tower}/${s.tower}-body`} clip="normal_idle"
              className="shrink-0 -mb-1 -mr-1 sm:-mr-2 w-[92px] h-[86px] sm:w-[130px] sm:h-[118px] drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]" />
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4 space-y-4">
        {/* รางวัล */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {s.first.length > 0 && (
            <section className="relative overflow-hidden rounded-xl border border-amber-300/25 bg-gradient-to-br from-amber-400/[0.14] via-amber-400/[0.04] to-transparent p-3">
              <H icon={IC.trophy}>{T('รางวัลเคลียร์ครั้งแรก', 'First clear reward')}</H>
              <RewardList list={s.first} data={data} lang={lang} cols={s.first.length > 3 ? 2 : 1} />
            </section>
          )}
          <section className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <H>{T('รางวัลเคลียร์ด่าน', 'Clear reward')}</H>
            <ul className="space-y-1.5 text-[13px]">
              <li className="flex items-center gap-2"><GameIcon icon={IC.coin} size={26} className="mx-[3px]" /><span className="flex-1 text-gray-300">{T('เหรียญ', 'Coin')}</span><span className="font-semibold text-white">{fmt(s.reward.coin)}</span></li>
              <li className="flex items-center gap-2"><GameIcon icon={IC.exp} size={26} className="mx-[3px]" /><span className="flex-1 text-gray-300">EXP</span><span className="font-semibold text-white">{fmt(s.reward.exp)}</span></li>
              <li className="flex items-center gap-2"><span className="w-8 text-center text-[10px] font-bold text-gray-400">UNIT</span><span className="flex-1 text-gray-300">{T('EXP เรนเจอร์', 'Ranger EXP')}</span><span className="font-semibold text-white">{fmt(s.reward.unitExp)}</span></li>
            </ul>
          </section>
          {s.drops.length > 0 && (
            <section className="rounded-xl border border-white/10 bg-white/[0.03] p-3 md:col-span-2">
              <H>{T('ของที่อาจได้รับ', 'Possible drops')}</H>
              <RewardGrid list={s.drops} data={data} lang={lang} />
            </section>
          )}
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

