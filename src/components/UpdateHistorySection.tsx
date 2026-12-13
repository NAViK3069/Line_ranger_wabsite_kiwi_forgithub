'use client'

// ====================================================
// UpdateHistorySection — ประวัติการเปลี่ยนแปลงของเรนเจอร์ตัวนี้ (ท้าย popup รายละเอียดเรนเจอร์)
//   โหลดเมื่อเลื่อนมาเห็นเท่านั้น (IntersectionObserver) → indexes/rangers.json → patch ของอัปเดตที่เกี่ยวข้อง
//   เห็นครั้งแรกในข้อมูล · เปลี่ยนล่าสุด · จำนวนบัฟ/เนิร์ฟ/ปรับ · ไทม์ไลน์ · สลับ "ร่างนี้ / ทั้งสาย" · กราฟค่าพลังตามเวลา
// วันที่ = วันที่ไฟล์ข้อมูลรุ่นนั้นปรากฏ ไม่ใช่วันประกาศอัปเดต
// ====================================================

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '@/lib/staticApi'
import { useLanguage } from '@/contexts/LanguageContext'
import type { UhRangerIndex, UhRangerKind, UhRecord, UhManifest } from '@/lib/updateHistoryTypes'
import { KIND_STYLE, fieldLabel, fmtDate, fmtNum, kindLabel, loadManifest, loadPatch, loadRangerIndex } from '@/lib/updateHistory'
import { KindBadge, RecordRow } from '@/app/update-history/UhParts'
import { useTRanger } from '@/app/update-history/RangerTile'

const MAX_PATCHES = 40
const evoCache = new Map<string, string[]>()

function useVisible<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (seen || !ref.current) return
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) setSeen(true) }, { rootMargin: '200px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

export default function UpdateHistorySection({ rangerId }: { rangerId: string }) {
  const { T, lang } = useLanguage()
  const tRanger = useTRanger()
  const [ref, seen] = useVisible<HTMLElement>()
  const [idx, setIdx] = useState<UhRangerIndex | null>(null)
  const [man, setMan] = useState<UhManifest | null>(null)
  const [failed, setFailed] = useState(false)
  const [line, setLine] = useState(false)
  const [forms, setForms] = useState<string[]>([rangerId])
  const [patches, setPatches] = useState<Record<string, UhRecord[]>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [raw, setRaw] = useState(false)

  useEffect(() => {
    if (!seen) return
    Promise.all([loadRangerIndex(), loadManifest()]).then(([i, m]) => { setIdx(i); setMan(m) }).catch(() => setFailed(true))
  }, [seen])

  useEffect(() => {
    setOpen(null); setLine(false)
    if (!seen) return
    const c = evoCache.get(rangerId)
    if (c) { setForms(c); return }
    apiFetch(`/api/ranger/evolve/${encodeURIComponent(rangerId)}`).then(r => r.json())
      .then((d: { chain?: { id: string }[] }) => {
        const ids = Array.isArray(d.chain) && d.chain.length ? d.chain.map(e => e.id) : [rangerId]
        for (const id of ids) evoCache.set(id, ids)
        setForms(ids)
      })
      .catch(() => setForms([rangerId]))
  }, [rangerId, seen])

  const ids = useMemo(() => (line ? forms : [rangerId]), [line, forms, rangerId])
  const entries = useMemo(() => {
    if (!idx) return []
    const m = new Map<string, { u: string; kinds: Map<string, UhRangerKind>; n: number }>()
    for (const id of ids) for (const [u, k, n] of idx[id]?.u ?? []) {
      const e = m.get(u) ?? { u, kinds: new Map(), n: 0 }
      e.kinds.set(id, k); e.n += n
      m.set(u, e)
    }
    return [...m.values()].sort((a, b) => (a.u < b.u ? 1 : -1))
  }, [idx, ids])

  const first = useMemo(() => {
    if (!idx) return null
    const fs = ids.map(id => idx[id]?.first).filter((x): x is number => typeof x === 'number')
    return fs.length ? Math.min(...fs) : null
  }, [idx, ids])

  const counts = useMemo(() => {
    const c = { buff: 0, nerf: 0, adjust: 0 }
    for (const e of entries) for (const k of new Set(e.kinds.values())) {
      if (k === 'buff' || k === 'mixed') c.buff++
      if (k === 'nerf' || k === 'mixed') c.nerf++
      if (k === 'adjust') c.adjust++
    }
    return c
  }, [entries])

  // patch ของอัปเดตที่เกี่ยวข้อง (ล่าสุดก่อน, จำกัดจำนวน) — ใช้ทั้งกราฟและรายละเอียด
  useEffect(() => {
    const want = entries.slice(0, MAX_PATCHES).map(e => e.u).filter(u => !(u in patches))
    if (!want.length) return
    let alive = true
    ;(async () => {
      for (let i = 0; i < want.length; i += 4) {
        const got = await Promise.all(want.slice(i, i + 4).map(u => loadPatch(u).then(p => [u, p.records] as const).catch(() => [u, []] as const)))
        if (!alive) return
        setPatches(prev => { const n = { ...prev }; for (const [u, r] of got) n[u] = [...r]; return n })
      }
    })()
    return () => { alive = false }
  }, [entries, patches])

  const statSeries = useMemo(() => {
    const m = new Map<string, { ts: number; v: number }[]>()
    for (const recs of Object.values(patches)) for (const r of recs) {
      if (r.table !== 'unit' || r.op !== 'mod' || r.entity !== rangerId || !r.field) continue
      if (typeof r.before !== 'number' || typeof r.after !== 'number') continue
      const l = m.get(r.field) ?? []
      l.push({ ts: r.ts, v: r.after })
      if (!l.some(p => p.ts < r.ts)) l.push({ ts: r.ts - 1, v: r.before })
      m.set(r.field, l)
    }
    return [...m.entries()].map(([f, l]) => [f, l.sort((a, b) => a.ts - b.ts)] as const).filter(([, l]) => l.length >= 2).slice(0, 6)
  }, [patches, rangerId])

  const latest = entries[0]
  const latestTs = latest ? Object.values(patches[latest.u] ?? []).find(r => ids.some(id => r.rangers.includes(id)))?.ts : undefined

  return (
    <section ref={ref} className="uh-root lr-detail-zone mt-3 px-1 sm:px-2">
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 h-px bg-emerald-400/30"></div>
        <span className="text-emerald-300 font-bold text-xs tracking-wider">{T('ประวัติอัปเดต', 'Update History')}</span>
        <div className="flex-1 h-px bg-emerald-400/30"></div>
      </div>

      {!seen || (!idx && !failed) ? <div className="h-24 rounded-xl it-skel" /> : failed ? (
        <p className="text-center text-[12.5px] text-gray-500">{T('โหลดประวัติไม่สำเร็จ', 'Could not load history')}</p>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            {forms.length > 1 && (
              <div className="inline-flex rounded-lg bg-white/5 p-0.5 ring-1 ring-white/10" role="group">
                {[[false, T('ร่างนี้', 'This form')], [true, T(`ทั้งสาย (${forms.length} ร่าง)`, `Whole line (${forms.length} forms)`)]].map(([v, l]) => (
                  <button key={String(v)} onClick={() => { setLine(v as boolean); setOpen(null) }} aria-pressed={line === v}
                    className={`rounded-md px-2.5 h-7 ${line === v ? 'bg-emerald-400/25 text-emerald-50' : 'text-gray-300 hover:text-white'}`}>{l as string}</button>
                ))}
              </div>
            )}
            <Link href={`/update-history?ranger=${rangerId}`} className="ml-auto inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200">
              {T('ดูในหน้าประวัติอัปเดต', 'Open in Update History')}<span className="material-icons-round text-[15px]" aria-hidden>open_in_new</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            <Fact l={T('เห็นครั้งแรกในข้อมูล', 'First seen in data')} v={first ? fmtDate(first, lang) : man?.dbCoverageStart ? T(`ก่อน ${fmtDate(man.dbCoverageStart, lang)}`, `Before ${fmtDate(man.dbCoverageStart, lang)}`) : '—'} />
            <Fact l={T('เปลี่ยนล่าสุด', 'Last change')} v={latestTs ? fmtDate(latestTs, lang) : latest ? latest.u.slice(1, 9).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3') : '—'} />
            {(['buff', 'nerf', 'adjust'] as const).map(k => (
              <Fact key={k} l={kindLabel(k)} v={fmtNum(counts[k], lang)} cls={KIND_STYLE[k].text} icon={KIND_STYLE[k].icon} />
            ))}
          </div>

          {statSeries.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {statSeries.map(([f, l]) => <Spark key={f} label={fieldLabel(f, raw)} pts={l} from={man?.dbCoverageStart ?? l[0].ts} to={man?.latestUpdate?.start ?? l.at(-1)!.ts} />)}
            </div>
          )}

          {entries.length === 0 ? (
            <p className="rounded-xl bg-white/[0.03] p-3 text-center text-[12.5px] text-gray-400">{T('ยังไม่พบการเปลี่ยนแปลงในช่วงข้อมูลที่บันทึกไว้', 'No changes found in the recorded range')}</p>
          ) : (
            <ol className="relative space-y-1.5 pl-4">
              <span aria-hidden className="uh-line absolute left-[5px] top-1 bottom-1 w-[2px] rounded-full" />
              {entries.map(e => {
                const recs = (patches[e.u] ?? []).filter(r => ids.some(id => r.rangers.includes(id)) && r.kind !== 'technical')
                const ks = [...new Set(e.kinds.values())]
                const isOpen = open === e.u
                return (
                  <li key={e.u} className="relative">
                    <span aria-hidden className="absolute -left-[14px] top-3 h-2 w-2 rounded-full" style={{ background: KIND_STYLE[ks[0]]?.hex ?? '#888' }} />
                    <button onClick={() => setOpen(isOpen ? null : e.u)} aria-expanded={isOpen}
                      className="flex w-full items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-left ring-1 ring-white/5 hover:bg-white/[0.07]">
                      <span className="text-[12px] text-gray-300 tabular-nums">{patches[e.u]?.[0] ? fmtDate(patches[e.u][0].ts, lang) : e.u.slice(1, 9).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}</span>
                      <span className="flex flex-wrap gap-1">{ks.map(k => <KindBadge key={k} kind={k} small />)}</span>
                      {line && <span className="truncate text-[11px] text-gray-500">{[...e.kinds.keys()].map(id => tRanger(id, id)).join(' · ')}</span>}
                      <span className="ml-auto text-[11px] text-gray-500 tabular-nums">{e.n}</span>
                      <span className="material-icons-round text-[18px] text-gray-400" aria-hidden>{isOpen ? 'expand_less' : 'expand_more'}</span>
                    </button>
                    {isOpen && (
                      <div className="mt-1.5 space-y-1.5 pl-1">
                        {!(e.u in patches) ? <div className="h-14 rounded-lg it-skel" /> : recs.length === 0
                          ? <p className="text-[12px] text-gray-500">{T('มีเฉพาะการเปลี่ยนแปลงทางเทคนิค', 'Technical changes only')}</p>
                          : <ul className="space-y-1.5">{recs.slice(0, 30).map(r => <RecordRow key={r.id} rec={r} raw={raw} showSource={false} showRangers={line} />)}</ul>}
                        <div className="flex items-center gap-3 text-[11.5px]">
                          <Link href={`/update-history?u=${e.u}`} className="text-emerald-300 hover:text-emerald-200">{T('ดูอัปเดตนี้ทั้งหมด', 'See the whole update')}</Link>
                          <label className="inline-flex items-center gap-1 text-gray-400"><input type="checkbox" checked={raw} onChange={ev => setRaw(ev.target.checked)} />{T('ชื่อฟิลด์ดิบ', 'Raw field names')}</label>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  )
}

function Fact({ l, v, cls = 'text-gray-400', icon }: { l: string; v: string; cls?: string; icon?: string }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-2.5 py-1.5 ring-1 ring-white/5">
      <span className={`flex items-center gap-1 text-[10.5px] ${cls}`}>{icon && <span className="material-icons-round text-[13px]" aria-hidden>{icon}</span>}{l}</span>
      <span className="block text-[13.5px] font-bold text-white tabular-nums">{v}</span>
    </div>
  )
}

/** เส้นขั้นบันได ค่าพลังตามเวลา (สีเดียว · ชี้ดูค่าได้) */
function Spark({ label, pts: raw, from, to }: { label: string; pts: { ts: number; v: number }[]; from: number; to: number }) {
  const { lang } = useLanguage()
  const [hv, setHv] = useState<number | null>(null)
  const W = 160, H = 40
  // ค่าเดิมเริ่มที่ต้นช่วงข้อมูล · ค่าสุดท้ายลากถึงอัปเดตล่าสุด
  const pts = [{ ts: Math.min(from, raw[0].ts), v: raw[0].v }, ...raw.slice(1), { ts: Math.max(to, raw.at(-1)!.ts), v: raw.at(-1)!.v }]
  const t0 = pts[0].ts, t1 = Math.max(pts.at(-1)!.ts, t0 + 1)
  const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1
  const x = (t: number) => ((t - t0) / (t1 - t0)) * (W - 8) + 4
  const y = (v: number) => H - 5 - ((v - lo) / span) * (H - 10)
  let d = `M${x(pts[0].ts)},${y(pts[0].v)}`
  for (let i = 1; i < pts.length; i++) d += ` H${x(pts[i].ts)} V${y(pts[i].v)}`
  const p = hv !== null ? pts[hv] : pts.at(-2)!
  return (
    <div className="rounded-xl bg-white/[0.04] px-2 py-1.5 ring-1 ring-white/5">
      <div className="flex items-baseline justify-between gap-1 text-[10.5px]">
        <span className="truncate text-gray-400">{label}</span>
        <span className="text-white tabular-nums">{fmtNum(p.v, lang)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }} onMouseLeave={() => setHv(null)}>
        <path d={d} fill="none" stroke="#34d399" strokeWidth={2} strokeLinejoin="round" />
        {pts.map((q, i) => (i === 0 || i === pts.length - 1) ? null : (
          <g key={i} onMouseEnter={() => setHv(i)}>
            <circle cx={x(q.ts)} cy={y(q.v)} r={10} fill="transparent" />
            <circle cx={x(q.ts)} cy={y(q.v)} r={hv === i ? 4 : 2.5} fill="#34d399" stroke="#1a0d2e" strokeWidth={1.5} />
          </g>
        ))}
      </svg>
      <div className="text-[10px] text-gray-500 tabular-nums">{fmtDate(p.ts, lang)}</div>
    </div>
  )
}
