'use client'

// ====================================================
// การ์ดอัปเดตหนึ่งชุดในไทม์ไลน์ — พับ: วันที่ · id · แหล่ง · จำนวนต่อชนิด · หมวด · หน้าเรนเจอร์
//   กาง: โหลด patches/<ปี>/<id>.json → การ์ดต่อเรนเจอร์ (ค่าก่อน→หลัง, เทียบสกิล) + รายการอื่นแยกหมวด
// ====================================================

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { SFX, useSound } from '@/contexts/SoundContext'
import type { UhKind, UhRangerKind, UhRecord, UhUpdate } from '@/lib/updateHistoryTypes'
import { UH_KINDS } from '@/lib/updateHistoryTypes'
import { KIND_STYLE, catLabel, catOf, fmtDate, kindLabel, loadPatch } from '@/lib/updateHistory'
import { CatChip, KindBadge, RangerFace, RecordRow } from './UhParts'
import { RangerChangeCard } from './RangerChangeCard'
import type { Filters, UpdateEval } from './page'

const fmtTime = (ms: number, lang: string) => new Date(ms).toLocaleTimeString(lang === 'th' ? 'th-TH' : lang, { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })


const combineKinds = (ks: UhKind[]): UhRangerKind => {
  const s = new Set(ks.filter(k => k !== 'technical'))
  if (s.has('buff') && s.has('nerf')) return 'mixed'
  for (const k of ['new', 'removed', 'buff', 'nerf', 'adjust', 'resource'] as const) if (s.has(k)) return k
  return 'technical'
}

/** กรองรายการตามตัวกรองของหน้า */
export function recordPasses(r: UhRecord, f: Filters): boolean {
  if (r.kind === 'technical' && !f.tech) return false
  if (r.kind !== 'technical' && f.kinds.size && !f.kinds.has(r.kind)) return false
  if (f.cats.size && !f.cats.has(r.cat)) return false
  if (f.ranger && !r.rangers.includes(f.ranger)) return false
  return true
}

export default function UpdateCard({ u, e, f, raw, highlight, open, onOpen }: {
  u: UhUpdate; e: UpdateEval; f: Filters; raw: boolean; highlight: boolean; open: boolean
  onOpen: (id: string, open: boolean) => void
}) {
  const { T, lang } = useLanguage()
  const { play } = useSound()
  const ref = useRef<HTMLElement>(null)
  const [recs, setRecs] = useState<UhRecord[] | null>(null)
  const [err, setErr] = useState(false)
  const src = false

  useEffect(() => {
    if (!open || recs) return
    loadPatch(u.id).then(p => setRecs(p.records)).catch(() => setErr(true))
  }, [open, recs, u.id])

  const toggle = () => {
    play(SFX.select)
    const top = ref.current?.getBoundingClientRect().top ?? 0
    onOpen(u.id, !open)
    // การ์ดอื่นที่อยู่ด้านบนพับ → หน้าเลื่อน · ชดเชยให้การ์ดที่กดอยู่ที่เดิม (หลังแอนิเมชันพับ 300ms)
    if (!open) for (const ms of [60, 180, 340]) setTimeout(() => {
      const now = ref.current?.getBoundingClientRect().top
      if (now !== undefined && Math.abs(now - top) > 2) window.scrollBy(0, now - top)
    }, ms)
  }
  const shown = useMemo(() => (recs ?? []).filter(r => recordPasses(r, f)), [recs, f])

  // รายการที่เกี่ยวกับเรนเจอร์ (ไม่ใช่ทรัพยากร/ข้อความ) → จัดกลุ่มต่อเรนเจอร์ · ที่เหลือ → ต่อหมวด
  const { byRanger, byCat } = useMemo(() => {
    const byRanger = new Map<string, UhRecord[]>()
    const byCat = new Map<string, UhRecord[]>()
    const rangerTables = new Set(['unit', 'unit_reinforce_rate', 'skill', 'ability', 'awake_ability_group', 'tlnt', 'tlnt_grp', 'potential_stat_group', 'leonard_soul_info', 'new_spcl_unit', 'unit_evln_mtrl'])
    for (const r of shown) {
      if (r.rangers.length && rangerTables.has(r.table) && r.rangers.length <= 12 && (r.cat === 'rangers' || r.cat === 'ranger_stats' || r.cat === 'skills' || r.cat === 'abilities' || r.cat === 'talent' || r.cat === 'materials')) {
        // สกิลที่ใช้ร่วมกันหลายร่าง: เก็บรายการเดียว แสดงที่เรนเจอร์ตัวแรก + บอกว่ามีผลกับตัวอื่นด้วย
        const owner = f.ranger && r.rangers.includes(f.ranger) ? f.ranger : r.rangers[0]
        const a = byRanger.get(owner) ?? []
        a.push(r)
        byRanger.set(owner, a)
      } else {
        const a = byCat.get(r.cat) ?? []
        a.push(r)
        byCat.set(r.cat, a)
      }
    }
    return { byRanger, byCat }
  }, [shown, f.ranger])

  const kinds = UH_KINDS.filter(k => (e.k[k] ?? 0) > 0)
  const cats = Object.entries(u.c).map(([c, kc]) => [c, Object.entries(kc).reduce((a, [k, v]) => a + (k === 'technical' && !f.tech ? 0 : (v ?? 0)), 0)] as const)
    .filter(([c, n]) => n > 0 && (!f.cats.size || f.cats.has(c))).sort((a, b) => b[1] - a[1])
  const faces = Object.entries(e.r).slice(0, 12)
  return (
    <article ref={ref} id={`upd-${u.id}`} className={`uh-upd scroll-mt-40 relative rounded-2xl ring-1 transition-colors bg-gradient-to-br ${open ? 'from-[#2c1d55] via-[#22174a] to-[#1a1f42] ring-emerald-300/30' : highlight ? 'from-[#2a1b52] via-[#211646] to-[#1a1f42] ring-emerald-300/50' : 'from-[#271a4d] via-[#1f1542] to-[#1b1a40] ring-white/[0.12] hover:ring-white/25'}`}>
      <span aria-hidden className={`uh-node absolute -left-[19px] sm:-left-[23px] top-6 h-3 w-3 rounded-full ring-4 ring-[#120b2c] ${u.stamp ? 'bg-violet-400' : kinds.includes('nerf') && kinds.includes('buff') ? 'bg-orange-300' : kinds[0] ? KIND_STYLE[kinds[0]].dot : 'bg-gray-400'}`} />
      {/* หัวการ์ด: ซ้าย = วันที่ + ที่มา · ขวา = ชนิด / หมวด / เรนเจอร์ · ทั้งแถบกดพับ/กางได้ (รูปเรนเจอร์กด = ป๊อปอัป) */}
      <div role="button" tabIndex={0} aria-expanded={open} onClick={toggle}
        onKeyDown={ev => { if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); toggle() } }}
        className="grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-2.5 p-3.5 sm:grid-cols-[190px_1fr_auto] sm:p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/60 rounded-2xl">
        <div className="min-w-0">
          <p className="font-line text-[19px] sm:text-[21px] leading-tight text-white">{fmtDate(u.start, lang)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-gray-400">
            <span className="tabular-nums">{fmtTime(u.start, lang)}</span>
            <span aria-hidden className="text-gray-600">·</span>
            <span className={`inline-flex items-center gap-1 ${u.stamp ? 'text-violet-200/90' : 'text-emerald-200/90'}`}>
              <span className="material-icons-round text-[15px]" aria-hidden>{u.stamp ? 'folder_zip' : 'storage'}</span>
              {u.stamp ? T('ไฟล์ทรัพยากร', 'Resource files') : T(`ข้อมูลเกม ${Object.keys(u.tables).length} ตาราง`, `${Object.keys(u.tables).length} data tables`)}
            </span>
          </p>
        </div>
        <span className="material-icons-round col-start-2 row-start-1 self-start text-[26px] text-gray-400 transition-transform duration-300 sm:col-start-3"
          style={{ transform: open ? 'rotate(180deg)' : undefined }} aria-hidden>expand_more</span>
        <div className="col-span-2 min-w-0 space-y-2.5 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          <div className="flex flex-wrap gap-1.5">
            {kinds.map(k => <KindBadge key={k} kind={k} count={e.k[k]} />)}
            {f.tech && (e.k.technical ?? 0) > 0 && <KindBadge kind="technical" count={e.k.technical} />}
          </div>
          {cats.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {cats.slice(0, 8).map(([c, n]) => <CatChip key={c} cat={c} n={n} />)}
              {cats.length > 8 && <span className="self-center text-[12px] text-gray-500">+{cats.length - 8}</span>}
            </div>
          )}
          {faces.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {faces.map(([g, k]) => <RangerFace key={g} id={g} size={46} kind={k} />)}
              {Object.keys(e.r).length > faces.length && <span className="ml-1 text-[13px] text-gray-400">+{Object.keys(e.r).length - faces.length}</span>}
            </div>
          )}
        </div>
      </div>

      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          {open && (
            <div className="border-t border-white/10 p-3 sm:p-4 space-y-3">
              {!recs && !err && <div className="space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-16 rounded-xl it-skel" />)}</div>}
              {err && <p className="text-[13px] text-rose-200">{T('โหลดรายละเอียดไม่สำเร็จ', 'Could not load the details')}</p>}
              {recs && shown.length === 0 && <p className="text-[13px] text-gray-400">{T('ไม่มีรายการที่ตรงกับตัวกรอง', 'No entries match the filters')}</p>}
              {[...byRanger.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([g, rs]) => (
                <RangerChangeCard key={g} id={g} recs={rs} all={recs ?? undefined} date={u.start} raw={raw} showSource={src} kind={combineKinds(rs.map(r => r.kind))} />
              ))}
              {[...byCat.entries()].sort((a, b) => b[1].length - a[1].length).map(([c, rs]) => <CatGroup key={c} cat={c} recs={rs} raw={raw} src={src} />)}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

function CatGroup({ cat, recs, raw, src }: { cat: string; recs: UhRecord[]; raw: boolean; src: boolean }) {
  const { T } = useLanguage()
  const [n, setN] = useState(20)
  const [open, setOpen] = useState(false)
  const c = catOf(cat)
  return (
    <section className="rounded-xl bg-[#160d2a] ring-1 ring-white/[0.07]">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex w-full items-center gap-2.5 px-3.5 py-3 text-left">
        <span className="material-icons-round text-[20px]" style={{ color: c.hex }} aria-hidden>{c.icon}</span>
        <span className="font-bold text-[15px] text-white">{catLabel(cat)}</span>
        <span className="rounded-full bg-[#281d47] px-2 text-[12.5px] leading-[22px] text-gray-300 tabular-nums">{recs.length}</span>
        <span className="material-icons-round ml-auto text-[24px] text-gray-500 transition-transform" style={{ transform: open ? 'rotate(180deg)' : undefined }} aria-hidden>expand_more</span>
      </button>
      {open && (
        <ul className="space-y-2 px-2.5 pb-2.5">
          {recs.slice(0, n).map(r => <RecordRow key={r.id} rec={r} raw={raw} showSource={src} />)}
          {recs.length > n && (
            <li><button onClick={() => setN(x => x + 40)} className="w-full rounded-lg bg-[#231840] py-1.5 text-[12.5px] text-gray-300 hover:bg-white/10">
              {T(`แสดงเพิ่ม (เหลือ ${recs.length - n})`, `Show more (${recs.length - n} left)`)}
            </button></li>
          )}
        </ul>
      )}
    </section>
  )
}
