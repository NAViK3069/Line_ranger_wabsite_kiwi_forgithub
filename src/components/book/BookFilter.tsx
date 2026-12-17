'use client'

// ====================================================
// ตัวกรองของ Ranger Book / Gear Book (ใช้ร่วมกัน)
//   • useFacets — กรอง + นับจำนวนต่อตัวเลือก (นับจากผลของหมวดอื่น ๆ ที่เลือกอยู่ = รู้ก่อนกดว่าจะเหลือกี่ชิ้น)
//   • FilterSheet — หน้าต่างตัวกรองพื้นทึบ (มือถือเต็มจอ · จอใหญ่กลางจอ) ตัวเลือกห่อบรรทัดหมด ไม่มีแถวเลื่อนข้าง
//   • ActiveFilters — ป้ายตัวกรองที่เลือกอยู่ใต้ช่องค้นหา กดเพื่อเอาออก
// ====================================================

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'

export type MatchMode = 'or' | 'and'

export interface FacetOption {
  code: string
  label: string
  icon?: string
  /** ป้ายเล็กท้ายชื่อ เช่น "ตื่นพลัง" */
  badge?: string
  /** หัวข้อย่อยในหมวด (ตัวเลือกที่ group เดียวกันอยู่ติดกัน) */
  group?: string
  /** สีพื้นตอนเลือก (คลาส tailwind) — ไม่ใส่ = ม่วง */
  tone?: string
}

export interface Facet<T> {
  key: string
  title: string
  /** โค้ดของชิ้นนี้ในหมวด (ไม่มี = ไม่ผ่านเมื่อหมวดนี้ถูกเลือก) */
  values: (item: T) => readonly string[]
  options: FacetOption[]
  /** chips = ปุ่มห่อบรรทัด (ตัวเลือกน้อย) · list = รายการมีช่องค้นหา (ตัวเลือกเยอะ) */
  layout: 'chips' | 'list'
  /** ให้สลับ OR / AND ได้ (หมวดที่ชิ้นหนึ่งมีได้หลายค่า) */
  modes?: boolean
  /** ข้อมูลของหมวดยังโหลดไม่เสร็จ */
  loading?: boolean
  /** ตัวเลือกเป็นรูปล้วน (ดาว) — ซ่อนชื่อ */
  iconOnly?: boolean
}

export type FacetState = Record<string, string[]>
export type FacetModes = Record<string, MatchMode>

/** กรองด้วยทุกหมวด + นับจำนวนต่อตัวเลือก (ตัดหมวดของตัวเองออกตอนนับ) */
export function useFacets<T>(items: T[], facets: Facet<T>[], sel: FacetState, modes: FacetModes) {
  return useMemo(() => {
    const active = facets.filter(f => (sel[f.key]?.length ?? 0) > 0 && !f.loading)
    const sets = active.map(f => new Set(sel[f.key]))
    const counts: Record<string, Map<string, number>> = {}
    for (const f of facets) counts[f.key] = new Map()
    const out: T[] = []
    for (const it of items) {
      let fails = 0
      let failed = -1
      for (let i = 0; i < active.length && fails < 2; i++) {
        const vals = active[i].values(it)
        const want = sets[i]
        const ok = modes[active[i].key] === 'and'
          ? [...want].every(c => vals.includes(c))
          : vals.some(v => want.has(v))
        if (!ok) { fails++; failed = i }
      }
      if (fails === 0) out.push(it)
      if (fails > 1) continue
      for (const f of facets) {
        // ผ่านทุกหมวด = นับให้ทุกหมวด · ตกหมวดเดียว = นับให้หมวดที่ตกเท่านั้น
        if (fails === 1 && active[failed] !== f) continue
        const m = counts[f.key]
        for (const v of f.values(it)) m.set(v, (m.get(v) ?? 0) + 1)
      }
    }
    return { filtered: out, counts }
  }, [items, facets, sel, modes])
}

export function countSelected(sel: FacetState): number {
  return Object.values(sel).reduce((n, a) => n + a.length, 0)
}

export function toggleIn(sel: FacetState, key: string, code: string): FacetState {
  const cur = sel[key] ?? []
  return { ...sel, [key]: cur.includes(code) ? cur.filter(c => c !== code) : [...cur, code] }
}

// ── ปุ่มเปิดตัวกรอง (ข้างช่องค้นหา) ─────────────────────
// ตัวเลขจำนวนที่เลือกลอยที่มุม — ปุ่มกว้างเท่าเดิมเสมอ
export function FilterButton({ count, onClick }: { count: number; onClick: () => void }) {
  const { T } = useLanguage()
  return (
    <button onClick={onClick}
      className={`relative h-10 flex items-center gap-1.5 px-3.5 rounded-xl border text-sm font-bold transition-colors shrink-0 ${
        count > 0 ? 'border-purple-400 bg-purple-600 text-white' : 'border-white/15 bg-[#231a3d] text-gray-200 hover:border-purple-400/60'}`}>
      <span className="material-icons-round leading-none" style={{ fontSize: 18 }}>tune</span>
      <span>{T('ตัวกรอง', 'Filters')}</span>
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-black text-[11px] font-extrabold leading-none rounded-full min-w-5 h-5 px-1 flex items-center justify-center ring-2 ring-[#120b24] tabular-nums">{count}</span>
      )}
    </button>
  )
}

// ── ป้ายตัวกรองที่เลือกอยู่ ─────────────────────────────
export function ActiveFilters<T>({ facets, sel, onChange }: { facets: Facet<T>[]; sel: FacetState; onChange: (s: FacetState) => void }) {
  const { T } = useLanguage()
  const chips: { key: string; code: string; label: string; title: string }[] = []
  for (const f of facets) for (const c of sel[f.key] ?? []) {
    const o = f.options.find(x => x.code === c)
    chips.push({ key: f.key, code: c, label: o?.label ?? c, title: f.title })
  }
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-2">
      {chips.map(c => (
        <button key={`${c.key}:${c.code}`} onClick={() => onChange(toggleIn(sel, c.key, c.code))}
          title={`${c.title}: ${c.label}`}
          className="group flex items-center gap-1 max-w-full rounded-full bg-purple-700 border border-purple-400/60 pl-2.5 pr-1.5 py-1 text-xs text-white hover:bg-purple-600">
          <span className="text-purple-200 shrink-0">{c.title}:</span>
          <span className="truncate font-semibold">{c.label}</span>
          <span className="material-icons-round text-purple-200 group-hover:text-white shrink-0" style={{ fontSize: 15 }}>close</span>
        </button>
      ))}
      <button onClick={() => onChange({})}
        className="rounded-full border border-white/15 bg-[#231a3d] px-2.5 py-1 text-xs font-semibold text-gray-200 hover:text-white">
        {T('ล้างทั้งหมด', 'Clear all')}
      </button>
    </div>
  )
}

// ── หน้าต่างตัวกรอง ────────────────────────────────────
// ขนาดคงที่ (มือถือเต็มจอ · จอใหญ่สูงตายตัว) — เลือก/พับหมวดแล้วหน้าต่างไม่ยืดหด
export function FilterSheet<T>({ open, onClose, facets, sel, modes, counts, total, unit, onChange, onMode, note }: {
  open: boolean
  onClose: () => void
  facets: Facet<T>[]
  sel: FacetState
  modes: FacetModes
  counts: Record<string, Map<string, number>>
  /** จำนวนผลลัพธ์ตอนนี้ */
  total: number
  /** หน่วย เช่น "เรนเจอร์" */
  unit: string
  onChange: (s: FacetState) => void
  onMode: (key: string, m: MatchMode) => void
  note?: ReactNode
}) {
  const { T } = useLanguage()
  // ล็อกการเลื่อนหน้าหลังขณะเปิด
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  if (!open) return null
  const n = countSelected(sel)
  return (
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-black/80 sm:p-6"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={T('ตัวกรอง', 'Filters')}
        className="w-full sm:max-w-3xl h-full sm:h-[min(86vh,820px)] flex flex-col bg-[#150e28] sm:rounded-2xl sm:border sm:border-white/15 shadow-2xl overflow-hidden">
        {/* หัว */}
        <div className="h-14 flex items-center gap-2.5 px-4 sm:px-5 border-b border-white/10 bg-[#1b1233] shrink-0">
          <span className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center shrink-0">
            <span className="material-icons-round text-white" style={{ fontSize: 18 }}>tune</span>
          </span>
          <h2 className="font-bold text-white text-base">{T('ตัวกรอง', 'Filters')}</h2>
          <span className={`text-xs font-semibold tabular-nums ${n > 0 ? 'text-purple-300' : 'text-gray-500'}`}>
            {n > 0 ? T(`เลือก ${n}`, `${n} selected`) : T('ยังไม่ได้เลือก', 'None selected')}
          </span>
          <button onClick={onClose} aria-label={T('ปิด', 'Close')}
            className="ml-auto w-9 h-9 flex items-center justify-center rounded-lg text-gray-300 hover:text-white hover:bg-[#2a2047]">
            <span className="material-icons-round" style={{ fontSize: 22 }}>close</span>
          </button>
        </div>
        {/* ตัวกรอง */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
          {note && <div className="px-4 sm:px-5 pt-3">{note}</div>}
          <div className="divide-y divide-white/[0.07]">
            {facets.map(f => (
              <FacetSection key={f.key} facet={f} selected={sel[f.key] ?? []} counts={counts[f.key]} mode={modes[f.key] ?? 'or'}
                onToggle={c => onChange(toggleIn(sel, f.key, c))}
                onClear={() => onChange({ ...sel, [f.key]: [] })}
                onMode={m => onMode(f.key, m)} />
            ))}
          </div>
        </div>
        {/* ท้าย */}
        <div className="shrink-0 border-t border-white/10 bg-[#1b1233] px-4 sm:px-5 py-3 flex gap-2.5">
          <button onClick={() => onChange({})} disabled={n === 0}
            className="h-11 w-28 shrink-0 rounded-xl border border-white/15 bg-[#231a3d] text-sm font-bold text-gray-200 hover:text-white hover:border-white/30 disabled:opacity-40 disabled:hover:text-gray-200">
            {T('ล้างทั้งหมด', 'Clear all')}
          </button>
          <button onClick={onClose}
            className="h-11 flex-1 min-w-0 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm tabular-nums truncate px-3">
            {T(`ดู ${total} ${unit}`, `Show ${total} ${unit}`)}
          </button>
        </div>
      </div>
    </div>
  )
}

// คลาสคอลัมน์แบบตายตัว (tailwind ต้องเห็นชื่อเต็ม)
const COLS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4', 'grid-cols-5']
const SM_COLS = ['', 'sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4', 'sm:grid-cols-5', 'sm:grid-cols-6', 'sm:grid-cols-7', 'sm:grid-cols-8', 'sm:grid-cols-9']

/** จำนวนคอลัมน์ของหมวดแบบปุ่ม — ทุกปุ่มกว้างเท่ากัน แถวสุดท้ายไม่เหลือปุ่มเดี่ยวเกินจำเป็น */
function gridCols(n: number, iconOnly?: boolean): string {
  if (iconOnly) return `${COLS[Math.min(n, 5)]} ${SM_COLS[Math.min(n, 9)]}`
  const m = n <= 3 ? n : 2
  const d = n <= 4 ? n : n === 5 || n === 6 || n === 9 ? 3 : 4
  return `${COLS[m]} ${SM_COLS[d]}`
}

function FacetSection<T>({ facet, selected, counts, mode, onToggle, onClear, onMode }: {
  facet: Facet<T>
  selected: string[]
  counts: Map<string, number>
  mode: MatchMode
  onToggle: (code: string) => void
  onClear: () => void
  onMode: (m: MatchMode) => void
}) {
  const { T } = useLanguage()
  // รายการยาวพับไว้ก่อน (เปิดเองเมื่อมีตัวที่เลือกอยู่) · ปุ่มเปิดเสมอ
  const [open, setOpen] = useState(facet.layout === 'chips' || selected.length > 0)
  const [q, setQ] = useState('')
  const isList = facet.layout === 'list'
  const any = selected.length > 0
  return (
    <section className="px-4 sm:px-5 py-3">
      {/* หัวหมวด: สูงคงที่ · ปุ่มล้างจองที่ไว้เสมอ (แค่ซ่อน) */}
      <div className="h-9 flex items-center gap-2">
        {isList ? (
          <button onClick={() => setOpen(o => !o)} aria-expanded={open}
            className="flex-1 min-w-0 h-full flex items-center gap-1.5 text-left -ml-1 pl-1 rounded-md hover:bg-white/[0.04]">
            <span className={`material-icons-round text-gray-400 transition-transform shrink-0 ${open ? 'rotate-90' : ''}`} style={{ fontSize: 20 }}>chevron_right</span>
            <SectionTitle title={facet.title} n={selected.length} total={facet.options.length} />
          </button>
        ) : (
          <div className="flex-1 min-w-0 flex items-center gap-1.5">
            <SectionTitle title={facet.title} n={selected.length} />
          </div>
        )}
        <button onClick={onClear} tabIndex={any ? 0 : -1} aria-hidden={!any}
          className={`h-7 px-2 rounded-md text-xs font-semibold text-gray-300 hover:text-white bg-[#231a3d] border border-white/10 shrink-0 ${any ? '' : 'invisible'}`}>
          {T('ล้าง', 'Clear')}
        </button>
      </div>
      {open && (
        <div className="pt-2">
          {facet.loading && facet.options.length === 0 ? (
            <div className={`grid ${gridCols(4)} gap-2`}>
              {[0, 1, 2, 3].map(i => <div key={i} className="h-10 rounded-lg bg-[#211839] animate-pulse" />)}
            </div>
          ) : isList ? (
            <ListOptions facet={facet} selected={selected} counts={counts} q={q} setQ={setQ} onToggle={onToggle}
              modeSwitch={facet.modes ? <ModeSwitch mode={mode} onMode={onMode} /> : null} />
          ) : (<>
            {facet.modes && <div className="flex justify-end mb-2"><ModeSwitch mode={mode} onMode={onMode} /></div>}
            <div className={`grid ${gridCols(facet.options.length, facet.iconOnly)} gap-2`}>
              {facet.options.map(o => (
                <Chip key={o.code} o={o} on={selected.includes(o.code)} count={counts.get(o.code) ?? 0} iconOnly={facet.iconOnly} iconRow={facet.options.some(x => x.icon)} onClick={() => onToggle(o.code)} />
              ))}
            </div>
          </>)}
        </div>
      )}
    </section>
  )
}

/** อันใดก็ได้ (OR) / ครบทุกอัน (AND) — แสดงตลอด ไม่โผล่-หายตามจำนวนที่เลือก */
function ModeSwitch({ mode, onMode }: { mode: MatchMode; onMode: (m: MatchMode) => void }) {
  const { T } = useLanguage()
  return (
    <div role="radiogroup" className="h-10 flex rounded-lg overflow-hidden border border-white/15 text-xs font-bold shrink-0"
      title={T('มีอันใดอันหนึ่ง (OR) / ต้องมีครบ (AND)', 'Match any (OR) / match all (AND)')}>
      {(['or', 'and'] as const).map(m => (
        <button key={m} role="radio" aria-checked={mode === m} onClick={() => onMode(m)}
          className={`px-2.5 ${mode === m ? 'bg-purple-600 text-white' : 'bg-[#231a3d] text-gray-300 hover:text-white'}`}>
          {m === 'or' ? T('อันใดก็ได้', 'Any') : T('ครบทุกอัน', 'All')}
        </button>
      ))}
    </div>
  )
}

function SectionTitle({ title, n, total }: { title: string; n: number; total?: number }) {
  return (
    <>
      <span className="text-sm font-bold text-white truncate">{title}</span>
      {total != null && <span className="text-xs text-gray-500 shrink-0 tabular-nums">{total}</span>}
      {n > 0 && <span className="bg-purple-600 text-white text-[11px] font-bold rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center shrink-0 tabular-nums">{n}</span>}
    </>
  )
}

/** จำนวนท้ายปุ่ม — กว้างคงที่ ตัวเลขเปลี่ยนแล้วชื่อไม่ขยับ */
function Count({ c, on }: { c: number; on: boolean }) {
  return (
    <span className={`shrink-0 min-w-[2.25rem] text-right text-[11px] font-semibold tabular-nums ${on ? 'text-purple-100' : c === 0 ? 'text-gray-600' : 'text-gray-400'}`}>
      {c.toLocaleString()}
    </span>
  )
}

// ปุ่มขนาดเท่ากันทุกปุ่ม (สูง 48px) — แบบเดียวกันหมด: ชื่อบรรทัดบน · จำนวนบรรทัดล่าง
//   หมวดที่มีรูป: รูปอยู่หน้าชื่อ (ตัวไหนไม่มีรูปก็เว้นที่ไว้ ให้ชื่อและตัวเลขตรงแนวเดียวกันทั้งหมวด)
//   รูปล้วน (ดาว): รูปบน · จำนวนล่าง กลางปุ่ม
function Chip({ o, on, count, iconOnly, iconRow, onClick }: { o: FacetOption; on: boolean; count: number; iconOnly?: boolean; iconRow?: boolean; onClick: () => void }) {
  const dead = !on && count === 0
  const num = <span className={`text-[11px] leading-none font-semibold tabular-nums ${on ? 'text-purple-100' : dead ? 'text-gray-600' : 'text-gray-400'}`}>{count.toLocaleString()}</span>
  const img = o.icon && (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={o.icon} alt="" loading="lazy" decoding="async" className={`${iconOnly ? 'h-3.5 max-w-full' : 'h-4 w-4'} object-contain shrink-0 ${dead ? 'opacity-40' : ''}`}
      onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden' }} />
  )
  return (
    <button onClick={onClick} disabled={dead} title={o.label} aria-pressed={on}
      className={`w-full min-w-0 h-12 flex flex-col justify-center gap-1 rounded-lg border text-xs sm:text-[13px] font-semibold leading-tight transition-colors ${iconOnly ? 'items-center px-1' : 'px-2 text-left'} ${
        on ? `${o.tone ?? 'bg-purple-600'} border-purple-300 text-white`
          : dead ? 'bg-[#1a1230] border-white/5 text-gray-600 cursor-not-allowed'
            : 'bg-[#251b42] border-white/10 text-gray-100 hover:border-purple-400/70 hover:bg-[#2c2150]'}`}>
      {iconOnly ? <>{img}{num}</> : (
        <>
          <span className="w-full min-w-0 flex items-center gap-1.5">
            {iconRow && <span className="w-4 h-4 shrink-0 flex items-center justify-center">{img}</span>}
            <span className="min-w-0 truncate">{o.label}</span>
          </span>
          <span className={iconRow ? 'pl-[1.375rem]' : ''}>{num}</span>
        </>
      )}
    </button>
  )
}

function ListOptions<T>({ facet, selected, counts, q, setQ, onToggle, modeSwitch }: {
  facet: Facet<T>; selected: string[]; counts: Map<string, number>; q: string; setQ: (s: string) => void; onToggle: (c: string) => void; modeSwitch?: ReactNode
}) {
  const { T } = useLanguage()
  const k = q.trim().toLowerCase()
  const shown = k ? facet.options.filter(o => o.label.toLowerCase().includes(k) || o.code.toLowerCase().includes(k)) : facet.options
  // แบ่งตามหัวข้อย่อย (ลำดับตามที่ตัวเลือกมา)
  const groups: { name: string; opts: FacetOption[] }[] = []
  for (const o of shown) {
    const g = o.group ?? ''
    const last = groups[groups.length - 1]
    if (last && last.name === g) last.opts.push(o)
    else groups.push({ name: g, opts: [o] })
  }
  return (
    <>
      <div className="flex gap-2">
      <div className="relative flex-1 min-w-0">
        <span className="material-icons-round absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" style={{ fontSize: 17 }}>search</span>
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={T('ค้นหาในหมวดนี้', 'Search this list')}
          className="w-full h-10 pl-8 pr-3 rounded-lg bg-[#0f0920] border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-purple-400" />
      </div>
      {modeSwitch}
      </div>
      {groups.length === 0 && <p className="h-10 flex items-center text-xs text-gray-500">{T('ไม่พบ', 'No match')}</p>}
      {groups.map(g => (
        <div key={g.name || '_'} className="mt-3">
          {g.name && (
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-purple-300 mb-1.5">
              {g.name}<span className="flex-1 h-px bg-white/10" />
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {g.opts.map(o => {
              const on = selected.includes(o.code)
              const c = counts.get(o.code) ?? 0
              const dead = !on && c === 0
              return (
                <button key={o.code} onClick={() => onToggle(o.code)} disabled={dead} aria-pressed={on} title={o.label}
                  className={`w-full flex items-center gap-2 min-w-0 h-10 rounded-lg border px-2 text-left text-[13px] transition-colors ${
                    on ? 'bg-purple-600 border-purple-300 text-white'
                      : dead ? 'bg-[#1a1230] border-white/5 text-gray-600 cursor-not-allowed'
                        : 'bg-[#251b42] border-white/10 text-gray-100 hover:border-purple-400/70 hover:bg-[#2c2150]'}`}>
                  <span className={`material-icons-round shrink-0 ${on ? 'text-white' : 'text-gray-500'}`} style={{ fontSize: 18 }}>
                    {on ? 'check_box' : 'check_box_outline_blank'}
                  </span>
                  <span className="w-6 h-6 shrink-0 flex items-center justify-center">
                    {o.icon && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.icon} alt="" loading="lazy" decoding="async" className={`max-w-full max-h-full object-contain ${dead ? 'opacity-40' : ''}`}
                        onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden' }} />
                    )}
                  </span>
                  <span className="flex-1 min-w-0 truncate">{o.label}</span>
                  {o.badge && <span className="shrink-0 text-[10px] font-bold px-1 rounded bg-amber-500 text-black">{o.badge}</span>}
                  <Count c={c} on={on} />
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </>
  )
}
