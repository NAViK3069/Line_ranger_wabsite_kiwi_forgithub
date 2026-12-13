'use client'

// ====================================================
// /update-history — ประวัติอัปเดต LINE Rangers (Update History & Balance Tracker)
//   ข้อมูล: /data/update-history/* (สร้างจากการ diff ไฟล์ข้อมูลเกมทุกรุ่นที่ถอดได้ — ดู src/lib/updateHistory.ts)
//   มุมมอง: ไทม์ไลน์ (ค่าเริ่มต้น) · สถิติ · เทียบเวอร์ชัน
//   URL: ?type=buff,nerf &category=skills &ranger=u390e-awl &year=2026&month=12 &date=2026-12-09 &q=… &view=analytics &u=<updateId>
//   วันที่ = เวลาที่ไฟล์ข้อมูลรุ่นนั้นปรากฏ (ไม่ใช่วันประกาศอัปเดตทางการ) · เวลาไทยเสมอ
// ====================================================

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SiteHeader from '@/components/SiteHeader'
import { useLanguage } from '@/contexts/LanguageContext'
import { useTRanger } from './RangerTile'
import { SFX, useSound } from '@/contexts/SoundContext'
import { usePageLoading } from '@/lib/pageLoading'
import { makeTextMatcher, useSearchIndex } from '@/lib/searchIndex'
import type { UhKind, UhManifest, UhRangerKind, UhUpdate } from '@/lib/updateHistoryTypes'
import { UH_KINDS } from '@/lib/updateHistoryTypes'
import {
  CATEGORIES, KIND_STYLE, catLabel, catOf, fmtDate, fmtDateTime, fmtMonth, fmtNum, kindLabel, loadEntities, loadManifest, loadYear, rangerThumb,
} from '@/lib/updateHistory'
import { Img, KindBadge, RangerFace } from './UhParts'
import LeonardMascot from './LeonardMascot'
import UpdateCard from './UpdateCard'
import { RangerPopupProvider } from './RangerPopup'


type View = 'timeline'
type TimePreset = 'latest' | '7d' | '30d' | '3m' | '6m' | '1y' | 'all' | 'month' | 'custom'
const DAY = 86400000
const PAGE = 30

export interface Filters {
  kinds: Set<UhKind>
  cats: Set<string>
  ranger: string
  q: string
  time: TimePreset
  from: string
  to: string
  year: string
  month: string
  date: string
  tech: boolean
}

function Skel({ h }: { h: number }) {
  return <div className="rounded-2xl bg-[#21173b] it-skel" style={{ height: h }} />
}

const csv = (s: string | null) => new Set((s ?? '').split(',').map(x => x.trim()).filter(Boolean))

function readUrl(): { f: Filters; view: View; u: string | null; raw: boolean } {
  const q = new URLSearchParams(location.search)
  const kinds = csv(q.get('type')) as Set<UhKind>
  const year = q.get('year') ?? ''
  const month = q.get('month') ?? ''
  const date = q.get('date') ?? ''
  const time = (q.get('time') as TimePreset) || (date || month || year ? 'month' : 'all')
  return {
    f: {
      kinds: kinds.size ? kinds : new Set(UH_KINDS), cats: csv(q.get('category')), ranger: q.get('ranger') ?? '', q: q.get('q') ?? '',
      time, from: q.get('from') ?? '', to: q.get('to') ?? '', year, month, date, tech: q.get('tech') === '1',
    },
    view: 'timeline', u: q.get('u'), raw: q.get('raw') === '1',
  }
}

/** ช่วงเวลาของตัวกรอง → [เริ่ม, จบ) ms (null = ไม่จำกัด) */
function timeRange(f: Filters, latest: number | null): [number | null, number | null] {
  const now = Date.now()
  const bkkDay = (s: string) => Date.parse(`${s}T00:00:00+07:00`)
  switch (f.time) {
    case 'latest': return latest ? [latest - 1, null] : [null, null]
    case '7d': return [now - 7 * DAY, null]
    case '30d': return [now - 30 * DAY, null]
    case '3m': return [now - 92 * DAY, null]
    case '6m': return [now - 183 * DAY, null]
    case '1y': return [now - 366 * DAY, null]
    case 'custom': return [f.from ? bkkDay(f.from) : null, f.to ? bkkDay(f.to) + DAY : null]
    case 'month': {
      if (f.date) return [bkkDay(f.date), bkkDay(f.date) + DAY]
      if (f.year && f.month) {
        const m = Number(f.month)
        const y = Number(f.year)
        const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
        return [bkkDay(`${y}-${String(m).padStart(2, '0')}-01`), bkkDay(next)]
      }
      if (f.year) return [bkkDay(`${f.year}-01-01`), bkkDay(`${Number(f.year) + 1}-01-01`)]
      return [null, null]
    }
    default: return [null, null]
  }
}

export interface UpdateEval { n: number; k: Partial<Record<UhKind, number>>; r: Record<string, UhRangerKind> }

/** จำนวนรายการของอัปเดตหลังกรองหมวด/ชนิด (kinds=null → ทุกชนิด ใช้นับการ์ดสรุป) */
export function evalUpdate(u: UhUpdate, f: Filters, kinds: Set<UhKind> | null): UpdateEval {
  const k: Partial<Record<UhKind, number>> = {}
  let n = 0
  for (const [cat, kc] of Object.entries(u.c)) {
    if (f.cats.size && !f.cats.has(cat)) continue
    for (const [kind, c] of Object.entries(kc) as [UhKind, number][]) {
      if (kind === 'technical' && !f.tech) continue
      if (kinds && !kinds.has(kind) && !(kind === 'technical' && f.tech)) continue
      k[kind] = (k[kind] ?? 0) + c
      n += c
    }
  }
  const r: Record<string, UhRangerKind> = {}
  for (const [g, kind] of Object.entries(u.r)) {
    if (kind === 'technical' && !f.tech) continue
    if (kinds && !(kinds.has(kind as UhKind) || (kind === 'mixed' && (kinds.has('buff') || kinds.has('nerf'))))) continue
    r[g] = kind
  }
  return { n, k, r }
}

export default function UpdateHistoryPage() {
  const { T, lang } = useLanguage()
  const tRanger = useTRanger()
  const { play } = useSound()
  const [man, setMan] = useState<UhManifest | null>(null)
  const [failed, setFailed] = useState(false)
  const [years, setYears] = useState<Record<string, UhUpdate[]>>({})
  const [f, setF] = useState<Filters | null>(null)
  const view: View = 'timeline'
  const [openId, setOpenId] = useState<string | null>(null)
  const [raw, setRaw] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const [qInput, setQInput] = useState('')
  const [entities, setEntities] = useState<Record<string, string[]> | null>(null)
  // การ์ดอัปเดตที่กางอยู่ (ได้ทีละใบ — กางใบใหม่ = ใบเดิมพับ) · ไม่กางเองตอนเปิดหน้า
  const [openCard, setOpenCard] = useState<string | null>(null)
  usePageLoading(!man && !failed)

  // ── โหลด: manifest → ปีล่าสุดก่อน แล้วค่อยๆ โหลดปีที่เหลือ (ไม่โหลดรายละเอียดทุกอัปเดตตอนเปิดหน้า) ──
  useEffect(() => {
    const s = readUrl()
    setF(s.f); setOpenId(s.u); setRaw(s.raw); setQInput(s.f.q)
    let alive = true
    loadManifest().then(async m => {
      if (!alive) return
      if (!m || !m.years) throw new Error('empty')
      setMan(m)
      const ys = Object.keys(m.years).sort().reverse()
      for (const y of ys) {
        const list = await loadYear(y).catch(() => [] as UhUpdate[])
        if (!alive) return
        setYears(prev => ({ ...prev, [y]: list }))
      }
    }).catch(() => alive && setFailed(true))
    return () => { alive = false }
  }, [])

  const allYears = useMemo(() => (man ? Object.keys(man.years).sort().reverse() : []), [man])
  const loadedAll = allYears.length > 0 && allYears.every(y => years[y])
  const updates = useMemo(() => allYears.flatMap(y => years[y] ?? []).sort((a, b) => b.start - a.start), [allYears, years])
  const latestDb = man?.latestUpdate?.start ?? null

  // ── URL ──
  const syncUrl = useCallback((nf: Filters, nv: View, u: string | null, r: boolean) => {
    const q = new URLSearchParams()
    void nv
    if (nf.kinds.size && nf.kinds.size !== UH_KINDS.length) q.set('type', [...nf.kinds].join(','))
    if (nf.cats.size) q.set('category', [...nf.cats].join(','))
    if (nf.ranger) q.set('ranger', nf.ranger)
    if (nf.q) q.set('q', nf.q)
    if (nf.time !== 'all' && nf.time !== 'month') q.set('time', nf.time)
    if (nf.time === 'custom') { if (nf.from) q.set('from', nf.from); if (nf.to) q.set('to', nf.to) }
    if (nf.time === 'month') { if (nf.year) q.set('year', nf.year); if (nf.month) q.set('month', nf.month); if (nf.date) q.set('date', nf.date) }
    if (nf.tech) q.set('tech', '1')
    if (r) q.set('raw', '1')
    if (u) q.set('u', u)
    const s = q.toString()
    history.replaceState(null, '', s ? `?${s}` : location.pathname)
  }, [])
  const update = (patch: Partial<Filters>) => {
    if (!f) return
    const nf = { ...f, ...patch }
    setF(nf); setShown(PAGE)
    syncUrl(nf, view, openId, raw)
  }
  useEffect(() => { if (f) syncUrl(f, view, openId, raw) }, [view, openId, raw]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── ค้นหา: ชื่อเรนเจอร์ทุกภาษา (ดัชนีค้นหาข้ามภาษา) + รหัสเรนเจอร์/สกิล/เกียร์/ด่าน/ไฟล์ DB ──
  useEffect(() => {
    const t = setTimeout(() => { if (f && qInput !== f.q) update({ q: qInput }) }, 250)
    return () => clearTimeout(t)
  }, [qInput]) // eslint-disable-line react-hooks/exhaustive-deps
  const searchIdx = useSearchIndex('rangers', !!f?.q)
  useEffect(() => { if (f?.q && !entities) loadEntities().then(setEntities).catch(() => setEntities({})) }, [f?.q, entities])
  const matcher = useMemo(() => (f?.q ? makeTextMatcher(f.q, searchIdx) : null), [f?.q, searchIdx])
  const qLower = (f?.q ?? '').trim().toLowerCase()
  const entityHits = useMemo(() => {
    if (!qLower || !entities) return null
    const set = new Set<string>()
    for (const [e, ids] of Object.entries(entities)) if (e.toLowerCase().includes(qLower)) for (const id of ids) set.add(id)
    return set
  }, [qLower, entities])

  // ── กรอง ──
  const [t0, t1] = f ? timeRange(f, latestDb) : [null, null]
  const inScope = useCallback((u: UhUpdate) => {
    if (!f) return false
    if (t0 !== null && u.end < t0) return false
    if (t1 !== null && u.start >= t1) return false
    if (f.time === 'latest' && u.stamp) return false
    if (f.ranger && !u.r[f.ranger]) return false
    if (qLower) {
      const hit = u.id.toLowerCase().includes(qLower)
        || Object.keys(u.tables).some(t => t.includes(qLower) || u.tables[t].file.toLowerCase().includes(qLower))
        || Object.keys(u.r).some(g => g.toLowerCase().includes(qLower) || (matcher ? matcher(g, tRanger(g, '')) : false))
        || (entityHits?.has(u.id) ?? false)
      if (!hit) return false
    }
    return true
  }, [f, t0, t1, qLower, matcher, entityHits, tRanger])

  const scoped = useMemo(() => updates.filter(inScope), [updates, inScope])
  const visible = useMemo(() => {
    if (!f) return []
    return scoped.map(u => ({ u, e: evalUpdate(u, f, f.kinds) })).filter(x => x.e.n > 0 || (f.ranger && Object.keys(x.e.r).length > 0))
  }, [scoped, f])

  // การ์ดสรุป: นับจากข้อมูลจริงตามตัวกรองอื่น (ไม่รวมตัวกรองชนิด) · แยกนับ "จำนวนรายการ" กับ "เรนเจอร์ที่ได้รับผล"
  const cards = useMemo(() => {
    const out: Record<UhKind, { n: number; rangers: Set<string> }> = Object.fromEntries(UH_KINDS.map(k => [k, { n: 0, rangers: new Set<string>() }])) as never
    if (!f) return out
    for (const u of scoped) {
      const e = evalUpdate(u, f, null)
      for (const k of UH_KINDS) out[k].n += e.k[k] ?? 0
      for (const [g, k] of Object.entries(e.r)) {
        if (k === 'mixed') { out.buff.rangers.add(g); out.nerf.rangers.add(g) } else if (out[k as UhKind]) out[k as UhKind].rangers.add(g)
      }
    }
    return out
  }, [scoped, f])

  const catsWithData = useMemo(() => {
    const s = new Map<string, number>()
    for (const u of updates) for (const [c, kc] of Object.entries(u.c)) {
      const n = Object.entries(kc).reduce((a, [k, v]) => a + (k === 'technical' && !f?.tech ? 0 : (v ?? 0)), 0)
      if (n) s.set(c, (s.get(c) ?? 0) + n)
    }
    return CATEGORIES.filter(c => s.has(c.id)).map(c => ({ ...c, n: s.get(c.id)! }))
  }, [updates, f?.tech])

  // ── permalink: เปิดอัปเดตจาก ?u= แล้วเลื่อนไปที่การ์ด ──
  const scrolled = useRef(false)
  /** ปุ่ม "ดูอัปเดตนี้": เปิดการ์ด + เลื่อนไปหา (ถ้าตัวกรองซ่อนอยู่ → ล้างตัวกรองก่อน) */
  const goTo = (id: string) => {
    if (!visible.some(x => x.u.id === id)) resetAll()
    setOpenCard(id); setOpenId(id); scrolled.current = false
    setTimeout(() => document.getElementById(`upd-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200)
  }
  useEffect(() => {
    if (!openId || scrolled.current || !updates.length) return
    const i = visible.findIndex(x => x.u.id === openId)
    if (i < 0) return
    if (i >= shown) setShown(i + 5)
    scrolled.current = true
    setTimeout(() => document.getElementById(`upd-${openId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
  }, [openId, updates.length, visible, shown])

  // ── เลื่อนลงแล้วโหลดเพิ่ม ──
  const moreRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = moreRef.current
    if (!el) return
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) setShown(s => s + PAGE) }, { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [visible.length, view])

  const toggleKind = (k: UhKind) => {
    if (!f) return
    play(SFX.select)
    const all = f.kinds.size === UH_KINDS.length
    const next = new Set(f.kinds)
    if (all) { next.clear(); next.add(k) } else if (next.has(k)) { next.delete(k); if (!next.size) UH_KINDS.forEach(x => next.add(x)) } else next.add(k)
    update({ kinds: next })
  }
  const toggleCat = (c: string) => {
    if (!f) return
    const next = new Set(f.cats)
    if (next.has(c)) next.delete(c); else next.add(c)
    update({ cats: next })
  }
  const resetAll = () => {
    play(SFX.select)
    setQInput('')
    update({ kinds: new Set(UH_KINDS), cats: new Set(), ranger: '', q: '', time: 'all', from: '', to: '', year: '', month: '', date: '' })
  }
  const filtersActive = !!f && (f.kinds.size !== UH_KINDS.length || f.cats.size > 0 || !!f.ranger || !!f.q || f.time !== 'all')

  return (
    <RangerPopupProvider>
    <div className="relative min-h-screen pb-16">
      {/* พื้นทึบใต้เนื้อหา — ภาพพื้นหลังของเว็บไม่ตีกับข้อความ/การ์ด */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#0d0719]/72" />
      <SiteHeader icon="/home-icons/mission-update-history.webp" title="Update History" />

      <main className="uh-root max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && (
          <p className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#140f2a] px-5 py-12 text-center text-gray-300">
            <span className="material-icons-round mb-2 block text-[40px] text-gray-500">hourglass_empty</span>
            {T('ยังไม่มีข้อมูลประวัติอัปเดต — กำลังเตรียมจากไฟล์เกม ลองใหม่ภายหลัง', 'Update history is not available yet — it is being prepared from the game files. Please check back later.')}
          </p>
        )}
        {!man && !failed && <><Skel h={260} /><Skel h={110} /><Skel h={400} /></>}

        {man && f && (
          <>
            <Hero man={man} updates={updates} loadedAll={loadedAll} onGo={goTo} />

            {view === 'timeline' && (
              <>
                {/* ── การ์ดสรุป (กด = กรองตามชนิด) ── */}
                <section aria-label={T('สรุปตามชนิด', 'Summary by type')} className="grid grid-cols-3 lg:grid-cols-6 gap-1.5 sm:gap-2">
                  {UH_KINDS.map(k => {
                    const s = KIND_STYLE[k]
                    const on = f.kinds.has(k) && f.kinds.size !== UH_KINDS.length
                    const dim = f.kinds.size !== UH_KINDS.length && !f.kinds.has(k)
                    return (
                      <button key={k} onClick={() => toggleKind(k)} aria-pressed={on}
                        className={`uh-card group relative overflow-hidden rounded-2xl p-2.5 sm:p-3 text-left ring-1 transition-all ${s.ring} ${on ? `${s.bg} scale-[1.02] shadow-[0_0_24px_-6px_var(--c)]` : 'bg-[#1a1030] hover:-translate-y-0.5'} ${dim ? 'opacity-45' : ''}`}
                        style={{ ['--c' as string]: s.hex }}>
                        <span aria-hidden className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl opacity-40" style={{ background: s.hex }} />
                        <span className={`flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[12px] font-bold tracking-wide ${s.text}`}>
                          <span className="material-icons-round text-[16px] sm:text-[18px]" aria-hidden>{s.icon}</span>{kindLabel(k).toUpperCase()}
                        </span>
                        <span className="mt-1 block font-line text-[20px] sm:text-[26px] leading-none text-white tabular-nums">{loadedAll ? fmtNum(cards[k].n, lang) : '…'}</span>
                        <span className="mt-1 block truncate text-[10.5px] sm:text-[11px] text-gray-400">
                          {T('รายการ', 'changes')}{cards[k].rangers.size > 0 && <> · <span className="text-gray-200 tabular-nums">{fmtNum(cards[k].rangers.size, lang)}</span> {T('เรนเจอร์', 'rangers')}</>}
                        </span>
                      </button>
                    )
                  })}
                </section>

                {/* ── ตัวกรอง ── */}
                <FilterBar f={f} update={update} qInput={qInput} setQInput={setQInput} cats={catsWithData} toggleCat={toggleCat}
                  years={allYears} months={man.years} raw={raw} setRaw={setRaw} filtersActive={filtersActive} reset={resetAll} />

                {/* ── ไทม์ไลน์ ── */}
                <div className="flex items-center justify-between gap-2 text-[12px] text-gray-400">
                  <span>{loadedAll ? T(`${visible.length} อัปเดตตรงตัวกรอง`, `${visible.length} updates match`) : T('กำลังโหลดรายการอัปเดต…', 'Loading updates…')}</span>
                  {openCard && (
                    <button onClick={() => setOpenCard(null)} className="rounded-lg bg-[#231840] px-2.5 h-8 ring-1 ring-white/10 hover:bg-white/10 inline-flex items-center gap-1 text-[12.5px]">
                      <span className="material-icons-round text-[16px]">unfold_less</span>{T('พับทั้งหมด', 'Collapse all')}
                    </button>
                  )}
                </div>
                <ol className="uh-timeline relative space-y-3 pl-5 sm:pl-7">
                  <span aria-hidden className="uh-line absolute left-[7px] sm:left-[11px] top-1 bottom-1 w-[2px] rounded-full" />
                  {visible.slice(0, shown).map(({ u, e }, i) => {
                    const ym = u.date.slice(0, 7)
                    const head = i === 0 || visible[i - 1].u.date.slice(0, 7) !== ym
                    return (
                      <li key={u.id} className="relative">
                        {head && (
                          <h2 id={`m-${ym}`} className="scroll-mt-40 -ml-5 sm:-ml-7 mb-2 mt-1 flex items-center gap-2 text-[13px] font-bold text-white/90">
                            <span className="relative z-10 inline-flex h-4 w-4 sm:h-6 sm:w-6 items-center justify-center rounded-full bg-[#1a0d2e] ring-2 ring-emerald-300/60" aria-hidden />
                            {fmtMonth(ym, lang)}
                          </h2>
                        )}
                        <UpdateCard u={u} e={e} f={f} raw={raw} highlight={u.id === openId} open={openCard === u.id}
                          onOpen={(id, open) => { setOpenCard(open ? id : null); setOpenId(open ? id : (openId === id ? null : openId)) }} />
                      </li>
                    )
                  })}
                </ol>
                {visible.length > shown && <div ref={moreRef}><Skel h={90} /></div>}
                {loadedAll && visible.length === 0 && (
                  <p className="rounded-2xl bg-[#21173b] p-8 text-center text-gray-400 ring-1 ring-white/10">
                    <span className="material-icons-round mb-1 block text-[34px] text-gray-500">search_off</span>
                    {T('ไม่มีการเปลี่ยนแปลงที่ตรงกับตัวกรอง', 'No changes match these filters')}
                  </p>
                )}
              </>
            )}


          </>
        )}
      </main>
      <BackToTop />
    </div>
    </RangerPopupProvider>
  )
}

/** ปุ่มลอยล่างขวา: โผล่เมื่อเลื่อนลงไปไกลแล้วเลื่อนกลับขึ้น · กด = กลับบนสุด */
function BackToTop() {
  const { T } = useLanguage()
  const { play } = useSound()
  const [show, setShow] = useState(false)
  useEffect(() => {
    let last = window.scrollY, raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const y = window.scrollY
        if (y < 600) setShow(false)
        else if (y < last - 4) setShow(true)
        else if (y > last + 4) setShow(false)
        last = y
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])
  return (
    <button type="button" aria-label={T('กลับขึ้นบนสุด', 'Back to top')} tabIndex={show ? 0 : -1}
      onClick={() => { play(SFX.select); window.scrollTo({ top: 0, behavior: 'smooth' }); setShow(false) }}
      className={`fixed right-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-[#0d0719] shadow-[0_6px_20px_rgba(0,0,0,0.5)] ring-2 ring-emerald-200/60 transition-all duration-300 hover:bg-emerald-400 active:scale-95 sm:right-6 ${show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'}`}
      style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
      <span className="material-icons-round text-[28px]" aria-hidden>arrow_upward</span>
    </button>
  )
}

// ── หัวหน้า — เรียบ: ชื่อ + คำอธิบาย · การ์ดอัปเดตล่าสุด · บรรทัดข้อมูลบรรทัดเดียว ──
function Hero({ man, updates, loadedAll, onGo }: { man: UhManifest; updates: UhUpdate[]; loadedAll: boolean; onGo: (id: string) => void }) {
  const { T, lang } = useLanguage()
  const { play } = useSound()
  const latest = useMemo(() => updates.find(u => !u.stamp) ?? null, [updates])
  const [talking, setTalking] = useState(false)
  const firstYear = Object.keys(man.years).sort()[0]
  const meta = [
    firstYear ? { icon: 'folder_zip', t: T(`ไฟล์ทรัพยากรตั้งแต่ปี ${Number(firstYear) + 543}`, `Resource files since ${firstYear}`) } : null,
    man.dbCoverageStart ? { icon: 'date_range', t: T(`ค่าสถานะ/สกิลตั้งแต่ ${fmtDate(man.dbCoverageStart, lang)}`, `Stats & skills since ${fmtDate(man.dbCoverageStart, lang)}`) } : null,
    { icon: 'layers', t: T(`${fmtNum(man.dbUpdates, lang)} ชุดอัปเดต`, `${fmtNum(man.dbUpdates, lang)} updates`) },
    man.lastCheck ? { icon: 'schedule', t: T(`ตรวจล่าสุด ${fmtDateTime(Date.parse(man.lastCheck), lang)}`, `Checked ${fmtDateTime(Date.parse(man.lastCheck), lang)}`) } : null,
  ].filter(Boolean) as { icon: string; t: string }[]
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2a1a52] via-[#1c1238] to-[#141f3a] p-4 ring-1 ring-white/10 sm:p-5">
      {/* แสงฉากหลัง (ทึบ ไม่โปร่งเห็นเนื้อหา) */}
      <span className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-emerald-400/15 blur-3xl" aria-hidden />
      <span className="pointer-events-none absolute -right-10 -bottom-24 h-56 w-72 rounded-full bg-fuchsia-500/15 blur-3xl" aria-hidden />
      <span className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:14px_14px]" aria-hidden />
      {/* มือถือ: ชื่อ+คำอธิบายเต็มกว้างด้านบน · แถวล่าง = ลีโอนาร์ด + บอลลูน | จอกว้าง: ลีโอนาร์ดซ้าย ข้อความขวา */}
      <div className="relative grid grid-cols-[112px_minmax(0,1fr)] items-end gap-x-2 sm:grid-cols-[150px_minmax(0,1fr)] sm:grid-rows-[auto_auto] sm:gap-x-4">
        {/* ลีโอนาร์ด (ฉากสอนเล่น) · ตอนพูด บอลลูนเด้ง */}
        <div className="relative col-start-1 row-start-2 -mb-4 mt-1 h-[132px] sm:mt-0 sm:row-span-2 sm:row-start-1 sm:-mb-5 sm:-mt-2 sm:h-[175px]">
          <span className="pointer-events-none absolute inset-x-3 bottom-2 h-4 rounded-[50%] bg-black/50 blur-[5px]" aria-hidden />
          <LeonardMascot className="relative h-full w-full" onTalk={setTalking} />
        </div>
        <div className="col-span-2 row-start-1 min-w-0 sm:col-span-1 sm:col-start-2 sm:self-end">
          <h1 className="flex items-center gap-2 font-line text-[24px] sm:text-[32px] leading-tight text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.35)]">
            {/* ไอคอนภารกิจของเกม (event_mission_icon · pop_mission_frame_user_level.png) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/home-icons/update-history.webp" alt="" width={36} height={36} draggable={false} className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-amber-200/30 sm:h-10 sm:w-10" />
            Update History
          </h1>
          <p className="mt-1.5 text-[13px] sm:text-[14px] leading-relaxed text-gray-200">
            {T('ติดตามทุกการเปลี่ยนแปลงของ LINE Rangers… เรนเจอร์ใหม่ บัฟ เนิร์ฟ สกิล เกียร์ และไฟล์ทรัพยากร จากไฟล์ข้อมูลเกมทุกรุ่นที่ตรวจได้ ตรวจสอบย้อนกลับถึงไฟล์ต้นทางได้ทุกรายการ',
              'Track every LINE Rangers change… new rangers, buffs, nerfs, skills, gear and resource files, from every game-data version we can read — each entry traceable to its source file.')}
          </p>
        </div>
          {latest && (
            <div className="col-start-2 row-start-2 self-center pb-2 sm:self-start sm:pb-3">
            <Link href={`/update-history?u=${latest.id}`} onClick={e => { e.preventDefault(); play(SFX.select); onGo(latest.id) }}
              className={`relative mt-1 inline-flex max-w-full flex-col items-start sm:flex-row sm:flex-wrap sm:items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-white px-3 py-2 text-[12.5px] font-semibold leading-snug text-[#2a1650] shadow-lg shadow-black/40 transition-transform duration-300 hover:bg-emerald-50 sm:text-[13.5px] ${talking ? 'scale-105' : 'scale-100'}`}>
              <span className="absolute -left-1.5 bottom-3 h-3 w-3 rotate-45 bg-white" aria-hidden />
              {/* มือถือ: วันที่ขึ้นบรรทัดใหม่ทั้งก้อน (ไม่ขาดกลางวันที่) */}
              <span>{T('อัปเดตล่าสุด', 'Latest update')}<br className="sm:hidden" /><span className="hidden sm:inline"> </span><b className="whitespace-nowrap tabular-nums">{fmtDate(latest.start, lang)}</b></span>
              <span className="inline-flex items-center gap-0.5 text-emerald-700">{T('ดูอัปเดตนี้', 'View this update')}<span className="material-icons-round text-[16px]" aria-hidden>arrow_forward</span></span>
            </Link>
            </div>
          )}
      </div>

      <div className="relative mt-3 grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-x-5 gap-y-1 border-t border-white/[0.07] pt-3 text-[12px] text-gray-400">
        {meta.map(m => (
          <span key={m.icon} className={`${m.icon === 'layers' ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5`}>
            <span className="material-icons-round text-[15px] text-gray-500" aria-hidden>{m.icon}</span>
            {m.t}
          </span>
        ))}
        <span className={`sm:ml-auto inline-flex items-center gap-1 ${man.coverage.complete ? 'text-emerald-300/90' : 'text-amber-200'}`}>
          <span className="material-icons-round text-[15px]" aria-hidden>{!loadedAll ? 'autorenew' : man.coverage.complete ? 'verified' : 'report'}</span>
          {!loadedAll ? T('กำลังโหลด', 'Loading') : man.coverage.complete ? T('ข้อมูลครบตามที่ตรวจได้', 'Complete for the readable range') : T(`มีช่องว่างข้อมูล ${man.coverage.gaps} จุด`, `${man.coverage.gaps} coverage gaps`)}
        </span>
      </div>
    </section>
  )
}

// ── แถบตัวกรอง ──
// ── ตัวกรอง — ทุกตัวเลือกเห็นครบในหน้าเดียว (ตัดบรรทัด ไม่มีแถวเลื่อนข้าง ไม่ติดบนจอ) ──
function FilterBar({ f, update, qInput, setQInput, cats, toggleCat, years, months, raw, setRaw, filtersActive, reset }: {
  f: Filters; update: (p: Partial<Filters>) => void; qInput: string; setQInput: (s: string) => void
  cats: { id: string; n: number; hex: string }[]; toggleCat: (c: string) => void; years: string[]; months: UhManifest['years']
  raw: boolean; setRaw: (b: boolean) => void; filtersActive: boolean; reset: () => void
}) {
  const { T, lang } = useLanguage()
  const { play } = useSound()
  const TIMES: [TimePreset, string][] = [
    ['all', T('ทั้งหมด', 'All')], ['latest', T('ล่าสุด', 'Latest')], ['30d', T('30 วัน', '30 days')],
    ['3m', T('3 เดือน', '3 months')], ['1y', T('1 ปี', '1 year')], ['custom', T('กำหนดเอง', 'Custom')],
  ]
  const yearOn = f.time === 'month' && f.year ? f.year : ''
  const preset = yearOn ? null : f.time === 'month' ? 'all' : f.time
  const chip = (on: boolean) => `inline-flex items-center gap-1 rounded-lg px-2.5 h-8 text-[12.5px] ring-1 transition-colors ${on ? 'bg-emerald-500/25 text-white ring-emerald-300/60' : 'bg-[#221840] text-gray-200 ring-white/[0.08] hover:bg-[#2d2152]'}`
  const tap = (p: Partial<Filters>) => { play(SFX.select); update(p) }
  const yLabel = (y: string) => (lang === 'th' ? String(Number(y) + 543) : y)
  const timeVal = yearOn ? T(`ปี ${yLabel(yearOn)}`, `Year ${yearOn}`) : (TIMES.find(([v]) => v === preset)?.[1] ?? '')
  const yearVal = yearOn ? `${yLabel(yearOn)}${f.month ? ` · ${fmtMonth(`${yearOn}-${f.month.padStart(2, '0')}`, lang, 'short').replace(/\s*\d{4}$/, '')}` : ''}` : T('ทุกปี', 'All years')
  const catVal = !f.cats.size ? T('ทุกหมวด', 'All') : f.cats.size <= 2 ? [...f.cats].map(c => catLabel(c)).join(', ') : T(`${f.cats.size} หมวด`, `${f.cats.size} categories`)
  return (
    <section className="rounded-2xl bg-[#170f2c] p-3 ring-1 ring-white/10 space-y-3">
      <label className="relative block">
        <span className="sr-only">{T('ค้นหา', 'Search')}</span>
        <span className="material-icons-round pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-gray-400" aria-hidden>search</span>
        <input value={qInput} onChange={e => setQInput(e.target.value)} type="search"
          placeholder={T('ค้นหาเรนเจอร์ สกิล เกียร์ ด่าน หรือชื่อไฟล์', 'Search rangers, skills, gear, stages or files')}
          className="w-full rounded-xl bg-[#0f0920] pl-10 pr-3 h-11 text-[14.5px] text-white placeholder:text-gray-500 ring-1 ring-white/10 outline-none focus:ring-emerald-300/60" />
      </label>

      <Group icon="schedule" label={T('ช่วงเวลา', 'Time')} value={timeVal} active={preset !== 'all'}>
        <div className="flex flex-wrap gap-1.5">
          {TIMES.map(([v, l]) => (
            <button key={v} aria-pressed={preset === v} className={chip(preset === v)} onClick={() => tap({ time: v, year: '', month: '', date: '' })}>{l}</button>
          ))}
        </div>
        {f.time === 'custom' && (
          <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
            <input type="date" value={f.from} onChange={e => update({ from: e.target.value })} aria-label={T('ตั้งแต่', 'From')} className="rounded-lg bg-[#0f0920] px-2 h-9 text-white ring-1 ring-white/10 [color-scheme:dark]" />
            <span className="text-gray-400">–</span>
            <input type="date" value={f.to} onChange={e => update({ to: e.target.value })} aria-label={T('ถึง', 'To')} className="rounded-lg bg-[#0f0920] px-2 h-9 text-white ring-1 ring-white/10 [color-scheme:dark]" />
          </div>
        )}
      </Group>

      <Group icon="event" label={T(`ปี (${years.length} ปี)`, `Year (${years.length})`)} value={yearVal} active={!!yearOn}>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 lg:grid-cols-[repeat(14,minmax(0,1fr))]">
          {years.map(y => (
            <button key={y} aria-pressed={yearOn === y} onClick={() => tap(yearOn === y ? { time: 'all', year: '', month: '', date: '' } : { time: 'month', year: y, month: '', date: '' })}
              className={`${chip(yearOn === y)} !h-auto !px-1 flex-col justify-center py-1`}>
              <span className="text-[13px] font-bold leading-tight tabular-nums">{lang === 'th' ? Number(y) + 543 : y}</span>
              <span className="text-[10.5px] leading-tight text-gray-400 tabular-nums">{fmtNum(months[y]?.updates ?? 0, lang)}</span>
            </button>
          ))}
        </div>
        {yearOn && (
          <>
          <p className="pt-1 text-[12px] font-semibold text-gray-300">{T(`เดือนของปี ${Number(yearOn) + 543}`, `Months of ${yearOn}`)}</p>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
            {Array.from({ length: 12 }, (_, i) => {
              const ym = `${yearOn}-${String(i + 1).padStart(2, '0')}`
              const c = months[yearOn]?.months[ym] ?? 0
              const on = f.month === String(i + 1)
              return (
                <button key={ym} disabled={!c} aria-pressed={on} onClick={() => tap({ month: on ? '' : String(i + 1), date: '' })}
                  className={`${chip(on)} !h-auto !px-1 flex-col justify-center py-1 disabled:opacity-30 disabled:cursor-default`}>
                  <span className="text-[12px] font-semibold leading-tight">{fmtMonth(ym, lang, 'short').replace(/\s*\d{4}$/, '')}</span>
                  <span className="text-[10.5px] leading-tight text-gray-400 tabular-nums">{c || '–'}</span>
                </button>
              )
            })}
          </div>
          </>
        )}
      </Group>

      <Group icon="category" label={T('หมวด', 'Category')} value={catVal} active={f.cats.size > 0}>
        <div className="flex flex-wrap gap-1.5">
          <button aria-pressed={!f.cats.size} className={chip(!f.cats.size)} onClick={() => tap({ cats: new Set() })}>{T('ทุกหมวด', 'All')}</button>
          {cats.map(c => {
            const on = f.cats.has(c.id)
            return (
              <button key={c.id} onClick={() => { play(SFX.select); toggleCat(c.id) }} aria-pressed={on} className={chip(on)}>
                <span className="material-icons-round text-[15px]" style={{ color: c.hex }} aria-hidden>{catOf(c.id).icon}</span>
                {catLabel(c.id)} <span className="text-gray-400 tabular-nums">{fmtNum(c.n, lang)}</span>
              </button>
            )
          })}
        </div>
      </Group>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3 text-[12.5px]">
        {f.ranger && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2a1f4a] pl-0.5 pr-1.5 h-8 ring-1 ring-white/15">
            <RangerFace id={f.ranger} size={26} /><RangerName id={f.ranger} />
            <button onClick={() => update({ ranger: '' })} aria-label={T('ล้างเรนเจอร์', 'Clear ranger')} className="material-icons-round text-[16px] text-gray-400 hover:text-white">close</button>
          </span>
        )}
        <Toggle on={f.tech} set={v => update({ tech: v })} label={T('รวมการเปลี่ยนแปลงทางเทคนิค', 'Include technical changes')}
          title={T('เช่น วันที่แก้ไขในตาราง ไฟล์เปลี่ยนชื่อ โครงสร้างตาราง', 'e.g. table timestamps, renamed files, schema')} />
        <Toggle on={raw} set={setRaw} label={T('ชื่อฟิลด์ดิบ', 'Raw field names')} />
        {filtersActive && (
          <button onClick={reset} className="ml-auto inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 h-8 text-rose-100 ring-1 ring-rose-300/40 hover:bg-rose-500/30">
            <span className="material-icons-round text-[15px]" aria-hidden>filter_alt_off</span>{T('ล้างตัวกรอง', 'Clear filters')}
          </button>
        )}
      </div>
    </section>
  )
}

/** กลุ่มตัวกรอง: มือถือ = ดรอปดาวน์กดเปิด/ปิด (แสดงค่าที่เลือกอยู่) · จอ sm+ = เปิดตลอด */
function Group({ icon, label, value, active, children }: { icon: string; label: string; value: string; active: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const { play } = useSound()
  return (
    <div className="space-y-1.5">
      <button type="button" aria-expanded={open} onClick={() => { play(SFX.select); setOpen(o => !o) }}
        className={`flex w-full items-center gap-1.5 rounded-xl px-3 h-11 text-left ring-1 sm:hidden ${active ? 'bg-emerald-500/15 ring-emerald-300/40' : 'bg-[#221840] ring-white/[0.08]'}`}>
        <span className="material-icons-round text-[18px] text-gray-400" aria-hidden>{icon}</span>
        <span className="text-[13px] font-semibold text-gray-300">{label}</span>
        <span className={`ml-auto min-w-0 truncate text-[13px] ${active ? 'font-bold text-emerald-200' : 'text-white'}`}>{value}</span>
        <span className={`material-icons-round text-[20px] text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>expand_more</span>
      </button>
      <p className="hidden items-center gap-1 text-[12px] font-semibold text-gray-300 sm:flex">
        <span className="material-icons-round text-[16px] text-gray-400" aria-hidden>{icon}</span>{label}
      </p>
      <div className={`${open ? 'block' : 'hidden'} space-y-1.5 sm:block`}>{children}</div>
    </div>
  )
}

function Toggle({ on, set, label, title }: { on: boolean; set: (v: boolean) => void; label: string; title?: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} title={title}
      className={`inline-flex items-center gap-2 rounded-full pl-1 pr-3 h-8 ring-1 transition-colors ${on ? 'bg-emerald-500/20 text-white ring-emerald-300/50' : 'bg-[#221840] text-gray-200 ring-white/[0.08] hover:bg-[#2d2152]'}`}>
      <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? 'bg-emerald-400' : 'bg-white/20'}`} aria-hidden>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  )
}

function RangerName({ id }: { id: string }) {
  const tRanger = useTRanger()
  return <span className="text-white">{tRanger(id, id)}</span>
}

