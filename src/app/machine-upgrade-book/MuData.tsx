'use client'

/**
 * กราฟการเติบโต + ตารางค่าสถานะรายเลเวล (mobile first)
 *   • ตัวเลือกหมวด = กริดไอคอน (มือถือ 6 คอลัมน์) ใช้ร่วมกันทั้งสองส่วน
 *   • กราฟวาดตามความกว้างจริงของกล่อง (ไม่ยืดตัวอักษร) · แตะ/ลาก/เลื่อนแถบเพื่ออ่านค่า
 *   • ตาราง: "หมวดเดียว" (ค่า · เพิ่มขึ้น · ค่าเหรียญ · สะสม) อ่านง่ายบนมือถือ / "ทุกหมวด" ตารางกว้างแบบเดิม
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MachineUpgradeData, MuCat, MuTierKey } from '@/lib/machineUpgrade'
import { SFX, useSound } from '@/contexts/SoundContext'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, short, type L, type Tfn } from '../main-stage/StageParts'
import { Section } from '../spacetrain/StSections'
import { catIcon, catName, costBetween, fmtVal, LvChip, lvLabel, PER, split, stepCost, TIER_ABBR, TIER_ACCENT, TIER_ORDER, UI, valAt } from './MuParts'
import { tr } from '@/i18n/ui'

const anchor = 'scroll-mt-[124px]'

/** ความกว้างจริงของกล่อง (อัปเดตเมื่อขนาดเปลี่ยน) */
function useWidth<E extends HTMLElement>() {
  const ref = useRef<E>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** ตัวเลือกหมวด — กริดไอคอน ขนาดเท่ากันทุกช่อง · ชื่อหมวดที่เลือกแสดงด้านบน */
function CatPicker({ cats, sel, onSel, lang, T }: { cats: MuCat[]; sel: string; onSel: (t: string) => void; lang: L; T: Tfn }) {
  const cur = cats.find(c => c.t === sel)
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-[12px] text-gray-400">
        <span className="material-icons-round text-[16px] text-amber-300">touch_app</span>{T('เลือกหมวด', 'Pick a category')}
        {cur && <span className="ml-auto truncate font-semibold text-amber-100">{catName(cur, lang)}</span>}
      </p>
      <div role="radiogroup" aria-label={T('หมวด', 'Category')} className="grid grid-cols-6 gap-1 sm:grid-cols-9 lg:grid-cols-[repeat(17,minmax(0,1fr))]">
        {cats.map(c => {
          const on = c.t === sel
          return (
            <button key={c.t} type="button" role="radio" aria-checked={on} aria-label={catName(c, lang)} title={catName(c, lang)} onClick={() => onSel(c.t)}
              className={`grid aspect-square min-w-0 place-items-center rounded-xl ring-1 transition active:scale-95 ${on ? 'bg-amber-300/20 ring-2 ring-amber-300 shadow-[0_4px_14px_-6px_rgba(252,211,77,0.7)]' : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.08]'}`}>
              <GameIcon icon={catIcon(c)} className={`h-[80%] w-[80%] ${on ? '' : 'opacity-80'}`} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** ช่องตัวเลขสรุปขนาดคงที่ */
function Stat({ label, children, tone = 'text-white' }: { label: string; children: React.ReactNode; tone?: string }) {
  return (
    <div className="flex h-[58px] min-w-0 flex-col justify-center rounded-xl bg-black/30 px-3 ring-1 ring-white/10">
      <span className="truncate text-[11px] text-gray-400">{label}</span>
      <span className={`mt-0.5 flex min-w-0 items-center gap-1 truncate text-[15px] font-bold tabular-nums ${tone}`}>{children}</span>
    </div>
  )
}

// ── กราฟการเติบโต ──
export function Growth({ d, lang, T }: { d: MachineUpgradeData; lang: L; T: Tfn }) {
  const { play } = useSound()
  const [sel, setSel] = useState(d.cats[2]?.t ?? d.cats[0].t)
  const c = d.cats.find(x => x.t === sel) ?? d.cats[0]
  const [pick, setPick] = useState<number | null>(null)
  const lv = Math.max(c.start, Math.min(c.max, pick ?? c.max))
  const [boxRef, bw] = useWidth<HTMLDivElement>()

  const W = Math.max(280, bw || 640), H = W < 520 ? 210 : 260
  const P = { l: 8, r: 10, t: 10, b: 24 }
  const vs = c.val, x0 = c.start, x1 = c.max
  const lo = Math.min(...vs), hi = Math.max(...vs)
  const sx = (l: number) => P.l + ((l - x0) / Math.max(1, x1 - x0)) * (W - P.l - P.r)
  const sy = (v: number) => H - P.b - ((v - lo) / Math.max(1e-9, hi - lo)) * (H - P.t - P.b)
  const line = vs.map((v, i) => `${i ? 'L' : 'M'}${sx(x0 + i).toFixed(1)},${sy(v).toFixed(1)}`).join('')
  const area = `${line}L${sx(x1).toFixed(1)},${H - P.b}L${sx(x0).toFixed(1)},${H - P.b}Z`
  const ticks = [0, 1 / 3, 2 / 3, 1].map(f => lo + (hi - lo) * f)
  const tiers = TIER_ORDER.map((k, i) => ({ k, a: Math.max(x0, i * PER + 1), b: Math.min(x1, (i + 1) * PER) })).filter(t => t.b >= t.a)

  const svgRef = useRef<SVGSVGElement>(null)
  const onMove = (e: React.PointerEvent) => {
    const r = svgRef.current?.getBoundingClientRect()
    if (!r) return
    const l = Math.round(x0 + ((e.clientX - r.left - P.l) / (r.width - P.l - P.r)) * (x1 - x0))
    setPick(Math.max(x0, Math.min(x1, l)))
  }
  const v = valAt(c, lv) ?? vs[0]
  const prev = lv > c.start ? valAt(c, lv - 1) : null
  const accent = TIER_ACCENT[TIER_ORDER[split(lv)[0]]]

  return (
    <div id="chart" className={anchor}>
      <Section icon={<span className="material-icons-round text-[24px] text-amber-300">show_chart</span>} title={T('กราฟการเติบโต', 'Growth chart')}>
        <CatPicker cats={d.cats} sel={sel} onSel={t => { play(SFX.tab); setSel(t); setPick(null) }} lang={lang} T={T} />

        {/* ค่าที่เลือก — แผงคงที่เหนือกราฟ (ไม่ลอยบังเส้น) */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
          <Stat label={T('เลเวลที่เลือก', 'Selected level')}><LvChip lv={lv} className="!text-[13px] !leading-6" /><span className="text-[11px] font-normal text-gray-500">{T('รวม', 'overall')} {lv}</span></Stat>
          <Stat label={T('ค่าสถานะ', 'Value')} tone="text-amber-200">{fmtVal(c, v)}</Stat>
          <Stat label={T('เพิ่มจากเลเวลก่อน', 'From previous level')} tone="text-emerald-300">
            {prev != null && v !== prev ? `+${fmtVal(c, v - prev).replace(/^\+/, '')}` : '—'}
          </Stat>
          <Stat label={T('เหรียญจากเริ่มถึงตรงนี้', 'Coins from start')}><GameIcon icon={UI.coin} className="h-4 w-4 shrink-0" /><span className="truncate" title={fmt(costBetween(c, c.start, lv))}>{short(costBetween(c, c.start, lv))}</span></Stat>
        </div>

        <div ref={boxRef} className="mt-2 rounded-xl bg-[#0f0c1c] ring-1 ring-white/10">
          {bw > 0 && (
            <svg ref={svgRef} width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block touch-none select-none" role="img"
              aria-label={`${catName(c, lang)}: ${fmtVal(c, vs[0])} → ${fmtVal(c, vs[vs.length - 1])}`}
              onPointerMove={onMove} onPointerDown={onMove}>
              <defs>
                <linearGradient id="mu-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#fbbf24" stopOpacity="0.32" /><stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* แถบระดับ + ป้ายด้านล่าง */}
              {tiers.map(t => (
                <g key={t.k}>
                  <rect x={sx(t.a)} y={P.t} width={Math.max(0, sx(t.b) - sx(t.a))} height={H - P.t - P.b} fill={TIER_ACCENT[t.k]} opacity={0.07} />
                  <line x1={sx(t.a)} x2={sx(t.a)} y1={P.t} y2={H - P.b} stroke="rgba(255,255,255,0.08)" />
                  <text x={(sx(t.a) + sx(t.b)) / 2} y={H - 7} textAnchor="middle" fontSize="11" fontWeight={600} fill={TIER_ACCENT[t.k]}>{TIER_ABBR[t.k] || (tr('ปกติ', 'Normal'))}</text>
                </g>
              ))}
              {/* เส้นตาราง + ค่ากำกับ (ชิดซ้ายเหนือเส้น) */}
              {ticks.map((tv, i) => (
                <g key={i}>
                  <line x1={P.l} x2={W - P.r} y1={sy(tv)} y2={sy(tv)} stroke="rgba(255,255,255,0.07)" strokeDasharray={i ? '3 4' : undefined} />
                  {i > 0 && <text x={P.l + 4} y={i === 3 ? sy(tv) + 13 : sy(tv) - 4} fontSize="10.5" fill="#9ca3af">{fmtVal(c, tv)}</text>}
                </g>
              ))}
              <path d={area} fill="url(#mu-area)" />
              <path d={line} fill="none" stroke="#fbbf24" strokeWidth={2.25} strokeLinejoin="round" />
              {/* เส้นตำแหน่งที่เลือก */}
              <line x1={sx(lv)} x2={sx(lv)} y1={P.t} y2={H - P.b} stroke={accent} strokeOpacity={0.7} strokeDasharray="3 3" />
              <circle cx={sx(lv)} cy={sy(v)} r={9} fill={accent} opacity={0.22} />
              <circle cx={sx(lv)} cy={sy(v)} r={5} fill="#fbbf24" stroke="#0f0c1c" strokeWidth={2} />
            </svg>
          )}
          {!bw && <div style={{ height: 210 }} />}
          {/* แถบเลื่อนเลือกเลเวล — แตะง่ายบนมือถือ */}
          <div className="flex items-center gap-2 border-t border-white/[0.06] px-3 py-2">
            <span className="w-10 shrink-0 text-[11px] tabular-nums text-gray-500">{lvLabel(c.start)}</span>
            <input type="range" min={c.start} max={c.max} value={lv} aria-label={T('เลือกเลเวล', 'Pick level')}
              onChange={e => setPick(Number(e.target.value))} className="h-6 min-w-0 flex-1 cursor-pointer accent-amber-400" />
            <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-gray-500">{lvLabel(c.max)}</span>
          </div>
        </div>
      </Section>
    </div>
  )
}

// ── ตารางค่าสถานะรายเลเวล ──
type Step = 1 | 5 | 25
export function StatTable({ d, lang, T }: { d: MachineUpgradeData; lang: L; T: Tfn }) {
  const { play } = useSound()
  // มือถือเริ่มที่ "หมวดเดียว" (ตารางกว้าง 17 คอลัมน์อ่านยากบนจอเล็ก)
  const [view, setView] = useState<'one' | 'all'>(() => (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches ? 'all' : 'one'))
  const [sel, setSel] = useState(d.cats[2]?.t ?? d.cats[0].t)
  const [step, setStep] = useState<Step>(25)
  const [tier, setTier] = useState<MuTierKey | 'all'>('all')
  const [cost, setCost] = useState(false)
  const c = d.cats.find(x => x.t === sel) ?? d.cats[0]

  const levels = useMemo(() => {
    const out: number[] = []
    const from = view === 'one' ? c.start : 1, to = view === 'one' ? c.max : d.levels
    for (let lv = from; lv <= to; lv++) {
      const [t, w] = split(lv)
      if (tier !== 'all' && TIER_ORDER[t] !== tier) continue
      if (step === 1 || w === 1 || w === PER || w % step === 0 || lv === from || lv === to) out.push(lv)
    }
    return out
  }, [view, c.start, c.max, d.levels, step, tier])

  const seg = (on: boolean) => `h-8 min-w-0 rounded-lg px-2 text-[12px] font-semibold transition-colors ${on ? 'bg-amber-300 text-[#2a1600]' : 'text-gray-300 hover:bg-white/[0.07]'}`
  const tap = (f: () => void) => () => { play(SFX.tab); f() }

  return (
    <div id="table" className={anchor}>
      <Section icon={<span className="material-icons-round text-[24px] text-amber-300">table_rows</span>} title={T('ค่าสถานะรายเลเวล', 'Stats by level')}
        right={<span className="text-[12px] tabular-nums text-gray-400">{T(`${levels.length} แถว`, `${levels.length} rows`)}</span>}>
        {/* ตัวควบคุม — กลุ่มปุ่มแบบแบ่งช่อง เรียงเป็นแถว เต็มกว้างบนมือถือ */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[auto_auto_minmax(0,1fr)] sm:items-center">
          <div role="radiogroup" aria-label={T('มุมมอง', 'View')} className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1 ring-1 ring-white/10">
            <button type="button" role="radio" aria-checked={view === 'one'} onClick={tap(() => setView('one'))} className={seg(view === 'one')}>{T('หมวดเดียว', 'One category')}</button>
            <button type="button" role="radio" aria-checked={view === 'all'} onClick={tap(() => setView('all'))} className={seg(view === 'all')}>{T('ทุกหมวด', 'All categories')}</button>
          </div>
          <div role="radiogroup" aria-label={T('ช่วงเลเวล', 'Level interval')} className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-1 rounded-xl bg-black/30 p-1 ring-1 ring-white/10">
            <span className="px-2 text-[11.5px] text-gray-400">{T('ทุกๆ', 'Every')}</span>
            {([1, 5, 25] as const).map(s => <button key={s} type="button" role="radio" aria-checked={step === s} onClick={tap(() => setStep(s))} className={`${seg(step === s)} sm:px-3`}>{s}</button>)}
          </div>
          <div role="radiogroup" aria-label={T('ระดับ', 'Tier')} className="grid grid-cols-[auto_repeat(6,minmax(0,1fr))] gap-1 rounded-xl bg-black/30 p-1 ring-1 ring-white/10">
            <button type="button" role="radio" aria-checked={tier === 'all'} onClick={tap(() => setTier('all'))} className={seg(tier === 'all')}>{T('ทั้งหมด', 'All')}</button>
            {TIER_ORDER.map(k => (
              <button key={k} type="button" role="radio" aria-checked={tier === k} onClick={tap(() => setTier(k))} className={seg(tier === k)}
                style={tier === k ? undefined : { color: TIER_ACCENT[k] }}>{TIER_ABBR[k] || 'N'}</button>
            ))}
          </div>
        </div>

        {view === 'one' ? (
          <>
            <div className="mt-3"><CatPicker cats={d.cats} sel={sel} onSel={t => { play(SFX.tab); setSel(t) }} lang={lang} T={T} /></div>
            <div className="mt-2 max-h-[65vh] overflow-auto rounded-xl ring-1 ring-white/10">
              <table className="w-full border-separate border-spacing-0 text-[12.5px] tabular-nums">
                <thead>
                  <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:bg-[#2a1a0e] [&>th]:px-2.5 [&>th]:py-2 [&>th]:text-[11.5px] [&>th]:font-semibold [&>th]:text-amber-100">
                    <th className="text-left">{T('เลเวล', 'Level')}</th>
                    <th className="text-right">{T('ค่า', 'Value')}</th>
                    <th className="hidden text-right sm:table-cell">{T('เพิ่มขึ้น', 'Change')}</th>
                    <th className="text-right">{T('ค่าอัพ', 'Cost')}</th>
                    <th className="text-right">{T('สะสม', 'Total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {levels.length ? levels.map((lv, i) => {
                    const v = valAt(c, lv)!, p = lv > c.start ? valAt(c, lv - 1) : null
                    const sc = stepCost(c, lv), cum = costBetween(c, c.start, lv)
                    const first = split(lv)[1] === 1
                    return (
                      <tr key={lv} className={`${i % 2 ? 'bg-white/[0.02]' : ''} ${first && i ? '[&>td]:border-t [&>td]:border-white/10' : ''}`}>
                        <td className="px-2.5 py-1.5"><LvChip lv={lv} /></td>
                        <td className="px-2.5 py-1.5 text-right font-semibold text-white">{fmtVal(c, v)}</td>
                        <td className="hidden px-2.5 py-1.5 text-right text-emerald-300/90 sm:table-cell">{p != null && v !== p ? `+${fmtVal(c, v - p).replace(/^\+/, '')}` : '—'}</td>
                        <td className="px-2.5 py-1.5 text-right">{sc == null ? <span className="text-gray-600">—</span> : sc ? <span className="text-amber-100" title={fmt(sc)}>{short(sc)}</span> : <span className="text-emerald-300">{T('ฟรี', 'Free')}</span>}</td>
                        <td className="px-2.5 py-1.5 text-right text-gray-300" title={fmt(cum)}>{short(cum)}</td>
                      </tr>
                    )
                  }) : (
                    <tr><td colSpan={5} className="px-3 py-6 text-center text-[12.5px] text-gray-500">{T('หมวดนี้ไม่มีเลเวลในระดับที่เลือก', 'This category has no levels in that tier')}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-gray-400">
              {T('ค่าอัพ = ราคาอัพ "ไปถึง" เลเวลนั้น · สะสม = รวมตั้งแต่เลเวลเริ่มของหมวด · เลเวลแรกของแต่ละระดับฟรี',
                'Cost = price to upgrade *to* that level · Total = sum from the category start · The first level of each tier is free')}
            </p>
          </>
        ) : (
          <>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-[12.5px] text-gray-200 ring-1 ring-white/10">
              <input type="checkbox" checked={cost} onChange={e => { play(SFX.click); setCost(e.target.checked) }} className="h-4 w-4 accent-amber-400" />
              <GameIcon icon={UI.coin} className="h-4 w-4" />{T('แสดงค่าอัพของเลเวลนั้น', 'Show cost of that level')}
            </label>
            <div className="mt-2 max-h-[70vh] overflow-auto rounded-xl ring-1 ring-white/10">
              <table className="min-w-max border-separate border-spacing-0 text-[12px] tabular-nums">
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-20 bg-[#2a1a0e] px-2.5 py-1.5 text-left text-[11.5px] text-amber-100">{T('เลเวล', 'Level')}</th>
                    {d.cats.map(x => (
                      <th key={x.t} scope="col" className="sticky top-0 z-10 bg-[#2a1a0e] px-1.5 py-1.5 align-bottom font-normal">
                        <span className="flex w-[84px] flex-col items-center gap-0.5">
                          <GameIcon icon={catIcon(x)} className="h-8 w-8" />
                          <span className="line-clamp-2 text-center text-[10.5px] leading-tight text-amber-50">{catName(x, lang)}</span>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {levels.map((lv, i) => {
                    const first = split(lv)[1] === 1
                    return (
                      <tr key={lv} className={first && i ? '[&>td]:border-t [&>td]:border-white/10 [&>th]:border-t [&>th]:border-white/10' : ''}>
                        <th scope="row" className="sticky left-0 z-[5] bg-[#17101f] px-2.5 py-1 text-left font-normal"><LvChip lv={lv} /></th>
                        {d.cats.map(x => {
                          const v = valAt(x, lv), over = lv > x.max, sc = stepCost(x, lv)
                          return (
                            <td key={x.t} className={`px-1.5 py-1 text-center ${i % 2 ? 'bg-white/[0.02]' : ''} ${v == null ? 'text-gray-600' : over ? 'text-gray-500' : 'text-white'}`}>
                              {v == null ? '—' : over ? <span title="MAX">{fmtVal(x, v)}<sup className="ml-0.5 text-[8px] text-amber-300/70">MAX</sup></span> : fmtVal(x, v)}
                              {cost && sc != null && <span className={`block text-[10.5px] ${sc ? 'text-amber-200/80' : 'text-emerald-300/80'}`}>{sc ? short(sc) : T('ฟรี', 'Free')}</span>}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-gray-400">
              {T('— = ยังไม่ปลดล็อก · MAX = เกินเลเวลสูงสุดของหมวด (ค่าคงเดิม) · ป้ายเลเวล: 36 = ปกติ 36 · M25 = มาสเตอร์ 25',
                '— = not unlocked yet · MAX = past the category max (value stays) · Labels: 36 = Normal 36, M25 = Master 25')}
            </p>
          </>
        )}
      </Section>
    </div>
  )
}
