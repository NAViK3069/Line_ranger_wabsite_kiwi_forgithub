'use client'

// ====================================================
// /advent-stage — สเตจจุติ (ทุกพื้นที่) จากข้อมูลเกมของเรา
//   ข้อมูล: /api/advent-stage (พื้นที่ + ด่าน 5 ระดับ) · /api/advent-stage/<stage> (ศัตรูแบ่งตามช่วง — โหลดตอนเปิดด่าน)
//           /api/advent-stage/rangers (เรนเจอร์ต้านทาน / ใช้อัพไฮเปอร์ — โหลดตอนกดดูรายชื่อ)
//   ที่มา/กติกาของข้อมูล: src/lib/adventStage.ts
//   การ์ดพื้นที่ = วิหารของเกม (advent_select advent_main_temple) + เรนเจอร์จุติ + ปุ่มระดับ 5 ปุ่มแบบหน้าต่างเลือกระดับของเกม
//   (ภาพปุ่ม advent_popup_level_<ระดับ> + ตัวหนังสือ ml_advent_popup_level_<ระดับ>_<ภาษา> — LevelChoice.tsx)
//   → กดระดับแล้วรายละเอียดด่านกางลงมาใต้การ์ด (ฉากต่อสู้ advent_battle0N + บอส + ผลลัพธ์ขัดขวาง + รางวัล + ศัตรู)
//   เวลาเปิดของแต่ละพื้นที่ = เซิร์ฟเวอร์เกมส่งมา ไม่อยู่ในไฟล์เกม → ไม่แสดง
//
// ปุ่มในหน้าแรก: HomeMenu.tsx · ออกแบบมือถือก่อน: ค่าเริ่มของ class = จอมือถือ · sm:/lg: = จอใหญ่ขึ้น
// ?s=as0175 → กางด่านนั้นให้เลย
// ====================================================

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch } from '@/lib/staticApi'
import type { TEnemy, TIcon } from '@/lib/infinityTower'
import type { MainStageDetail } from '@/lib/mainStage'
import type { AdvAbility, AdvArea, AdvBoss, AdvDiff, AdventRangers, AdventStageIndex, AdvStage } from '@/lib/adventStage'
import { GameIcon } from '../infinity-tower/atlas'
import TowerEnemyPopup from '../infinity-tower/TowerEnemyPopup'
import { EnemySkeleton, SamLoop } from '../infinity-tower/TowerLoading'
import SiteHeader from '@/components/SiteHeader'
import DropCards from '../special-stage/DropCards'
import { Chip, ELEMENT_ICON, EnemyList, fmt, H, RewardList, short, thumbOf, triggerText, TRIGGER_TONE, tx, type L, type Tfn } from '../main-stage/StageParts'
import RangerModal, { type RangerList } from './RangerModal'
import { LevelChoice, LevelLabel } from './LevelChoice'
import TempleArt from './TempleArt'
import { SFX } from '@/contexts/SoundContext'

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
/** ลำดับระดับ (= ADV_DIFFS ใน lib — lib ฝั่งเซิร์ฟเวอร์ import มาฝั่ง browser ไม่ได้) */
const DIFFS: AdvDiff[] = ['very_easy', 'easy', 'normal', 'hard', 'very_hard']

type Filter = 'all' | 'advent' | 'collab'
const FILTERS: Filter[] = ['advent', 'collab', 'all']
const TEMPLE: TIcon = { atlas: 'advent', frame: 'advent_main_temple.png' }
/** สีแท็บที่เลือก (แบบแท็บโหมดของหน้า Main Stage) */
const FILTER_TONE: Record<Filter, string> = {
  advent: 'from-amber-400/45 to-orange-600/35 ring-amber-200/40 shadow-[0_4px_14px_rgba(251,191,36,0.3)]',
  collab: 'from-fuchsia-400/45 to-pink-700/35 ring-fuchsia-200/40 shadow-[0_4px_14px_rgba(232,121,249,0.3)]',
  all: 'from-sky-400/45 to-indigo-600/35 ring-sky-200/40 shadow-[0_4px_14px_rgba(56,189,248,0.3)]',
}
const GIMMICKS = ['ab001_sleep', 'ab002_poison', 'ab003_reaper', 'ab004_ink', 'ab005_sirensong']

export default function AdventStagePage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])

  const [data, setData] = useState<AdventStageIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [enemy, setEnemy] = useState<TEnemy | null>(null)
  const [filter, setFilter] = useState<Filter>('advent')
  const [gimmick, setGimmick] = useState<string | null>(null)
  const [rangers, setRangers] = useState<AdventRangers | null>(null)
  const [modal, setModal] = useState<RangerList | null>(null)

  useEffect(() => {
    apiFetch('/api/advent-stage').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: AdventStageIndex) => setData(d)).catch(() => setFailed(true))
  }, [])
  // รายชื่อเรนเจอร์ (ไฟล์ใหญ่) — โหลดเมื่อเปิดดูครั้งแรก
  const rangersAsked = useRef(false)
  const showList = (l: RangerList) => {
    setModal(l)
    if (rangersAsked.current) return
    rangersAsked.current = true
    apiFetch('/api/advent-stage/rangers').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: AdventRangers) => setRangers(d)).catch(() => { rangersAsked.current = false })
  }

  // ไม่ให้ Google เก็บหน้านี้ระหว่างที่ยังทำไม่เสร็จ
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'; m.content = 'noindex'
    document.head.appendChild(m)
    return () => { m.remove() }
  }, [])

  // ?s=as0175 → กางด่านนั้น
  const first = useRef(true)
  useEffect(() => {
    if (!data || !first.current) return
    first.current = false
    const s = new URLSearchParams(location.search).get('s')
    const area = data.areas.find(a => a.stages.some(st => st.code === s))
    // ค่าเริ่มเปิดแท็บเรนเจอร์จุติ — ด่านคอลแลบต้องสลับแท็บก่อน ไม่งั้นการ์ดถูกกรองทิ้ง
    if (s && area) { setOpen(s); if (area.collab) setFilter('collab'); pendingAlign.current = area.code }
  }, [data])

  /**
   * เลื่อนให้ขอบบนการ์ดพื้นที่อยู่ใต้แถบเมนูพอดี (แบบหน้า Special Stage)
   * รูปที่โหลดตามมาทำให้หน้าขยับ → คอยปรับซ้ำ ~1.5 วิ · ผู้ใช้เลื่อนเอง = หยุดทันที
   */
  const headerRef = useRef<HTMLElement>(null)
  const pendingAlign = useRef<string | null>(null)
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
  useLayoutEffect(() => {
    const a = pendingAlign.current
    if (!a) return
    pendingAlign.current = null
    alignArea(a)
  }, [open, alignArea])

  const toggle = (area: string, code: string) => {
    const next = open === code ? null : code
    setOpen(next)
    const url = new URL(location.href)
    if (next) url.searchParams.set('s', next); else url.searchParams.delete('s')
    history.replaceState(null, '', url)
    if (next) pendingAlign.current = area
  }

  const areas = useMemo(() => (data?.areas ?? []).filter(a =>
    (filter === 'all' || (filter === 'collab') === a.collab) && (!gimmick || a.gimmick === gimmick)), [data, filter, gimmick])

  const filterName: Record<Filter, string> = {
    all: T('ทั้งหมด', 'All'), advent: T('เรนเจอร์จุติ', 'Advent Rangers'), collab: T('คอลแลบ', 'Collab'),
  }
  // จำนวนพื้นที่ของแต่ละหมวด (นับตามตัวกรองผลลัพธ์ขัดขวางที่เลือกอยู่)
  const counts = useMemo(() => {
    const list = (data?.areas ?? []).filter(a => !gimmick || a.gimmick === gimmick)
    return { advent: list.filter(a => !a.collab).length, collab: list.filter(a => a.collab).length, all: list.length } as Record<Filter, number>
  }, [data, gimmick])
  // ไอคอนแท็บ: เรนเจอร์จุติตัวแรกของหมวด · ทั้งหมด = ขีด 3 ขีด (null → ไอคอน menu)
  const filterIcon = useMemo(() => {
    const first = (c: boolean) => data?.areas.find(a => a.collab === c && a.unit)?.unit
    const adv = first(false), col = first(true)
    return { advent: adv ? thumbOf(adv) : TEMPLE, collab: col ? thumbOf(col) : TEMPLE, all: null } as Record<Filter, TIcon | null>
  }, [data])
  const counterOf = (g: string) => data?.areas.find(a => a.gimmick === g)?.counter ?? null

  // หัวรายชื่อเรนเจอร์
  const modalHead = (() => {
    if (!modal || !data) return null
    if (modal.kind === 'counter') {
      const ab = data.abilities[modal.code]
      return { title: `${tx(data.ui.RETAIN_ABILITY_RANGERS, lang)} · ${tx(ab?.name, lang)}`, icon: ab?.icon ? { url: ab.icon } : null, note: tx(ab?.desc, lang) }
    }
    const it = data.items[`UNIT:${modal.unit}`]
    return {
      title: T(`ใช้ ${tx(it?.name, lang)} อัพเกรดขั้นไฮเปอร์`, `Hyper Evolve with ${tx(it?.name, lang)}`),
      icon: thumbOf(modal.unit), note: T('ตัวเลข = จำนวนที่ใช้ต่อการอัพเกรด 1 ครั้ง', 'Number = copies needed per evolution'),
    }
  })()

  return (
    <div className="relative min-h-screen pb-24 sm:pb-10">
      <SiteHeader ref={headerRef} icon="/home-icons/mission-advent-stage.webp"
        title={data ? tx(data.ui.HOME_MENU_ADVENT, lang) || 'Advent Stage' : 'Advent Stage'}>
        <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 flex items-center gap-2">
          {/* แท็บหมวด — คอม: อยู่ในแถบบน · มือถือ: แถบล่าง */}
          <div role="tablist" aria-label={T('หมวด', 'Category')} className="hidden sm:flex shrink-0 items-center gap-1 rounded-2xl bg-black/35 p-1 ring-1 ring-white/10">
            {FILTERS.map(f => (
              <FilterTab key={f} on={filter === f} tone={FILTER_TONE[f]} icon={filterIcon[f]} label={filterName[f]} n={counts[f]} onClick={() => setFilter(f)} />
            ))}
          </div>
          {/* กรองตามผลลัพธ์ขัดขวาง — ไอคอน = ความสามารถที่ต้านได้ · กดซ้ำ = ยกเลิก */}
          {data && (
            <div className="min-w-0 overflow-x-auto sm:ml-auto [scrollbar-width:none]">
              <div role="group" aria-label={tx(data.ui.GIMMICK_EFFECT, lang)} className="flex w-max items-center gap-1 rounded-2xl bg-black/35 p-1 ring-1 ring-white/10">
                {GIMMICKS.map(g => {
                  const ab = data.abilities[g], c = counterOf(g), ci = c ? data.abilities[c]?.icon : null
                  const on = gimmick === g
                  return (
                    <button key={g} onClick={() => setGimmick(on ? null : g)} aria-pressed={on} title={`${tx(ab?.name, lang)} → ${tx(c ? data.abilities[c]?.name : null, lang)}`}
                      className={`flex items-center gap-1.5 h-9 sm:h-10 rounded-xl pl-1 pr-2.5 text-[12.5px] sm:text-[13px] whitespace-nowrap transition-all ${on
                        ? 'bg-gradient-to-b from-violet-400/45 to-fuchsia-700/35 text-white ring-1 ring-violet-200/40 shadow-[0_4px_14px_rgba(167,139,250,0.3)]'
                        : 'text-gray-300 hover:bg-white/[0.07] hover:text-white'}`}>
                      <span className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8">{ci ? <GameIcon icon={{ url: ci }} size={26} /> : null}</span>
                      <span className="font-semibold">{tx(ab?.name, lang)}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-5">
        {failed && <p className="mt-10 text-center text-rose-300">{T('โหลดข้อมูลสเตจจุติไม่ได้', 'Could not load the advent stages')}</p>}
        {!data && !failed && <p className="mt-10 text-center text-gray-400">{T('กำลังโหลด…', 'Loading…')}</p>}

        {data && areas.length === 0 && <p className="mt-10 text-center text-gray-400">{T('ไม่มีพื้นที่ในหมวดนี้', 'Nothing here')}</p>}

        {data && (
          <ol className="space-y-3 sm:space-y-4">
            {areas.map(a => (
              <li key={a.code}>
                <AreaCard a={a} data={data} lang={lang} T={T}
                  open={a.stages.some(s => s.code === open) ? open : null}
                  onToggle={code => toggle(a.code, code)} onEnemy={setEnemy} onList={showList} />
              </li>
            ))}
          </ol>
        )}
      </main>

      {/* แถบล่างมือถือ: หมวด */}
      {data && (
        <nav className="sm:hidden fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#120a20]/95 backdrop-blur px-2 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))]">
          <div role="tablist" aria-label={T('หมวด', 'Category')} className="grid grid-cols-3 gap-1">
            {FILTERS.map(f => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition-all ${filter === f ? `bg-gradient-to-b ring-1 text-white ${FILTER_TONE[f]}` : 'text-gray-400'}`}>
                {filterIcon[f] ? <GameIcon icon={filterIcon[f]} size={26} /> : <span className="material-icons-round text-[24px] leading-[26px]" aria-hidden>menu</span>}
                <span className="text-[11px] font-semibold leading-none">{filterName[f]}</span>
                <span className={`absolute right-1.5 top-1 rounded-full px-1 text-[9.5px] leading-[14px] tabular-nums ${filter === f ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-400'}`}>{counts[f]}</span>
              </button>
            ))}
          </div>
        </nav>
      )}

      {enemy && (
        <TowerEnemyPopup enemy={enemy} name={tx(enemy.name, lang)} bossLabel={T('บอส', 'Boss')} T={T} onClose={() => setEnemy(null)} />
      )}
      {modal && modalHead && (
        <RangerModal list={modal} data={rangers} title={modalHead.title} icon={modalHead.icon} note={modalHead.note}
          lang={lang} T={T} onClose={() => setModal(null)} />
      )}
    </div>
  )
}

/** แท็บหมวดบนคอม — ไอคอน + ชื่อ + จำนวน (แบบ ModeTab ของหน้า Main Stage) */
function FilterTab({ on, tone, icon, label, n, onClick }: { on: boolean; tone: string; icon: TIcon | null; label: string; n: number; onClick: () => void }) {
  return (
    <button role="tab" aria-selected={on} onClick={onClick}
      className={`flex items-center gap-2 h-10 rounded-xl pl-1.5 pr-3 text-sm whitespace-nowrap transition-all ${on
        ? `bg-gradient-to-b text-white ring-1 ${tone}` : 'text-gray-300 hover:bg-white/[0.07] hover:text-white'}`}>
      <span className="flex items-center justify-center w-8 h-8">
        {icon ? <GameIcon icon={icon} size={28} /> : <span className="material-icons-round text-[24px]" aria-hidden>menu</span>}
      </span>
      <span className="font-semibold">{label}</span>
      <span className={`rounded-full px-1.5 text-[11px] leading-5 tabular-nums ${on ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-400'}`}>{n}</span>
    </button>
  )
}

// ── การ์ดพื้นที่ ──

/** สีของการ์ดตามธาตุของพื้นที่ (ขอบ · ชิป · แสงพื้นหลัง) */
const AREA_TONE: Record<string, { ring: string; open: string; chip: string; glow: string }> = {
  tree: { ring: 'border-lime-300/15', open: 'border-lime-300/50', chip: 'bg-lime-400/20 text-lime-100 ring-lime-300/40', glow: 'from-lime-500/[0.13]' },
  water: { ring: 'border-sky-300/15', open: 'border-sky-300/50', chip: 'bg-sky-400/20 text-sky-100 ring-sky-300/40', glow: 'from-sky-500/[0.13]' },
  fire: { ring: 'border-orange-300/15', open: 'border-orange-300/50', chip: 'bg-orange-400/20 text-orange-100 ring-orange-300/40', glow: 'from-orange-500/[0.13]' },
}

function AreaCard({ a, data, lang, T, open, onToggle, onEnemy, onList }: {
  a: AdvArea; data: AdventStageIndex; lang: L; T: Tfn
  open: string | null; onToggle: (code: string) => void; onEnemy: (e: TEnemy) => void; onList: (l: RangerList) => void
}) {
  const sel = a.stages.find(s => s.code === open) ?? null
  const unitItem = a.unit ? data.items[`UNIT:${a.unit}`] : null
  const gimmick = a.gimmick ? data.abilities[a.gimmick] : null
  const counter = a.counter ? data.abilities[a.counter] : null
  const tone = AREA_TONE[a.element] ?? AREA_TONE.fire
  const el = ELEMENT_ICON[a.element]
  const hp = a.stages.map(s => s.boss?.hp ?? 0).filter(Boolean)

  return (
    <article id={`area-${a.code}`} className={`relative overflow-hidden rounded-2xl border bg-[#181026]/95 transition-colors ${open ? `${tone.open} shadow-[0_10px_30px_rgba(0,0,0,0.35)]` : tone.ring}`}>
      <span aria-hidden className={`pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r ${tone.glow} to-transparent`} />
      <div className="relative grid grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[132px_minmax(0,1fr)] lg:grid-cols-[132px_minmax(0,1fr)_minmax(0,410px)] gap-x-3 lg:gap-x-4 gap-y-3 p-3 sm:p-4">
        {/* วิหาร + เรนเจอร์จุติ + เอฟเฟกต์ธาตุ (แบบหน้าหลักสเตจจุติของเกม — TempleArt.tsx) */}
        <TempleArt element={a.element} unit={a.unit ?? a.boss} alt={tx(unitItem?.name, lang)} name={unitItem?.name.en} stars={unitItem?.stars} className="w-full self-end sm:self-start" />

        {/* มือถือ: กล่องนี้ "contents" → หัวการ์ดเต็มแถวบนสุด · วิหารซ้าย + กล่องข้อมูลขวา · ปุ่มระดับเต็มแถวล่าง
            จอใหญ่: หัวการ์ด + กล่องข้อมูลซ้อนกันข้างวิหาร */}
        <div className="contents sm:flex min-w-0 flex-col gap-2.5">
          {/* ── หัวการ์ด: พื้นที่ · ธาตุ · ชื่อ ── */}
          <div className="min-w-0 col-span-2 order-first sm:order-none">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-md px-1.5 text-[10px] font-bold leading-5 ring-1 ${tone.chip}`}>{T('พื้นที่', 'AREA')} {a.no}</span>
              {el && (
                <span className="inline-flex items-center gap-1 rounded-md bg-black/30 pl-1 pr-1.5 text-[10px] font-bold uppercase leading-5 text-gray-200 ring-1 ring-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/tierlist/el-${el}.png`} alt="" className="w-3.5 h-3.5" />{el}
                </span>
              )}
              {a.collab && <span className="rounded-md bg-fuchsia-500/20 px-1.5 text-[10px] font-bold uppercase leading-5 text-fuchsia-100 ring-1 ring-fuchsia-400/35">{T('คอลแลบ', 'Collab')}</span>}
            </div>
            <h2 className="mt-1 font-[family-name:var(--font-line)] text-[17px] sm:text-[21px] leading-tight text-white">{tx(a.name, lang)}</h2>
            <p className="mt-0.5 text-[11px] sm:text-[12px] tabular-nums text-gray-400">
              {T(`${a.stages.length} ระดับ`, `${a.stages.length} levels`)}
              {hp.length > 0 && <> · <span className="text-rose-300/90">HP</span> {short(Math.min(...hp))}–{short(Math.max(...hp))}</>}
            </p>
          </div>

          {/* ── กล่องข้อมูล: เรนเจอร์จุติ · ผลลัพธ์ขัดขวาง → ความสามารถที่ต้านได้ ── */}
          <div className="min-w-0 self-end sm:self-auto grid grid-cols-1 xl:grid-cols-2 gap-1.5 sm:gap-2">
            <InfoTiles a={a} data={data} lang={lang} T={T} onList={onList} unitItem={unitItem} gimmick={gimmick} counter={counter} />
          </div>
        </div>

        {/* ── เลือกระดับ 5 ปุ่ม (ภาพปุ่ม + ตัวหนังสือ ml_advent_popup_level ของเกม) + HP บอสของแต่ละระดับ ── */}
        <div className="col-span-2 sm:col-span-1 sm:col-start-2 lg:col-start-3 lg:row-start-1 lg:self-center">
          <div className="rounded-xl bg-black/30 p-2 sm:p-2.5 ring-1 ring-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              <span className="material-icons-round text-[14px] text-amber-300/80">touch_app</span>{T('เลือกระดับ', 'Choose difficulty')}
            </p>
            <ul className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {a.stages.map(s => (
                <li key={s.code} id={`st-${s.code}`} className="flex flex-col items-center gap-1">
                  <LevelChoice diff={s.diff} name={tx(data.ui[`advent_${s.diff}_nm`], lang)} lang={lang}
                    on={open === s.code} dim={!!open && open !== s.code} onClick={() => onToggle(s.code)} />
                  {s.boss && (
                    <span className={`w-full rounded-md py-0.5 text-center text-[10px] sm:text-[11px] font-semibold tabular-nums leading-tight ring-1 ${open === s.code ? 'bg-amber-400/20 text-amber-50 ring-amber-300/40' : 'bg-black/30 text-gray-300 ring-white/[0.06]'}`}>
                      <span className="text-rose-300/90">HP</span> {short(s.boss.hp)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {sel && <StageDetail s={sel} a={a} data={data} lang={lang} T={T} onEnemy={onEnemy} onList={onList} />}
    </article>
  )
}

/** กล่องเรนเจอร์จุติ (รูป + ดาว + ชื่อ + ปุ่มใช้อัพไฮเปอร์) และกล่องผลลัพธ์ขัดขวาง → ความสามารถที่ต้านได้ */
function InfoTiles({ a, data, lang, T, onList, unitItem, gimmick, counter }: {
  a: AdvArea; data: AdventStageIndex; lang: L; T: Tfn; onList: (l: RangerList) => void
  unitItem: AdventStageIndex['items'][string] | null; gimmick: AdvAbility | null; counter: AdvAbility | null
}) {
  return (
    <>
      {a.unit && (
        <div className="flex items-center gap-2 sm:gap-2.5 rounded-xl border border-amber-300/20 bg-gradient-to-r from-amber-400/[0.12] to-transparent p-2">
          <span className="relative shrink-0 hidden sm:flex items-center justify-center w-12 h-12 rounded-lg bg-black/30 ring-1 ring-amber-300/30">
            <span className="pointer-events-none absolute inset-1 rounded-full bg-amber-300/15 blur-md" />
            <GameIcon icon={thumbOf(a.unit)} alt={tx(unitItem?.name, lang)} className="relative w-11 h-11" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/75">{T('เรนเจอร์จุติ', 'Advent Ranger')}</p>
            <p className="truncate font-[family-name:var(--font-line)] text-[14px] leading-tight text-amber-50">{tx(unitItem?.name, lang)}</p>
            {a.hyperCount > 0 && (
              <button data-sound={SFX.open} onClick={() => onList({ kind: 'hyper', unit: a.unit! })}
                className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-pink-500/15 pl-1 pr-2 h-6 text-[11px] text-pink-100 ring-1 ring-pink-300/30 hover:bg-pink-500/25">
                <span className="material-icons-round text-[14px]">upgrade</span>
                <span className="truncate"><span className="sm:hidden">{T(`อัพไฮเปอร์ ${a.hyperCount}`, `Hyper evo ${a.hyperCount}`)}</span><span className="hidden sm:inline">{T(`ใช้อัพไฮเปอร์ ${a.hyperCount} ตัว`, `Hyper evo for ${a.hyperCount}`)}</span></span>
                <span className="material-icons-round text-[14px] text-pink-200/70">chevron_right</span>
              </button>
            )}
          </div>
        </div>
      )}
      {gimmick && (
        <div className="flex items-center gap-2 sm:gap-2.5 rounded-xl border border-violet-300/20 bg-gradient-to-r from-violet-500/[0.13] to-transparent p-2">
          <span className="shrink-0 w-11 sm:w-14 aspect-[208/178] rounded-lg bg-black/30 p-0.5 ring-1 ring-violet-300/30">
            {gimmick.img
              ? <GameIcon icon={{ atlas: 'adventui', frame: gimmick.img }} alt={tx(gimmick.name, lang)} className="w-full h-full" />
              : <span className="material-icons-round flex h-full items-center justify-center text-violet-300">bolt</span>}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-200/75">{tx(data.ui.GIMMICK_EFFECT, lang) || T('ผลลัพธ์ขัดขวาง', 'Gimmick')}</p>
            <p className="truncate font-[family-name:var(--font-line)] text-[14px] leading-tight text-violet-50">{tx(gimmick.name, lang)}</p>
            {counter && (
              <button data-sound={SFX.open} onClick={() => onList({ kind: 'counter', code: counter.code })} title={tx(counter.desc, lang)}
                className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-500/15 pl-0.5 pr-2 h-6 text-[11px] text-emerald-100 ring-1 ring-emerald-300/30 hover:bg-emerald-500/25">
                {counter.icon ? <GameIcon icon={{ url: counter.icon }} size={20} /> : <span className="material-icons-round text-[14px]">shield</span>}
                <span className="truncate"><span className="hidden sm:inline">{T('ต้านด้วย', 'Counter:')} </span>{tx(counter.name, lang)}</span>
                <span className="material-icons-round text-[14px] text-emerald-300/80">groups</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}

// ── รายละเอียดด่าน ──

function StageDetail({ s, a, data, lang, T, onEnemy, onList }: {
  s: AdvStage; a: AdvArea; data: AdventStageIndex; lang: L; T: Tfn; onEnemy: (e: TEnemy) => void; onList: (l: RangerList) => void
}) {
  const [detail, setDetail] = useState<MainStageDetail | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setDetail(null); setErr(false)
    apiFetch(`/api/advent-stage/${s.code}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MainStageDetail) => { if (live) setDetail(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [s.code])
  const el = ELEMENT_ICON[s.element]
  const diffName = tx(data.ui[`advent_${s.diff}_nm`], lang)

  return (
    <div className="border-t border-white/10 bg-black/25">
      {/* ── หัวด่าน: ฉากต่อสู้ของเกม + บอส ── */}
      <div className="relative overflow-hidden min-h-[160px] sm:min-h-[200px] flex flex-col justify-end bg-[#120a20]">
        <StageScene bg={s.bg} field={SCENE_FIELD} seed={s.bg} />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute left-2 top-2 sm:left-4 sm:top-3 z-10 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300/50 bg-black/60 px-2.5 py-0.5 min-h-[30px] text-[12.5px]">
            <span className="text-amber-100/80">{T('ระดับ', 'Difficulty')}</span>
            <LevelLabel diff={s.diff} name={diffName} lang={lang} />
          </span>
          {el && (
            <Chip label={T('ธาตุของด่าน', 'Stage element')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/tierlist/el-${el}.png`} alt={s.element} className="ml-1 w-4 h-4" />
              <span className="capitalize">{s.element}</span>
            </Chip>
          )}
        </div>
        <div className="relative flex flex-1 items-end gap-3 px-3 pt-11 pb-3 sm:px-4 sm:pt-12 sm:pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{s.code} · {diffName}</p>
            <p className="font-[family-name:var(--font-line)] text-[20px] sm:text-[26px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{tx(a.name, lang)}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {s.boss && <Chip label={T('HP บอส', 'Boss HP')}><span className="pl-1.5 text-[11px] font-bold text-rose-300">HP</span>{short(s.boss.hp)}</Chip>}
              {s.distance != null && (
                <Chip label={T('ระยะสนาม', 'Field length')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ระยะ', 'Distance')}</span>{fmt(s.distance)}<span className="text-[11px] text-gray-300">pt</span></Chip>
              )}
            </div>
          </div>
          {s.boss && (
            <SamLoop key={s.boss.unit} base={`${s.boss.unit}/${s.boss.unit}-body`} clip="idle"
              className="shrink-0 -mb-1 w-[110px] h-[100px] sm:w-[160px] sm:h-[140px] -scale-x-100 drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]" />
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4 space-y-4">
        <ul className="flex flex-wrap items-center gap-1.5" aria-label={T('เงื่อนไขเข้าด่าน', 'Entry requirements')}>
          <li><Chip icon={IC.heart} label={T('ใช้หัวใจ', 'Hearts')}>×{s.needHeart}</Chip></li>
          <li><Chip label={T('เลเวลผู้เล่นขั้นต่ำ', 'Min player level')}><span className="pl-1.5 text-[11px] text-gray-300">Lv.</span>{s.minLevel}+</Chip></li>
          <li><Chip label={T('เข้าได้ต่อวัน', 'Entries per day')}><span className="pl-1.5 text-[11px] text-gray-300">{T('เข้าได้', 'Entries')}</span>{s.entries >= 999 ? T('ไม่จำกัด', 'Unlimited') : `${s.entries}${T(' ครั้ง/วัน', '/day')}`}</Chip></li>
          <li className="text-[11.5px] text-gray-400">{tx(data.ui.ADVENT_LOSE_MESSAGE2, lang)}</li>
        </ul>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <GimmickPanel s={s} data={data} lang={lang} T={T} onList={onList} />
          {s.boss && <BossPanel b={s.boss} lang={lang} T={T} />}
        </div>

        {/* รางวัล */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {s.first.length > 0 && (
            <section className="relative overflow-hidden rounded-xl border border-amber-300/25 bg-gradient-to-br from-amber-400/[0.14] via-amber-400/[0.04] to-transparent p-3">
              <H icon={IC.trophy}>{T('รางวัลเคลียร์ครั้งแรก', 'First clear reward')}</H>
              <RewardList list={s.first} data={data} lang={lang} />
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
              <DropCards list={s.drops} items={data.items} lang={lang} />
              <p className="mt-2 text-[11.5px] text-gray-400">{T('ยิ่งระดับสูง โอกาสได้เรนเจอร์จุติยิ่งมาก', 'Higher difficulty = better Advent Ranger odds.')}</p>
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

/** ผลลัพธ์ขัดขวาง (ภาพของเกม) + ความสามารถที่แนะนำ + ปุ่มดูเรนเจอร์ที่ต้านได้ — แบบหน้าต่างเข้าด่านจุติของเกม */
function GimmickPanel({ s, data, lang, T, onList }: { s: AdvStage; data: AdventStageIndex; lang: L; T: Tfn; onList: (l: RangerList) => void }) {
  const g = s.gimmicks[0]
  const gi = g ? data.abilities[g.code] : null
  return (
    <section className="rounded-xl border border-violet-300/20 bg-gradient-to-br from-violet-500/[0.12] to-transparent p-3">
      <H>{tx(data.ui.GIMMICK_EFFECT, lang)}</H>
      <div className="flex items-start gap-3">
        {gi?.img && (
          <span className="shrink-0 w-[92px] sm:w-[104px] aspect-[208/178] rounded-lg bg-black/30 ring-1 ring-violet-300/25 p-1">
            <GameIcon icon={{ atlas: 'adventui', frame: gi.img }} alt={tx(gi.name, lang)} className="w-full h-full" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-[family-name:var(--font-line)] text-[17px] leading-tight text-violet-100">{tx(gi?.name, lang) || '-'}</p>
          {g && (
            <p className="mt-1 text-[12px] text-gray-300">
              {g.minSec === g.maxSec
                ? T(`เริ่มวินาทีที่ ${g.initDelay} แล้วซ้ำทุก ${g.minSec} วินาที`, `From ${g.initDelay}s, repeats every ${g.minSec}s`)
                : T(`เริ่มวินาทีที่ ${g.initDelay} แล้วซ้ำทุก ${g.minSec}-${g.maxSec} วินาที`, `From ${g.initDelay}s, repeats every ${g.minSec}-${g.maxSec}s`)}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <p className="text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">{tx(data.ui.ADVENT_R_ABILITY, lang)}</p>
        {s.recommend.map(code => {
          const ab = data.abilities[code]
          if (!ab) return null
          return (
            <div key={code} className="flex items-start gap-2.5 rounded-lg bg-black/25 p-2 ring-1 ring-white/10">
              {ab.icon && <GameIcon icon={{ url: ab.icon }} size={40} className="shrink-0" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[13.5px] text-emerald-200">{tx(ab.name, lang)}</p>
                <p className="text-[12px] leading-snug text-gray-300">{tx(ab.desc, lang)}</p>
              </div>
            </div>
          )
        })}
        {s.recommend[0] && (
          <button data-sound={SFX.open} onClick={() => onList({ kind: 'counter', code: s.recommend[0] })}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 h-9 text-[13px] font-semibold text-emerald-100 ring-1 ring-emerald-300/35 hover:bg-emerald-500/30">
            <span className="material-icons-round text-[18px]">groups</span>
            {tx(data.ui.RETAIN_ABILITY_RANGERS, lang)}
          </button>
        )}
      </div>
    </section>
  )
}

/** ค่าพลังของบอส (advent_stage_boss_detail) */
function BossPanel({ b, lang, T }: { b: AdvBoss; lang: L; T: Tfn }) {
  const pct = (v: number) => `${Math.round(v * 1000) / 10}%`
  const rows: [string, string][] = [
    ['HP', fmt(b.hp)],
    [T('พลังโจมตี', 'ATK'), fmt(b.attack)],
    [T('พลังโจมตีทักษะ', 'Skill ATK'), fmt(b.specialAttack)],
    [T('พลังป้องกัน', 'DEF'), fmt(b.defence)],
    [T('ป้องกันทักษะ', 'Skill DEF'), fmt(b.specialDefence)],
    [T('โอกาสคริติคอล', 'Crit rate'), pct(b.critRate)],
    [T('ความแรงคริติคอล', 'Crit damage'), `×${b.critRatio}`],
    [T('หลบการโจมตี', 'Evasion'), pct(b.avoid)],
    [T('หลบทักษะ', 'Skill evasion'), pct(b.skillAvoid)],
    [T('ต้านทานทักษะ', 'Skill resist'), pct(b.skillResist)],
    [T('ระยะโจมตี', 'Range'), fmt(b.range)],
    [T('ความเร็วเดิน', 'Move speed'), fmt(b.speed)],
  ]
  return (
    <section className="rounded-xl border border-rose-300/20 bg-gradient-to-br from-rose-500/[0.10] to-transparent p-3">
      <H icon={thumbOf(b.unit)}>{T('บอส', 'Boss')} · {tx(b.name, lang)}</H>
      <div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] sm:text-[12.5px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-0.5">
              <dt className="text-gray-400 truncate">{k}</dt>
              <dd className="font-semibold text-white tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
