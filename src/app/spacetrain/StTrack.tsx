'use client'

// ====================================================
// แผนผังรางของสเตจ (2 เลน) — วางของทุกชิ้นตามระยะจริงของเกม (space_train_line_data.absoluteDistance)
//   กล่องดาว · กรวย · ศัตรู (+HP) · ไอเทม · แผ่นบัฟธาตุ · จุดสุ่ม ("?" สีตามชนิดของกลุ่ม)
//   เลื่อนซ้าย-ขวาได้ · แตะชิ้นไหนก็ดูรายละเอียด (จุดสุ่ม = ของที่ออกได้ + โอกาส)
// ====================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SpaceTrainIndex, StObj } from '@/lib/spaceTrain'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, type Tfn } from '../main-stage/StageParts'
import { CONE, CONE_PCT, coneIcon, EL_TONE, ElIcon, elName, enemyThumb, hitDamage, hitRatio, IC, itemIcon, objName, ObjIcon, POOL_TONE, poolKind, RANGER_ELS } from './StParts'
import { SFX } from '@/contexts/SoundContext'

/** px ต่อหน่วยระยะของเกม — สเกลเดียวกันทั้งแนวนอนและแนวตั้ง ให้สัดส่วนเหมือนในเกม
 *  (ในเกม: เลนสูง ~100 · แผ่นบัฟยาว 414 · ป้าย START/FINISH 274×100 · กรวย 76×122 · กล่องดาว 42×40) */
const S = 0.5
const LANE_H = 64
const RULER = 24        // แถบตัวเลขระยะด้านบน
const PAD_L = 170       // ที่ว่างหน้าระยะ 0 (ป้าย START)
const PAD_R = 200       // ที่ว่างหลังชิ้นสุดท้าย (ป้าย FINISH)
const TICK = 1000

const hpShort = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}K` : String(n))

interface Pick { lane: number; obj: StObj }

/** ลำดับชั้น (ล่าง → บน): แผ่นบัฟ · ป้าย START/FINISH · กล่องดาว/ไอเทม · กรวย · ศัตรู/จุดสุ่ม · ป้ายพลังโจมตี · ชิ้นที่เลือก */
const Z = { pad: 1, sign: 2, low: 3, cone: 4, unit: 5, tag: 6, picked: 7 } as const

/** สีจุดบนมินิแมป */
function dotTone(kind: StObj[1], el: string | undefined, pk: keyof typeof POOL_TONE | undefined): string {
  if (kind === 'n') return 'bg-yellow-300'
  if (kind === 'r') return 'bg-pink-400'
  if (kind === 'o') return 'bg-orange-500'
  if (kind === 'i') return 'bg-sky-300'
  if (kind === 'u' || kind === 'b') return (EL_TONE[el ?? 'none'] ?? EL_TONE.none).bar
  return POOL_TONE[pk ?? 'mixed'].split(' ')[0]
}

export default function StTrack({ lines, data, T }: { lines: [StObj[], StObj[]]; data: SpaceTrainIndex; T: Tfn }) {
  const [pick, setPick] = useState<Pick | null>(null)
  const unitEl = useMemo(() => new Map(data.enemies.map(e => [e.code, e.element])), [data])
  const length = useMemo(() => Math.max(1, ...lines.flat().map(o => o[0])), [lines])
  const width = Math.round(length * S) + PAD_L + PAD_R
  const ticks = useMemo(() => Array.from({ length: Math.floor(length / (TICK / 2)) + 1 }, (_, i) => i * (TICK / 2)), [length])
  const xOf = (d: number) => PAD_L + d * S
  const H = RULER + LANE_H * 2

  // ชิ้นบนราง → ข้อมูลที่ใช้วาด (คำนวณครั้งเดียวต่อราง)
  const items = useMemo(() => lines.flatMap((list, lane) => list.map((o, i) => {
    const [, kind, code] = o
    const el = kind === 'u' ? unitEl.get(code) ?? 'none' : kind === 'b' ? code.replace('buff_', '') : undefined
    const pool = kind === 'x' ? data.pools[code] : undefined
    const isEnemy = kind === 'u' || (kind === 'x' && !!pool?.some(p => p.kind === 'u'))
    return { key: `${lane}-${i}`, lane, o, el, pool, isEnemy }
  })), [lines, unitEl, data])

  // ── เลื่อน: มินิแมป ↔ ราง · เมาส์ลากรางได้ (ทัชใช้การเลื่อนปกติของเบราว์เซอร์) ──
  const boxRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ left: 0, w: 1 })
  const sync = useCallback(() => {
    const el = boxRef.current
    if (el) setView({ left: el.scrollLeft / width, w: Math.min(1, el.clientWidth / width) })
  }, [width])
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [sync])
  const jump = (clientX: number, bar: HTMLElement) => {
    const el = boxRef.current
    if (!el) return
    const r = bar.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    el.scrollLeft = f * width - el.clientWidth / 2
  }
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null)
  const [grabbing, setGrabbing] = useState(false)
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !boxRef.current) return
    drag.current = { x: e.clientX, left: boxRef.current.scrollLeft, moved: false, id: e.pointerId }
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current, el = boxRef.current
    if (!g || !el || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    if (!g.moved && Math.abs(dx) > 5) {
      g.moved = true; setGrabbing(true)
      try { el.setPointerCapture(e.pointerId) } catch { /* pointer หายไปแล้ว */ }
    }
    if (g.moved) el.scrollLeft = g.left - dx
  }
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    if (g.moved) {
      // ลากแล้วปล่อย = ไม่นับเป็นการแตะชิ้นที่อยู่ใต้เมาส์
      const stop = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault() }
      window.addEventListener('click', stop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0)
    }
    drag.current = null
    setGrabbing(false)
  }
  const mmX = (d: number) => `${(xOf(d) / width) * 100}%`
  const toggle = (lane: number, o: StObj) => setPick(p => (p?.obj === o ? null : { lane, obj: o }))

  return (
    <div>
      {/* ── มินิแมป: ทั้งรางในแถบเดียว · แตะ/ลากเพื่อไปยังช่วงนั้น ── */}
      <div className="mb-1.5 flex">
        <div role="slider" aria-label={T('ภาพรวมทั้งราง', 'Whole track overview')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(view.left * 100)} tabIndex={0}
          className="relative h-9 min-w-0 flex-1 cursor-pointer touch-none select-none overflow-hidden rounded-lg bg-[#0d1426] ring-1 ring-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
          onPointerDown={e => { jump(e.clientX, e.currentTarget); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer หายไปแล้ว */ } }}
          onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) jump(e.clientX, e.currentTarget) }}
          onKeyDown={e => {
            const el = boxRef.current
            if (!el) return
            if (e.key === 'ArrowRight') { el.scrollBy({ left: el.clientWidth * 0.8, behavior: 'smooth' }); e.preventDefault() }
            if (e.key === 'ArrowLeft') { el.scrollBy({ left: -el.clientWidth * 0.8, behavior: 'smooth' }); e.preventDefault() }
            if (e.key === 'Home') { el.scrollTo({ left: 0, behavior: 'smooth' }); e.preventDefault() }
            if (e.key === 'End') { el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }); e.preventDefault() }
          }}>
          <span className="absolute inset-x-0 top-1/2 h-px bg-cyan-400/40" />
          {items.map(({ key, lane, o, el, pool }) => {
            const big = o[1] === 'u' || o[1] === 'x' || o[1] === 'r'
            return <span key={key} className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${dotTone(o[1], el, o[1] === 'x' ? poolKind(pool) : undefined)} ${big ? 'h-[7px] w-[7px]' : 'h-[5px] w-[5px]'}`}
              style={{ left: mmX(o[0]), top: lane ? '75%' : '25%' }} />
          })}
          {pick && <span className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_6px_white]" style={{ left: mmX(pick.obj[0]) }} />}
          <span className="pointer-events-none absolute inset-y-0.5 rounded-md bg-white/10 ring-2 ring-cyan-300/80" style={{ left: `${view.left * 100}%`, width: `max(10px, ${view.w * 100}%)` }} />
        </div>
      </div>

      {/* ── ราง: คอลัมน์ชื่อเลน (ไม่เลื่อน) + รางที่เลื่อนได้ ── */}
      <div className="flex gap-1.5">
        <div className="flex w-8 shrink-0 flex-col sm:w-12" aria-hidden>
          <span style={{ height: RULER }} />
          {[0, 1].map(l => (
            <span key={l} className={`flex flex-col items-center justify-center bg-[#151d36] ring-1 ring-white/10 ${l ? 'rounded-b-lg border-t-2 border-cyan-400/80' : 'rounded-t-lg'}`} style={{ height: LANE_H }}>
              <span className="hidden text-[9.5px] uppercase tracking-wider text-gray-400 sm:block">{T('เลน', 'Lane')}</span>
              <b className="font-[family-name:var(--font-line)] text-[17px] font-normal leading-none text-white">{l + 1}</b>
            </span>
          ))}
        </div>

        <div ref={boxRef} onScroll={sync} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          className={`relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl bg-[#0d1426] ring-1 ring-white/10 [scrollbar-width:thin] ${grabbing ? 'cursor-grabbing select-none' : 'sm:cursor-grab'}`}>
          <div className="relative" style={{ width, height: H }}>
            {/* พื้นราง (สีพื้นห้องโดยสารของเกม) + เส้นแบ่งเลนสีฟ้า */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-[#e6e8ec] via-[#dadde2] to-[#cdd1d8]" style={{ top: RULER }} />
            <div className="absolute inset-x-0 h-[3px] bg-cyan-400/90 shadow-[0_0_8px_rgba(34,211,238,0.8)]" style={{ top: RULER + LANE_H - 1.5 }} />
            {/* ตัวเลขระยะ (ทุก 1K · ขีดย่อยทุก 500) */}
            {ticks.map(t => (
              <span key={t} className="pointer-events-none absolute top-0" style={{ left: xOf(t) }}>
                {t % TICK === 0 && <span className="absolute top-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold tabular-nums text-cyan-200/80">{t ? `${t / 1000}K` : '0'}</span>}
                <span className={`absolute -translate-x-1/2 w-px ${t % TICK === 0 ? 'top-[17px] h-[7px] bg-cyan-200/50' : 'top-[20px] h-[4px] bg-cyan-200/25'}`} />
              </span>
            ))}
            {/* START / FINISH — ป้ายของเกม ทั้ง 2 เลน */}
            {[0, 1].map(l => (
              <span key={`s${l}`} className="pointer-events-none absolute" style={{ left: xOf(0) - 152, top: RULER + LANE_H * l + 7, zIndex: Z.sign }}>
                <GameIcon icon={IC.start} alt={l ? '' : 'START'} className="w-[137px] h-[50px]" />
              </span>
            ))}
            {[0, 1].map(l => (
              <span key={`f${l}`} className="pointer-events-none absolute" style={{ left: xOf(length) + 36, top: RULER + LANE_H * l + 7, zIndex: Z.sign }}>
                <GameIcon icon={IC.finish} alt={l ? '' : 'FINISH'} className="w-[137px] h-[50px]" />
              </span>
            ))}

            {/* ชิ้นบนราง */}
            {items.map(({ key, lane, o, el, pool, isEnemy }) => {
              const [d, kind, code, hp] = o
              const on = pick?.obj === o
              const top = RULER + LANE_H * lane
              const label = `${objName(kind, code, T, kind === 'b' ? undefined : el, pool)} · ${fmt(d)}${isEnemy ? ` · ${T('พลังโจมตี', 'ATK')} ${fmt(hp)}` : ''}`
              if (kind === 'b') {
                return (
                  <button key={key} type="button" onClick={() => toggle(lane, o)} aria-label={label} aria-pressed={on}
                    className={`absolute -translate-x-1/2 flex items-center justify-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-500 ${on ? 'opacity-100 outline outline-2 outline-cyan-500' : 'opacity-85 hover:opacity-100'}`}
                    style={{ left: xOf(d), top: top + 6, width: 414 * S, height: LANE_H - 12, zIndex: on ? Z.picked : Z.pad }}>
                    <GameIcon icon={IC.floor(el!)} className="w-full h-full" />
                    <ElIcon el={el!} className="absolute w-5 h-5 drop-shadow" />
                  </button>
                )
              }
              const size = kind === 'o' ? (CONE[code] ?? CONE.obstacle_2).h : kind === 'u' ? 40 : kind === 'i' ? 34 : kind === 'r' ? 30 : kind === 'x' ? 30 : 24
              let node: React.ReactNode
              if (kind === 'n' || kind === 'r') node = <GameIcon icon={kind === 'r' ? IC.starRare : IC.starNormal} size={size} className={kind === 'r' ? 'drop-shadow-[0_0_6px_rgba(244,114,182,0.9)]' : 'drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]'} />
              else if (kind === 'o') node = <GameIcon icon={coneIcon(code)} size={size} className="drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]" />
              else if (kind === 'u') node = <span className={`block overflow-hidden rounded-full bg-black/60 ring-2 shadow-[0_2px_4px_rgba(0,0,0,0.35)] ${(EL_TONE[el!] ?? EL_TONE.none).ring}`} style={{ width: size, height: size }}><GameIcon icon={enemyThumb(code)} className="w-full h-full" fit="cover" /></span>
              else if (kind === 'i') node = <GameIcon icon={itemIcon(code)} size={size} className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]" />
              else node = <span className={`flex items-center justify-center rounded-full text-[15px] font-bold text-white ring-2 shadow-[0_2px_4px_rgba(0,0,0,0.35)] ${POOL_TONE[poolKind(pool)]}`} style={{ width: size, height: size }}>?</span>
              const z = on ? Z.picked : kind === 'u' || kind === 'x' ? Z.unit : kind === 'o' ? Z.cone : Z.low
              return (
                <button key={key} type="button" onClick={() => toggle(lane, o)} aria-label={label} aria-pressed={on}
                  className="group absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-500"
                  style={{ left: xOf(d), top: top + LANE_H / 2, zIndex: z }}>
                  <span className={`relative transition-[transform,filter] duration-150 ${on ? 'scale-[1.15] [filter:drop-shadow(0_0_1px_#0891b2)_drop-shadow(0_0_1px_#0891b2)_drop-shadow(0_0_6px_rgba(34,211,238,0.9))]' : 'group-hover:scale-[1.12]'}`}>{node}</span>
                </button>
              )
            })}
            {/* ป้ายพลังโจมตีของศัตรู — ชั้นแยกเหนือทุกชิ้น · มุมขวาบนของตัว อยู่ในเลนเสมอ (ไม่ทับเส้นแบ่งเลน) */}
            {items.map(({ key, lane, o, isEnemy }) => isEnemy && (
              <span key={`t${key}`} className={`pointer-events-none absolute rounded-full px-1.5 text-[10px] font-bold leading-[15px] tabular-nums text-white shadow ring-1 ${pick?.obj === o ? 'bg-cyan-600 ring-white' : 'bg-rose-600 ring-white/80'}`}
                style={{ left: xOf(o[0]) + 8, top: RULER + LANE_H * lane + 4, zIndex: pick?.obj === o ? Z.picked + 1 : Z.tag }}>
                {hpShort(o[3])}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-1.5 flex items-center gap-1 text-[11.5px] text-gray-400">
        <span className="material-icons-round text-[15px]">swipe</span><span className="sm:hidden">{T('ปัดรางหรือแตะแถบด้านบนเพื่อเลื่อน · แตะชิ้นไหนก็ได้เพื่อดูรายละเอียด', 'Swipe the track or tap the bar above · tap anything for details')}</span><span className="hidden sm:inline">{T('สัดส่วนตามระยะจริงในเกม · ปัด/ลากราง หรือแตะแถบภาพรวมเพื่อไปยังช่วงที่ต้องการ · แตะชิ้นไหนก็ได้เพื่อดูรายละเอียด', 'Drawn to the game\'s real distances · swipe/drag the track or tap the overview bar to jump · tap anything for details')}</span>
      </p>
      {pick && <PickInfo pick={pick} data={data} unitEl={unitEl} T={T} onClose={() => setPick(null)} />}
    </div>
  )
}

function PickInfo({ pick, data, unitEl, T, onClose }: { pick: Pick; data: SpaceTrainIndex; unitEl: Map<string, string>; T: Tfn; onClose: () => void }) {
  const [d, kind, code, hp] = pick.obj
  const el = kind === 'u' ? unitEl.get(code) ?? 'none' : undefined
  const pool = kind === 'x' ? data.pools[code] ?? [] : []
  const total = pool.reduce((s, p) => s + p.weight, 0) || 1
  const isEnemy = kind === 'u' || pool.some(p => p.kind === 'u')
  // มือถือ: กล่องรายละเอียดอาจอยู่ใต้จอ → เลื่อนให้เห็นทุกครั้งที่เลือกชิ้นใหม่
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.bottom > innerHeight || r.top < 0) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [pick])
  return (
    <div ref={ref} className="mt-2 scroll-mb-3 rounded-xl border border-cyan-300/25 bg-cyan-950/30 p-3">
      <div className="flex items-start gap-3">
        <ObjIcon kind={kind} code={code} enemyEl={el} pool={kind === 'x' ? pool : undefined} size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-white">{objName(kind, code, T, el, kind === 'x' ? pool : undefined)}</p>
          <p className="mt-0.5 text-[12px] text-gray-300 tabular-nums">
            {T(`เลน ${pick.lane + 1} · ระยะ ${fmt(d)}`, `Lane ${pick.lane + 1} · distance ${fmt(d)}`)}
            {(hp > 0 || isEnemy) && <> · <span className="text-rose-200">{T('พลังโจมตี', 'ATK')} {fmt(hp)}</span></>}
            {kind === 'o' && CONE_PCT[code] && <> · <span className="text-orange-200">{T(`หัก ${CONE_PCT[code]}% ของพลังชีวิตสูงสุด`, `−${CONE_PCT[code]}% of max HP`)}</span></>}
            {(kind === 'n' || kind === 'r') && <> · {T(`${kind === 'r' ? 50 : 10} คะแนนดาว`, `${kind === 'r' ? 50 : 10} star points`)}</>}
          </p>
          {kind === 'o' && <p className="mt-1 text-[12px] text-gray-300">{CONE_PCT[code] === 100 ? T('ชนแล้วเรนเจอร์ล้มทันที — ต้องสลับเลนหลบ', 'Knocks the Ranger out instantly — switch lanes to dodge') : T('ไม่ขึ้นกับธาตุหรือแผ่นบัฟ — ควรสลับเลนหลบ', 'Ignores elements and buff pads — switch lanes to dodge')}</p>}
          {kind === 'b' && <p className="mt-1 text-[12px] text-gray-300">{T('เรนเจอร์ธาตุเดียวกันเหยียบแล้วเก่งขึ้นชั่วคราว', 'A Ranger of the same element powers up for a while when stepping on it')}</p>}
        </div>
        <button data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')} className="shrink-0 rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-white">
          <span className="material-icons-round text-[18px]">close</span>
        </button>
      </div>
      {isEnemy && (
        <DamageGrid atk={hp} enemyEls={kind === 'u' ? [el ?? 'none'] : [...new Set(pool.filter(p => p.kind === 'u').map(p => unitEl.get(p.code) ?? 'none'))]} rules={data.rules} T={T} />
      )}
      {kind === 'x' && pool.length > 0 && (
        <ul className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {pool.map((p, i) => {
            const pel = p.kind === 'u' ? unitEl.get(p.code) ?? 'none' : undefined
            return (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-black/25 p-1.5 ring-1 ring-white/[0.06]">
                <ObjIcon kind={p.kind} code={p.code} enemyEl={pel} size={28} />
                <span className="min-w-0 flex-1 truncate text-[12px] text-gray-200">{objName(p.kind, p.code, T, pel)}</span>
                <span className="shrink-0 text-[12px] font-semibold tabular-nums text-white">{Math.round((p.weight / total) * 1000) / 10}%</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}


/** ดาเมจที่เรนเจอร์แต่ละธาตุโดนเมื่อชนศัตรู (แถว = ธาตุศัตรู) · ตัวเลขเล็ก = ตอนได้บัฟจากแผ่นบัฟธาตุ */
const TIER_TONE = {
  lo: { box: 'bg-emerald-500/12 ring-emerald-300/30', text: 'text-emerald-200', cell: 'bg-emerald-500/15 text-emerald-100 ring-emerald-300/30' },
  mid: { box: 'bg-white/[0.04] ring-white/10', text: 'text-gray-200', cell: 'bg-white/[0.05] text-white ring-white/10' },
  hi: { box: 'bg-rose-500/12 ring-rose-300/30', text: 'text-rose-200', cell: 'bg-rose-500/15 text-rose-100 ring-rose-300/30' },
} as const
const tierOf = (ratio: number) => ratio < 1 ? 'lo' : ratio > 1 ? 'hi' : 'mid'

// ดาเมจที่เรนเจอร์แต่ละธาตุโดนเมื่อชน — ค่ามีแค่ 3 ระดับ (ต้านทาน/ปกติ/แพ้ทาง) จึงสรุปเป็นการ์ดระดับก่อน
// ศัตรูธาตุเดียว: ใส่ไอคอนธาตุเรนเจอร์ลงในการ์ดเลย · หลายธาตุ (จุดสุ่ม): ตารางตัวเลขบรรทัดเดียว สีตามระดับ
export function DamageGrid({ atk, enemyEls, rules, T }: { atk: number; enemyEls: string[]; rules: Record<string, number>; T: Tfn }) {
  const els = [...enemyEls].sort((a, b) => ELEMENTS_ORDER.indexOf(a) - ELEMENTS_ORDER.indexOf(b))
  const ratios = [...new Set(els.flatMap(e => RANGER_ELS.map(r => hitRatio(r, e, rules))))].sort((a, b) => a - b)
  const single = els.length === 1 ? els[0] : null
  const tierName = (ratio: number) => ({ lo: T('ได้เปรียบ', 'Resist'), mid: T('ปกติ', 'Normal'), hi: T('แพ้ทาง', 'Weak') })[tierOf(ratio)]
  const padMul = 1 - (rules.BUFF_REDUCE_DMG_RATIO ?? 0.8)
  const tiers = ratios.map(ratio => ({ ratio, dmg: Math.max(1, Math.trunc(atk * ratio + 1e-6)), pad: Math.max(1, Math.trunc(atk * ratio * padMul + 1e-6)) }))
  // พลังโจมตีต่ำมาก (เช่น 0) → ทุกระดับลดเท่ากัน (ขั้นต่ำ 1) รวมเป็นการ์ดเดียว
  const same = tiers.every(t => t.dmg === tiers[0].dmg && t.pad === tiers[0].pad)
  return (
    <div className="mt-2.5 space-y-2">
      {same ? (
        <div className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ring-1 ${TIER_TONE.mid.box}`}>
          <span className="text-[12px] font-semibold text-gray-200">{T('ทุกธาตุ', 'Every element')}</span>
          <span className="text-right"><b className="text-[16px] tabular-nums text-white">−{fmt(tiers[0].dmg)}</b> <span className="text-[10.5px] tabular-nums text-gray-400">{T('ติดบัฟ', 'on pad')} −{fmt(tiers[0].pad)}</span></span>
        </div>
      ) : (
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}>
        {tiers.map(({ ratio, dmg, pad }) => {
          const t = TIER_TONE[tierOf(ratio)]
          return (
            <div key={ratio} className={`flex min-w-0 flex-col items-center rounded-lg px-1 py-1.5 text-center ring-1 ${t.box}`}>
              <span className={`text-[10.5px] font-semibold ${t.text}`}>{tierName(ratio)} <span className="font-normal opacity-70">×{ratio}</span></span>
              <b className="text-[16px] leading-tight tabular-nums text-white">−{fmt(dmg)}</b>
              <span className="text-[10px] tabular-nums text-gray-400">{T('ติดบัฟ', 'on pad')} −{fmt(pad)}</span>
              {single && (
                <span className="mt-1 flex flex-wrap justify-center gap-0.5">
                  {RANGER_ELS.filter(r => hitRatio(r, single, rules) === ratio).map(r => <ElIcon key={r} el={r} className="w-4 h-4" />)}
                </span>
              )}
            </div>
          )
        })}
      </div>
      )}
      {!single && !same && (
        <table className="w-full table-fixed border-separate border-spacing-[3px] text-center text-[11px] sm:text-[12px]">
          <thead>
            <tr className="text-gray-400">
              <th className="w-6 sm:w-24"><span className="hidden text-left text-[10.5px] font-medium sm:block">{T('ศัตรู ╲ เรนเจอร์', 'Enemy ╲ Ranger')}</span></th>
              {RANGER_ELS.map(r => <th key={r} className="font-medium" title={elName(r, T)}><ElIcon el={r} className="mx-auto w-4 h-4" /></th>)}
            </tr>
          </thead>
          <tbody>
            {els.map(e => (
              <tr key={e}>
                <td className="text-left text-gray-200" title={elName(e, T)}><span className="inline-flex items-center gap-1"><ElIcon el={e} className="w-4 h-4" /><span className="hidden text-[11px] sm:inline">{elName(e, T)}</span></span></td>
                {RANGER_ELS.map(r => {
                  const ratio = hitRatio(r, e, rules)
                  return <td key={r} className={`rounded-md py-1 font-bold tabular-nums ring-1 ${TIER_TONE[tierOf(ratio)].cell}`} title={`×${ratio}`}>−{fmt(hitDamage(atk, r, e, rules))}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-[11px] leading-snug text-gray-400">{same
        ? T('พลังโจมตีในไฟล์เกมต่ำมาก — ชนแล้วทุกธาตุลดเท่ากันที่ขั้นต่ำ · "ติดบัฟ" = ตอนได้บัฟจากแผ่นบัฟธาตุ', 'ATK is too low to matter — every element takes the minimum · "on pad" = while a buff pad is active')
        : single
        ? T('ตัวเลข = พลังชีวิตที่ลดเมื่อชน · ไอคอน = ธาตุเรนเจอร์ที่โดนค่านั้น · "ติดบัฟ" = ตอนได้บัฟจากแผ่นบัฟธาตุ (ดาเมจลด 80%)', 'Numbers = HP lost on hit · icons = Ranger elements taking that much · "on pad" = while a buff pad is active (−80%)')
        : T('จุดสุ่ม: แถว = ธาตุศัตรูที่อาจออก · คอลัมน์ = ธาตุเรนเจอร์ที่ชน · "ติดบัฟ" = ตอนได้บัฟจากแผ่นบัฟธาตุ (ดาเมจลด 80%)', 'Random spot: rows = possible enemy element · columns = your Ranger element · "on pad" = while a buff pad is active (−80%)')}</p>
    </div>
  )
}
const ELEMENTS_ORDER: string[] = [...RANGER_ELS]
