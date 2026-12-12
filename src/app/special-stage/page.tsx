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
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch, LERICO_ORIGIN } from '@/lib/staticApi'
import type { TEnemy, TIcon } from '@/lib/infinityTower'
import type { MainStageDetail } from '@/lib/mainStage'
import type { SpArea, SpecialStageIndex, SpStage } from '@/lib/specialStage'
import { GameIcon } from '../infinity-tower/atlas'
import TowerEnemyPopup from '../infinity-tower/TowerEnemyPopup'
import { EnemySkeleton, SamLoop } from '../infinity-tower/TowerLoading'
import SiteHeader from '@/components/SiteHeader'
import { eventNotice, statusOf, visibleAreas, type Filter, type Status } from './schedule'
import DropCards from './DropCards'
import AreaRewards, { areaItems } from './AreaRewards'
import TowerGuide, { NAME as TOWER_NAME } from './TowerGuide'
import { STAGE_TOWERS } from './towers'
import { Chip, EnemyList, fmt, H, RewardGrid, RewardList, triggerText, TRIGGER_TONE, tx, type L, type Tfn } from '../main-stage/StageParts'

// canvas → ฝั่ง browser เท่านั้น
const StageScene = dynamic(() => import('../main-stage/StageScene'), { ssr: false })
const PlanetLayer = dynamic(() => import('./PlanetLayer'), { ssr: false })
const MiniMap = dynamic(() => import('./MiniMap'), { ssr: false })
// ค่าคงที่ (ไม่ดึง canvas)
const MINIMAP_ICON: Record<number, number> = { 1: 2, 2: 1, 3: 3 }
// ไฟล์เล็ก (ค่าคงที่) — นำเข้าตรงได้ ไม่ดึง canvas ตอน build
import { LEVEL_COLOR, LEVEL_RING, LEVEL_TEXT } from './levels'
import { LOCALE } from '@/i18n/langs'
import { tr } from '@/i18n/ui'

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
const BAR: Record<string, string> = { gr: 'bg-emerald-400', yl: 'bg-amber-300', or: 'bg-orange-400', red: 'bg-rose-500' }
const TIER: Record<number, { key: string }> = {
  1: { key: 'SPECIAL_AREA_DIFF_TEXT_EASY' }, 2: { key: 'SPECIAL_AREA_DIFF_TEXT_NORMAL' },
  3: { key: 'SPECIAL_AREA_DIFF_TEXT_HARD' }, 4: { key: 'SPECIAL_AREA_DIFF_TEXT_SUPERHARD' },
}

/** ระดับความยาก (special_area.difficulty / หลักสิบของ special_stage.difficulty) → ข้อความเกม */
const LEVEL_KEY: Record<number, string> = {
  1: 'SPECIAL_AREA_DIFF_TEXT_EASY', 2: 'SPECIAL_AREA_DIFF_TEXT_NORMAL', 3: 'SPECIAL_AREA_DIFF_TEXT_HARD', 4: 'SPECIAL_AREA_DIFF_TEXT_SUPERHARD',
}

const FILTERS: Filter[] = ['today', 'DAY_WEEK', 'PERIOD', 'all']

export default function SpecialStagePage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useLanguage().T

  const [data, setData] = useState<SpecialStageIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [enemy, setEnemy] = useState<TEnemy | null>(null)
  const [filter, setFilter] = useState<Filter>('today')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  /** ขนาดหน้าดาว: px ต่อ pt ของเกม — มือถือ 1.4 · จอใหญ่ 1.35 */
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)')
    const on = () => setScale(mq.matches ? 1.35 : 1.4)
    on(); mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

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
    const area = data.areas.find(a => a.stages.some(st => st.code === s))
    if (s && area) {
      if (statusOf(area, Date.now()) !== 'open') setFilter('all')
      setOpen(s)
      pendingAlign.current = area.code
    }
  }, [data])

  /**
   * เลื่อนให้ขอบบนการ์ดดาวอยู่ใต้แถบเมนูพอดี (แบบหน้า Main Stage / หอคอย)
   * การ์ดอื่นที่เพิ่งหุบ / รูปที่โหลดตามมา ทำให้หน้าขยับ → คอยปรับซ้ำ ~1.5 วิ · ผู้ใช้เลื่อนเอง = หยุดทันที
   */
  const headerRef = useRef<HTMLElement>(null)
  const pendingAlign = useRef<string | null>(null)
  /** ของที่เลือกในรางวัลของดาว (มีได้ทีละดาว) */
  const [pick, setPick] = useState<{ area: string; key: string } | null>(null)
  const alignStop = useRef<(() => void) | null>(null)
  const alignArea = useCallback((areaCode: string) => {
    alignStop.current?.()
    const el = document.getElementById(`area-${areaCode}`)
    if (!el) return
    const target = () => {
      const bar = headerRef.current?.getBoundingClientRect().bottom ?? 0
      return Math.max(0, el.getBoundingClientRect().top + window.scrollY - bar - 8)
    }
    window.scrollTo({ top: target(), behavior: 'smooth' })
    let done = false
    const timers: ReturnType<typeof setTimeout>[] = []
    const stop = () => {
      done = true
      timers.forEach(clearTimeout)
      removeEventListener('wheel', stop); removeEventListener('touchstart', stop); removeEventListener('keydown', stop)
      if (alignStop.current === stop) alignStop.current = null
    }
    alignStop.current = stop
    addEventListener('wheel', stop, { passive: true }); addEventListener('touchstart', stop, { passive: true }); addEventListener('keydown', stop)
    for (const t of [650, 900, 1200, 1500]) timers.push(setTimeout(() => {
      if (done) return
      const want = target()
      if (Math.abs(want - window.scrollY) > 2) window.scrollTo({ top: want, behavior: 'auto' })
      if (t === 1500) stop()
    }, t))
  }, [])
  // หลัง render (การ์ดเดิมที่หุบลงจะไม่ทำให้คลาด)
  useLayoutEffect(() => {
    const a = pendingAlign.current
    if (!a) return
    pendingAlign.current = null
    alignArea(a)
  }, [open, filter, pick, alignArea])

  const setStage = (next: string | null) => {
    setOpen(next)
    const url = new URL(location.href)
    if (next) url.searchParams.set('s', next); else url.searchParams.delete('s')
    history.replaceState(null, '', url)
  }
  const areaOf = (code: string) => document.getElementById(`st-${code}`)?.closest('article')?.id.replace(/^area-/, '') ?? null
  const toggle = (code: string) => {
    const next = open === code ? null : code
    // แตะด่านของดาวอื่น → ของที่เลือกไว้ในดาวก่อนหน้ารีเซ็ต
    if (pick && pick.area !== areaOf(code)) setPick(null)
    setStage(next)
    if (next) pendingAlign.current = areaOf(next)
  }
  /** กดของใน "รางวัลในดาวนี้" → ปิดด่านที่เปิดค้างไว้ถ้าด่านนั้นไม่มีของนี้ แล้วเลื่อนการ์ดดาวนี้ชิดใต้แถบเมนู */
  const choose = (area: string, key: string | null) => {
    setPick(key ? { area, key } : null)
    if (!key) return
    // ด่านที่เปิดอยู่ (ดาวเดียวกัน) มีของนี้ด้วย → เปิดค้างไว้ ไม่เลื่อนจอ · ไม่มี / อยู่ดาวอื่น → ปิดแล้วเลื่อนดาวนี้ชิดบน
    const cur = open ? data?.areas.find(a => a.code === area)?.stages.find(s => s.code === open) : null
    if (cur && [...cur.drops, ...cur.first].some(r => r.item === key)) return
    if (open) setStage(null)
    pendingAlign.current = area
  }

  const areas = useMemo(() => visibleAreas(data?.areas ?? [], filter, now), [data, filter, now])

  const filterName: Record<Filter, string> = {
    all: T('ทั้งหมด', 'All'), today: T('เปิดวันนี้', 'Open today'),
    DAY_WEEK: T('ตามวัน', 'Weekly'), PERIOD: T('ช่วงอีเว้น', 'Event'),
  }

  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader ref={headerRef} icon="/home-icons/mission-special-stage.webp" title="Special Stage">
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

        {/* ป้อมกลางสนาม 3 แบบ (special_structure) — กางดูได้ */}
        {data && <TowerGuide data={data} lang={lang} T={T} />}

        {data && (
          <ol className="space-y-3 sm:space-y-4">
            {areas.map(a => (
              <li key={a.code}>
                <AreaCard a={a} data={data} lang={lang} T={T} now={now} scale={scale}
                  open={a.stages.some(s => s.code === open) ? open : null} onToggle={toggle} onEnemy={setEnemy}
                  pick={pick?.area === a.code ? pick.key : null} onPick={key => choose(a.code, key)} />
              </li>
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

function AreaCard({ a, data, lang, T, now, scale, open, onToggle, onEnemy, pick, onPick }: {
  a: SpArea; data: SpecialStageIndex; lang: L; T: Tfn; now: number; scale: number
  open: string | null; onToggle: (code: string) => void; onEnemy: (e: TEnemy) => void
  pick: string | null; onPick: (key: string | null) => void
}) {
  const st = statusOf(a, now)
  const notice = eventNotice(a)
  const sel = a.stages.find(s => s.code === open) ?? null
  const hearts = [...new Set(a.stages.map(s => s.needHeart))]
  const levels = a.stages.map(s => s.minLevel)
  const entries = [...new Set(a.stages.map(s => s.entries))]
  /** รางวัลทั้งหมดของดาว + ของที่กดเลือกไว้ (ไฮไลท์ด่านที่มีของนี้) */
  const rewards = useMemo(() => areaItems(a), [a])
  const pickItem = rewards.find(x => x.key === pick)
  const mark = pickItem ? a.stages.filter(s => pickItem.drop.has(s.code) || pickItem.first.has(s.code)).map(s => s.code) : null
  const date = (ms: number, timeZone?: string) => new Date(ms).toLocaleDateString(lang === 'en' ? 'en-GB' : LOCALE[lang], { day: 'numeric', month: 'short', year: 'numeric', timeZone })
  const STATUS: Record<Status, [string, string]> = {
    open: [T('เปิดอยู่', 'Open'), 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/30'],
    'today-off': [T('วันนี้ไม่เปิด', 'Not today'), 'bg-white/10 text-gray-300 ring-white/15'],
    upcoming: [T('ยังไม่เปิด', 'Upcoming'), 'bg-sky-500/20 text-sky-200 ring-sky-400/30'],
    maintenance: [T('ปิดเมื่อเริ่มปรับปรุง', 'Ends at maintenance'), 'bg-amber-500/20 text-amber-200 ring-amber-400/30'],
    ended: [T('จบแล้ว', 'Ended'), 'bg-white/10 text-gray-400 ring-white/15'],
    closed: [T('ปิดในเกม', 'Closed in game'), 'bg-rose-500/15 text-rose-200 ring-rose-400/25'],
  }

  return (
    <>
      <article id={`area-${a.code}`} className={`relative overflow-hidden rounded-2xl border bg-gradient-to-r from-black/30 via-[#120a20]/70 to-[#120a20]/85 backdrop-blur-[2px] ${open ? 'border-fuchsia-300/45' : 'border-white/10'}`}>
        {/* ระดับความยากของดาว — มุมซ้ายบนของการ์ด (ไอคอนของเกม specialstage_difficulty_icon_<สี> + ง่าย/ปกติ/ยาก) */}
        {LEVEL_COLOR[a.level] && LEVEL_KEY[a.level] && (
          <span className={`absolute left-3 top-3 sm:left-4 sm:top-4 z-10 inline-flex items-center gap-1 rounded-full bg-black/60 h-7 pl-1 pr-2.5 ring-1 backdrop-blur ${LEVEL_RING[LEVEL_COLOR[a.level]]}`}>
            <GameIcon icon={{ atlas: 'specialui', frame: `specialstage_difficulty_icon_${LEVEL_COLOR[a.level]}.png` }} className="shrink-0" size={22} />
            <span className={`font-[family-name:var(--font-line)] text-[13px] leading-none ${LEVEL_TEXT[LEVEL_COLOR[a.level]]}`}>{tx(data.ui[LEVEL_KEY[a.level]], lang)}</span>
          </span>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 sm:p-4">
          {/* หน้าดาวแบบในเกม — ดาว ปุ่มด่าน ป้ายชื่อ ป้ายระดับ วางตามพิกัดเกม (PlanetLayer.tsx) */}
          <div className="shrink-0 mx-auto">
            <PlanetLayer a={a} lang={lang} open={open} onToggle={onToggle} scale={scale}
              lit={st === 'open'} mark={mark} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-[family-name:var(--font-line)] text-[20px] sm:text-[22px] leading-tight text-white">{tx(a.name, lang)}</h2>
              {EL_IMG[a.element] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/tierlist/el-${EL_IMG[a.element]}.png`} alt={a.element} className="w-5 h-5" />
              )}
            </div>

            {/* ตารางเปิด */}
            <div className="mt-2 space-y-1.5 text-[12.5px] text-gray-300">
              {/* สถานะ (เปิดอยู่ / วันนี้ไม่เปิด / จบแล้ว …) นำหน้าตารางเปิดของดาว */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${STATUS[st][1]}`}>{STATUS[st][0]}</span>
              {a.open === 'DAILY' && <span>{T('เปิดทุกวัน', 'Open every day')}</span>}
              {a.open === 'DAY_WEEK' && a.days && (
                <div className="flex flex-wrap gap-1" aria-label={T('วันที่เปิด', 'Open days')}>
                  {a.days.map((on, i) => (
                    <span key={i} className={`min-w-8 rounded-md px-1.5 py-0.5 text-center text-[11.5px] font-semibold ${on ? 'bg-sky-500/30 text-white ring-1 ring-sky-300/40' : 'bg-white/[0.04] text-gray-600'}`}>
                      {lang === 'th' ? DAY_TH[i] : lang === 'en' ? DAY_EN[i] : new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short' }).format(new Date(2024, 0, 1 + i))}
                    </span>
                  ))}
                </div>
              )}
              {a.open === 'PERIOD' && a.period && (
                <span>{notice
                  ? <>{date(notice.start, 'Asia/Tokyo')} - {date(notice.maintenanceDay, 'Asia/Tokyo')}</>
                  : <>{date(a.period[0], 'Asia/Tokyo')} - {date(a.period[1], 'Asia/Tokyo')}</>}</span>
              )}
              </div>
              {a.hours.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5">
                  <span className="material-icons-round text-[16px] text-sky-300">schedule</span>
                  {a.hours.map(([s, e]) => <span key={s} className="rounded bg-white/[0.06] px-1.5 tabular-nums">{s}-{e}</span>)}
                </p>
              )}
            </div>

            {/* สรุปของดาว */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Chip icon={IC.heart} label={T('ใช้หัวใจ', 'Hearts')}>×{hearts.length > 1 ? `${Math.min(...hearts)}-${Math.max(...hearts)}` : hearts[0]}</Chip>
              <Chip label={T('เข้าได้ต่อวัน', 'Entries per day')}><span className="pl-1.5 text-[11px] text-gray-300">{T('เข้าได้', 'Entries')}</span>{entries.join('/')}{T(' ครั้ง', '')}</Chip>
              <Chip label={T('เลเวลผู้เล่นขั้นต่ำ', 'Min player level')}><span className="pl-1.5 text-[11px] text-gray-300">Lv.</span>{Math.min(...levels)}-{Math.max(...levels)}</Chip>
            </div>

            <AreaRewards a={a} list={rewards} items={data.items} lang={lang} T={T} pick={pick} onPick={onPick} />
          </div>
        </div>

        {sel && <StageDetail s={sel} a={a} data={data} lang={lang} T={T} onEnemy={onEnemy} />}
      </article>
    </>
  )
}

// ── รายละเอียดด่าน ──

function StageDetail({ s, a, data, lang, T, onEnemy }: { s: SpStage; a: SpArea; data: SpecialStageIndex; lang: L; T: Tfn; onEnemy: (e: TEnemy) => void }) {
  const [detail, setDetail] = useState<MainStageDetail | null>(null)
  const [err, setErr] = useState(false)
  /** รายชื่อป้อม (ชนิด/ระดับ/ระยะ) — ซ่อนไว้ กดหัวข้อเพื่อกางลง */
  const [towerList, setTowerList] = useState(false)
  useEffect(() => {
    let live = true
    setDetail(null); setErr(false)
    apiFetch(`/api/special-stage/${s.code}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MainStageDetail) => { if (live) setDetail(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [s.code])
  // ระดับความยากแบบหน้าต่างเข้าด่านของเกม: "ระดับความยาก ยาก ▮▮▮▮▮▮"
  //   ระดับ = หลักสิบของ difficulty (ดาวแบบใหม่) หรือระดับของดาว · จำนวนขีด = หลักหน่วย (1–6)
  const tierNo = s.tier ?? a.level
  const tier = TIER[tierNo] ?? null
  const bars = Math.min(6, s.difficulty >= 10 ? s.difficulty % 10 : s.difficulty)
  const color = LEVEL_COLOR[tierNo]

  return (
    <div className="border-t border-white/10 bg-black/25">
      {/* ── หัวด่าน: ฉากต่อสู้ของเกม + ป้อมศัตรู ── */}
      <div className="relative overflow-hidden min-h-[150px] sm:min-h-[190px] lg:min-h-0 flex flex-col justify-end bg-[#120a20]">
        <StageScene bg={s.bg} field={SCENE_FIELD} seed={s.bg} />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 to-transparent" />
        {/* ระดับความยาก — มุมซ้ายบนของฉาก (แบบหน้าต่างเข้าด่านของเกม) */}
        {/* มุมซ้ายบน: ระดับความยาก + ธาตุของด่าน (ชิดขวาของระดับความยาก) */}
        <div className="absolute left-2 top-2 sm:left-4 sm:top-3 z-10 flex items-center gap-1.5">
        {tier && color && (
          <p className="inline-flex w-max items-center gap-2 rounded-md border border-violet-300/50 bg-black/60 px-2.5 py-1 text-[12.5px]" title={`difficulty ${s.difficulty}`}>
            <span className="text-violet-200">{T('ระดับความยาก', 'Difficulty')}</span>
            <span className="font-semibold text-amber-300">{tx(data.ui[tier.key], lang)}</span>
            {/* ขีดความยาก 6 ช่อง เต็มตามระดับ (ในเกมขีดทึบสีตามระดับ) */}
            <span className="flex gap-[3px]" aria-label={`${bars}/6`}>
              {Array.from({ length: 6 }, (_, i) => <span key={i} className={`w-[6px] h-[14px] rounded-[1px] ${i < bars ? BAR[color] : 'bg-white/10'}`} />)}
            </span>
          </p>
        )}
        {EL_IMG[s.element] && (
          <Chip label={T('ธาตุของด่าน', 'Stage element')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/tierlist/el-${EL_IMG[s.element]}.png`} alt={s.element} className="ml-1 w-4 h-4" />
            <span className="capitalize">{s.element}</span>
          </Chip>
        )}
        </div>
        <div className="relative flex flex-1 items-end gap-3 px-3 pt-11 pb-3 sm:px-4 sm:pt-12 sm:pb-4 lg:pt-3 lg:pb-3">
          <div className="min-w-0 flex-1 self-stretch flex flex-col sm:justify-end lg:pt-9">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{tx(a.name, lang)} · {s.code}</p>
            <p className="font-[family-name:var(--font-line)] text-[22px] sm:text-[26px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
              {tx(s.name, lang)}
              {s.boss && <span className="ml-2 align-middle rounded-md bg-rose-500/90 px-1.5 py-0.5 text-[11px] font-bold text-white">{T('บอส', 'BOSS')}</span>}
            </p>
            {/* มือถือ: HP / ระยะ คนละบรรทัด · คอม: แถวเดียว */}
            <div className="mt-auto pt-1.5 sm:mt-1.5 sm:pt-0 flex flex-col items-start sm:flex-row sm:flex-wrap sm:items-center gap-1.5">
              {s.enemyTowerHp != null && (
                <Chip label={T('HP ป้อมศัตรู', 'Enemy castle HP')}><span className="pl-1.5 text-[11px] font-bold text-rose-300">HP</span>{fmt(s.enemyTowerHp)}</Chip>
              )}
              {s.distance != null && (
                <Chip label={T('ระยะสนาม', 'Field length')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ระยะ', 'Distance')}</span>{fmt(s.distance)}<span className="text-[11px] text-gray-300">pt</span></Chip>
              )}
            </div>
          </div>
          {/* คอม: รางวัลลอยอยู่บนฉากข้างป้อม (แบบหน้าด่านหลัก) — มือถืออยู่ข้างล่างตามเดิม */}
          <div className="hidden lg:flex shrink-0 items-stretch gap-2">
            {s.first.length > 0 && (
              <div className={`relative ${s.first.length > 2 ? 'w-[340px]' : 'w-[230px]'} overflow-hidden rounded-xl bg-gradient-to-br from-amber-500/30 via-black/55 to-black/60 p-2.5 ring-1 ring-amber-300/40 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)]`}>
                <span className="pointer-events-none absolute -left-6 -top-8 h-20 w-24 rounded-full bg-amber-400/30 blur-2xl" />
                <H icon={IC.trophy}>{T('รางวัลเคลียร์ครั้งแรก', 'First clear reward')}</H>
                <RewardList list={s.first} data={data} lang={lang} cols={s.first.length > 2 ? 2 : 1} />
              </div>
            )}
            <div className="w-[200px] rounded-xl bg-black/55 p-2.5 ring-1 ring-white/15 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <H>{T('รางวัลเคลียร์ด่าน', 'Clear reward')}</H>
              <ClearReward s={s} T={T} />
            </div>
          </div>
          {s.tower && (
            <SamLoop key={s.tower} base={`${s.tower}/${s.tower}-body`} clip="normal_idle"
              className="shrink-0 -mb-1 -mr-1 sm:-mr-2 w-[92px] h-[86px] sm:w-[130px] sm:h-[118px] drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]" />
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4 space-y-4">
        {/* แถวใต้ฉาก: เงื่อนไขเข้าด่าน หัวใจ / เลเวล / จำนวนครั้ง (บน) + ป้อมในด่าน (ล่าง)
            — ย้ายออกจากฉาก ไม่ให้ทับป้อมศัตรู และให้หัวด่านทุกด่านหน้าตาเหมือนกัน */}
        <div className="flex flex-col gap-3">
        <ul className="flex flex-wrap items-center gap-1.5" aria-label={T('เงื่อนไขเข้าด่าน', 'Entry requirements')}>
          <li><Chip icon={IC.heart} label={T('ใช้หัวใจ', 'Hearts')}>×{s.needHeart}</Chip></li>
          <li><Chip label={T('เลเวลผู้เล่นขั้นต่ำ', 'Min player level')}><span className="pl-1.5 text-[11px] text-gray-300">Lv.</span>{s.minLevel}+</Chip></li>
          <li><Chip label={T('เข้าได้ต่อวัน', 'Entries per day')}><span className="pl-1.5 text-[11px] text-gray-300">{T('เข้าได้', 'Entries')}</span>{s.entries}{T(' ครั้ง/วัน', '/day')}</Chip></li>
        </ul>
        {/* ป้อมกลางสนามของด่าน — มินิแมพแบบหน้าต่างเข้าด่านของเกม (ข้อมูลบันทึกจากภาพเกม: towers.ts) */}
        <section className="min-w-0">
          {STAGE_TOWERS[s.code]?.length ? (
            <>
              {/* มือถือ: กดหัวข้อเพื่อกางรายชื่อป้อม · คอม: แสดงเลย ไม่มีปุ่ม */}
              <button onClick={() => setTowerList(v => !v)} aria-expanded={towerList}
                className="sm:hidden mb-2 flex items-center gap-1 text-[12px] font-semibold uppercase tracking-wider text-gray-300 hover:text-white">
                {T('ป้อมในด่าน', 'Towers in this stage')}
                <span className={`material-icons-round text-[20px] transition-transform ${towerList ? 'rotate-90' : ''}`}>chevron_right</span>
              </button>
              <div className="hidden sm:block"><H>{T('ป้อมในด่าน', 'Towers in this stage')}</H></div>
            </>
          ) : (
            <H>{T('ป้อมในด่าน', 'Towers in this stage')}</H>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <MiniMap towers={STAGE_TOWERS[s.code] ?? null} distance={s.distance ?? 1} className="w-full max-w-[440px] sm:max-w-[320px] shrink-0" />
            {STAGE_TOWERS[s.code]?.length ? (
              <ol className={`${towerList ? 'flex' : 'hidden'} sm:flex flex-wrap gap-1.5 text-[12.5px]`}>
                {[...STAGE_TOWERS[s.code]].sort((x, y) => x.loc - y.loc).map((t, i) => (
                  <li key={i} className="flex items-center gap-1 rounded-full bg-white/[0.06] pl-1.5 pr-2.5 h-7 ring-1 ring-white/10">
                    <GameIcon icon={{ atlas: 'specialentry', frame: `specialstage_minimap_icon_0${MINIMAP_ICON[t.type]}.png` }} size={14} />
                    <span className="text-gray-200">{tr(TOWER_NAME[t.type][0], TOWER_NAME[t.type][1])}</span>
                    <span className="font-semibold text-amber-200">Lv.{t.lv}</span>
                    <span className="text-[11px] text-gray-500">{t.loc}pt</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[12.5px] text-gray-400">{STAGE_TOWERS[s.code] ? T('ด่านนี้ไม่มีป้อมกลางสนาม', 'This stage has no middle towers') : T('ยังไม่มีข้อมูลป้อมของด่านนี้', 'No tower data for this stage yet')}</p>
            )}
          </div>
        </section>
        </div>

        {/* รางวัล */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {s.first.length > 0 && (
            <section className="lg:hidden relative overflow-hidden rounded-xl border border-amber-300/25 bg-gradient-to-br from-amber-400/[0.14] via-amber-400/[0.04] to-transparent p-3">
              <H icon={IC.trophy}>{T('รางวัลเคลียร์ครั้งแรก', 'First clear reward')}</H>
              <RewardList list={s.first} data={data} lang={lang} cols={s.first.length > 3 ? 2 : 1} />
            </section>
          )}
          <section className="lg:hidden rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <H>{T('รางวัลเคลียร์ด่าน', 'Clear reward')}</H>
            <ClearReward s={s} T={T} />
          </section>
          {s.drops.length > 0 && (
            <section className="rounded-xl border border-white/10 bg-white/[0.03] p-3 md:col-span-2 lg:col-span-2">
              <H>{T('ของที่อาจได้รับ', 'Possible drops')}</H>
              <DropCards list={s.drops} items={data.items} lang={lang} />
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

function ClearReward({ s, T }: { s: SpStage; T: Tfn }) {
  return (
    <ul className="relative space-y-1.5 text-[13px]">
      <li className="flex items-center gap-2"><GameIcon icon={IC.coin} size={26} className="mx-[3px]" /><span className="flex-1 text-gray-300">{T('เหรียญ', 'Coin')}</span><span className="font-semibold text-white">{fmt(s.reward.coin)}</span></li>
      <li className="flex items-center gap-2"><GameIcon icon={IC.exp} size={26} className="mx-[3px]" /><span className="flex-1 text-gray-300">EXP</span><span className="font-semibold text-white">{fmt(s.reward.exp)}</span></li>
      <li className="flex items-center gap-2"><span className="w-8 text-center text-[10px] font-bold text-gray-400">UNIT</span><span className="flex-1 text-gray-300">{T('EXP เรนเจอร์', 'Ranger EXP')}</span><span className="font-semibold text-white">{fmt(s.reward.unitExp)}</span></li>
    </ul>
  )
}
