'use client'

// ====================================================
// RangerModal — รายชื่อเรนเจอร์ (โหลด /api/advent-stage/rangers ตอนเปิดครั้งแรก)
//   counter = เรนเจอร์ที่มีความสามารถต้านทานผลลัพธ์ขัดขวางของด่าน (unit.abilityCode / abilityCode2)
//   hyper   = เรนเจอร์ที่ใช้เรนเจอร์จุติตัวนี้เป็นวัสดุอัพเกรดขั้นไฮเปอร์ (unit_evln_mtrl) + จำนวนที่ใช้
//   กดเรนเจอร์ → popup รายละเอียดเรนเจอร์ (GachaRangerDetailPopup) ซ้อนบนรายชื่อ
//   เลเยอร์: popup รายละเอียดเป็นพี่น้องถัดจากฉากหลังของรายชื่อ (ไม่ใช่ลูก) → อยู่บนสุดเสมอ และคลิกใน popup ไม่ทะลุไปปิดรายชื่อ
//            Esc ตอนเปิดรายละเอียด = ปิดแค่รายละเอียด (รายชื่อไม่ฟัง Esc ช่วงนั้น)
// ====================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import type { AdventRangers } from '@/lib/adventStage'
import type { TIcon } from '@/lib/infinityTower'
import GachaRangerDetailPopup from '@/components/GachaRangerDetailPopup'
import { GameIcon } from '../infinity-tower/atlas'
import { ELEMENT_ICON, thumbOf, tx, type L, type Tfn } from '../main-stage/StageParts'
import { Stars } from '../special-stage/DropCards'
import { SFX } from '@/contexts/SoundContext'
import { makeRangerMatcher, useRangerNames } from '@/lib/rangerSearch'

export type RangerList = { kind: 'counter'; code: string } | { kind: 'hyper'; unit: string }

/** สีการ์ดตามธาตุ (คีย์ = ชื่อไฟล์ el-<x>.png) */
const EL_TONE: Record<string, string> = {
  fire: 'from-orange-500/25 ring-orange-300/25 hover:ring-orange-300/60',
  water: 'from-sky-500/25 ring-sky-300/25 hover:ring-sky-300/60',
  wood: 'from-lime-500/25 ring-lime-300/25 hover:ring-lime-300/60',
  light: 'from-yellow-400/25 ring-yellow-200/25 hover:ring-yellow-200/60',
  dark: 'from-violet-500/30 ring-violet-300/25 hover:ring-violet-300/60',
}
const EL_ORDER = ['fire', 'water', 'wood', 'light', 'dark']

export default function RangerModal({ list, data, title, icon, note, lang, T, onClose }: {
  list: RangerList; data: AdventRangers | null; title: string; icon: TIcon | null; note?: string
  lang: L; T: Tfn; onClose: () => void
}) {
  const [q, setQ] = useState('')
  const names = useRangerNames(!!q.trim())
  const [el, setEl] = useState<string | null>(null)
  const [detail, setDetail] = useState<{ code: string; name: string } | null>(null)
  const detailOpen = useRef(false)
  detailOpen.current = !!detail

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !detailOpen.current) onClose() }
    addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const hyper = list.kind === 'hyper'
  const base = useMemo(() => {
    if (!data) return null
    return list.kind === 'counter'
      ? (data.counters[list.code] ?? []).map(r => ({ code: r.code, tag: r.hyper ? T('อัพสูงสุด', 'Max evo') : null }))
      : (data.hyper[list.unit] ?? []).map(r => ({ code: r.code, tag: `×${r.count}` }))
  }, [data, list, T])
  const elOf = (code: string) => ELEMENT_ICON[data?.rangers[code]?.element ?? ''] ?? ''
  const elCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const r of base ?? []) { const e = elOf(r.code); if (e) m[e] = (m[e] ?? 0) + 1 }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base])
  const rows = useMemo(() => {
    if (!base || !data) return null
    const match = makeRangerMatcher(q, names)
    return base.filter(r => {
      if (el && elOf(r.code) !== el) return false
      if (!match) return true
      const n = data.rangers[r.code]?.name
      return match(r.code, ...Object.values(n ?? {}))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, data, q, el, names])

  const banner = hyper
    ? 'from-pink-500/30 via-amber-500/15 to-transparent'
    : 'from-emerald-500/30 via-teal-500/10 to-transparent'

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}
          className="relative flex max-h-[90vh] w-full sm:max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#160d24] shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
          {/* ── หัว: แถบไล่สี + ไอคอนใหญ่เรืองแสง ── */}
          <div className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${banner}`}>
            <span aria-hidden className="sm:hidden mx-auto mt-2 block h-1 w-10 rounded-full bg-white/25" />
            <span aria-hidden className={`pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full blur-3xl ${hyper ? 'bg-pink-400/25' : 'bg-emerald-400/25'}`} />
            <div className="relative flex items-center gap-3 px-3.5 sm:px-5 pt-2.5 sm:pt-4 pb-3">
              {icon && (
                <span className={`relative shrink-0 flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black/35 ring-1 ${hyper ? 'ring-pink-300/40' : 'ring-emerald-300/40'} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`}>
                  <span aria-hidden className={`pointer-events-none absolute inset-2 rounded-full blur-lg ${hyper ? 'bg-amber-300/30' : 'bg-emerald-300/30'}`} />
                  <GameIcon icon={icon} className="relative w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_3px_5px_rgba(0,0,0,0.6)]" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className={`flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-[0.12em] ${hyper ? 'text-pink-200/85' : 'text-emerald-200/85'}`}>
                  <span className="material-icons-round text-[14px]">{hyper ? 'upgrade' : 'shield'}</span>
                  {hyper ? T('ใช้เป็นวัสดุอัพไฮเปอร์', 'Hyper evolution material') : T('ความสามารถต้านทาน', 'Counter ability')}
                </p>
                <p className="font-[family-name:var(--font-line)] text-[17px] sm:text-[20px] leading-tight text-white">{title}</p>
                {note && <p className="mt-0.5 text-[11.5px] leading-snug text-white/60 line-clamp-2">{note}</p>}
              </div>
              <button data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')}
                className="shrink-0 self-start flex items-center justify-center w-9 h-9 rounded-full bg-black/30 text-gray-200 ring-1 ring-white/10 hover:bg-white/15 hover:text-white">
                <span className="material-icons-round text-[20px]">close</span>
              </button>
            </div>
          </div>

          {/* ── ค้นหา + กรองธาตุ ── */}
          <div className="shrink-0 border-y border-white/[0.07] bg-black/20 px-3.5 sm:px-5 py-2.5 space-y-2">
            <label className="flex items-center gap-2 rounded-xl bg-black/35 px-3 h-10 ring-1 ring-white/10 focus-within:ring-sky-400/50">
              <span className="material-icons-round text-[20px] text-gray-400">search</span>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder={T('ค้นหาชื่อเรนเจอร์', 'Search rangers')}
                className="min-w-0 flex-1 bg-transparent text-[14px] text-white placeholder:text-gray-500 outline-none" />
              {q && <button onClick={() => setQ('')} aria-label={T('ล้าง', 'Clear')} className="material-icons-round text-[18px] text-gray-400 hover:text-white">cancel</button>}
            </label>
            {base && (
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
                <button onClick={() => setEl(null)} aria-pressed={!el}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 h-7 text-[12px] font-semibold ring-1 transition-colors ${!el ? 'bg-white/90 text-[#1a1028] ring-white' : 'bg-white/[0.05] text-gray-300 ring-white/10 hover:bg-white/10'}`}>
                  {T('ทั้งหมด', 'All')}<span className="tabular-nums opacity-70">{base.length}</span>
                </button>
                {EL_ORDER.filter(e => elCounts[e]).map(e => (
                  <button key={e} onClick={() => setEl(el === e ? null : e)} aria-pressed={el === e} aria-label={e}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full pl-1 pr-2 h-7 text-[12px] font-semibold capitalize ring-1 transition-colors ${el === e ? 'bg-white/90 text-[#1a1028] ring-white' : 'bg-white/[0.05] text-gray-300 ring-white/10 hover:bg-white/10'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/tierlist/el-${e}.png`} alt="" className="w-5 h-5" />
                    <span className="tabular-nums">{elCounts[e]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── รายชื่อ ── */}
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {!data && (
              <ul className="grid grid-cols-3 min-[420px]:grid-cols-4 sm:grid-cols-6 gap-2">
                {Array.from({ length: 12 }, (_, i) => <li key={i} className="aspect-[4/5] rounded-2xl bg-white/[0.05] animate-pulse" />)}
              </ul>
            )}
            {rows && rows.length === 0 && <p className="py-10 text-center text-gray-400">{T('ไม่พบเรนเจอร์', 'No rangers found')}</p>}
            {rows && rows.length > 0 && (
              <ul className="grid grid-cols-3 min-[420px]:grid-cols-4 sm:grid-cols-6 gap-2">
                {rows.map(r => {
                  const u = data!.rangers[r.code]
                  const name = tx(u?.name, lang) || r.code
                  const e = elOf(r.code)
                  return (
                    <li key={r.code}>
                      <button onClick={() => setDetail({ code: r.code, name: u?.name.en || r.code })} title={`${name} · ${r.code}`}
                        className={`group relative flex w-full flex-col items-center rounded-2xl bg-gradient-to-b ${EL_TONE[e] ?? 'from-white/10 ring-white/10 hover:ring-white/40'} to-white/[0.02] px-1 pt-2 pb-1.5 ring-1 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(0,0,0,0.4)] active:scale-[0.97]`}>
                        <span className="relative w-full max-w-[76px] aspect-square">
                          <span aria-hidden className="pointer-events-none absolute inset-x-2 bottom-0 h-2 rounded-[50%] bg-black/40 blur-[2px]" />
                          <GameIcon icon={thumbOf(r.code)} alt={name} className="relative w-full h-full transition-transform duration-150 group-hover:scale-105" />
                          {e && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/tierlist/el-${e}.png`} alt={u?.element} className="absolute -left-1 -top-1 w-[18px] h-[18px] drop-shadow" />
                          )}
                        </span>
                        {r.tag && (
                          <span className={`absolute right-1 top-1 rounded-full px-1.5 text-[10.5px] font-extrabold leading-[18px] shadow ${hyper ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#3a2000]' : 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-[#032b1c]'}`}>{r.tag}</span>
                        )}
                        {u && u.grade > 0 && <span className="mt-0.5"><Stars s={{ set: u.stars, n: u.grade }} /></span>}
                        <span className="mt-0.5 w-full truncate text-center text-[11px] font-semibold leading-tight text-gray-100">{name}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {rows && rows.length > 0 && (
              <p className="mt-3 flex items-center justify-center gap-1 text-[11px] text-gray-500">
                <span className="material-icons-round text-[14px]">touch_app</span>{T('แตะเรนเจอร์เพื่อดูรายละเอียด', 'Tap a ranger for details')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* รายละเอียดเรนเจอร์ — พี่น้องถัดไป (z-50 เท่ากันแต่มาทีหลัง = อยู่บน) */}
      {detail && (
        <GachaRangerDetailPopup rangerId={detail.code} rangerName={detail.name}
          rangerImageUrl={`https://rangers.lerico.net/res/${detail.code}/${detail.code}-thum.png`}
          onClose={() => setDetail(null)} />
      )}
    </>
  )
}
