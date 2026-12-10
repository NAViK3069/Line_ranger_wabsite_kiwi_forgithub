'use client'

// ====================================================
// หน้าต่างรายละเอียดวัตถุดิบ 1 ชิ้น (/materials-book?m=<code>)
//   ข้อมูล: /api/materials-book/<code> (โหลดเมื่อเปิด — ไฟล์รวมเบา ไฟล์นี้ละเอียด)
//   ส่วน: หัว (รูป · ชื่อ · ★ · คำอธิบาย) → แปรรูป → ผลิตในแล็บ → ได้จากไหน → ใช้อัพเกรดใคร
//   ไม่แสดงราคาขาย / โอกาสดรอป / น้ำหนักสุ่มในกล่อง (ยังยืนยันความหมายในไฟล์เกมไม่ได้)
// ====================================================

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/staticApi'
import { useSound, SFX } from '@/contexts/SoundContext'
import type { EvoKind, MatListItem, MaterialDetail as Detail, MatSource } from '@/lib/materialsBook'
import { GameIcon } from '@/app/infinity-tower/atlas'
import { SheetIcon } from '@/components/LabSection'
import GachaRangerDetailPopup from '@/components/GachaRangerDetailPopup'
import {
  CAT_LABEL, FALLBACK, fmt, fmtMinutes, GRADE_FRAME, KIND_LABEL, MODE_LABEL, MatImg, MatStars, LabIcon, spotHref, SRC_KIND_LABEL, unitThumb,
  type L, type Tfn,
} from './parts'

const tx = (t: { en: string; th: string } | undefined, lang: L) => (t ? (lang === 'th' ? t.th || t.en : t.en) : '')
const CRYSTALS = ['crystal1', 'crystal2', 'crystal3'] as const
const SPOTS_SHOWN = 12
const USES_SHOWN = 24

function Section({ icon, title, children, aside }: { icon: React.ReactNode; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-3 sm:p-4">
      <h3 className="mb-2.5 flex items-center gap-2 text-[13px] font-bold tracking-wide text-amber-100">
        {typeof icon === 'string' ? <span className="material-icons-round text-[18px] text-amber-300">{icon}</span> : icon}
        <span className="flex-1 min-w-0">{title}</span>
        {aside}
      </h3>
      {children}
    </section>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2 flex gap-1.5 text-[11.5px] leading-snug text-gray-400">
      <span className="material-icons-round text-[14px] text-gray-500 mt-px">info</span>
      <span>{children}</span>
    </p>
  )
}

function UnitImg({ code, size }: { code: string; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={unitThumb(code)} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false}
      className="object-contain shrink-0" style={{ width: size, height: size }}
      onError={e => { const i = e.currentTarget; i.onerror = null; i.src = FALLBACK }} />
  )
}

export default function MaterialDetail({ item, lang, T, onClose }: { item: MatListItem; lang: L; T: Tfn; onClose: () => void }) {
  const { play } = useSound()
  const [data, setData] = useState<Detail | null>(null)
  const [failed, setFailed] = useState(false)
  const [kind, setKind] = useState<EvoKind | null>(null)
  const [showAllUses, setShowAllUses] = useState(false)
  const [openBox, setOpenBox] = useState<string | null>(null)
  const [moreSpots, setMoreSpots] = useState<Set<number>>(new Set())
  const [qty, setQty] = useState(1)
  const [ranger, setRanger] = useState<{ code: string; name: string } | null>(null)

  useEffect(() => {
    let off = false
    setData(null); setFailed(false); setKind(null); setShowAllUses(false); setOpenBox(null); setMoreSpots(new Set()); setQty(1)
    apiFetch(`/api/materials-book/${encodeURIComponent(item.c)}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Detail) => { if (off) return; if (!d?.c || !Array.isArray(d.used)) throw new Error('bad'); setData(d) })
      .catch(() => { if (!off) setFailed(true) })
    return () => { off = true }
  }, [item.c])

  // ปิดด้วย Escape (ถ้าไม่ได้เปิดหน้าต่างเรนเจอร์ซ้อนอยู่) · ล็อกการเลื่อนหน้าหลัง
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !ranger) close() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ranger])
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  const close = () => { play(SFX.close); onClose() }

  const kinds = useMemo(() => {
    const m = new Map<EvoKind, number>()
    for (const u of data?.used ?? []) m.set(u.k, (m.get(u.k) ?? 0) + 1)
    return [...m.entries()]
  }, [data])
  const curKind = kind ?? kinds[0]?.[0] ?? null
  const uses = useMemo(() => (data?.used ?? []).filter(u => u.k === curKind), [data, curKind])
  const useCountByKind = useMemo(() => {
    const amounts = new Map<number, number>()
    for (const u of uses) amounts.set(u.n, (amounts.get(u.n) ?? 0) + 1)
    return [...amounts.entries()].sort((a, b) => a[0] - b[0])
  }, [uses])

  const cat = CAT_LABEL[item.cat]
  const ex = data?.ex ?? [0, 0, 0]
  const hasEx = ex.some(v => v > 0)

  const sourceRow = (s: MatSource, i: number) => {
    const mode = MODE_LABEL[s.m]
    const k = SRC_KIND_LABEL[s.k] ?? { th: s.k, en: s.k }
    const box = s.box ? data?.boxes[s.box] : undefined
    const amt = s.amt[0] === s.amt[1] ? `×${fmt(s.amt[0])}` : `×${fmt(s.amt[0])}–${fmt(s.amt[1])}`
    const spots = moreSpots.has(i) ? s.at : s.at.slice(0, SPOTS_SHOWN)
    const allOff = s.at.every(a => a.off)
    return (
      <li key={i} className="rounded-xl bg-black/25 ring-1 ring-white/[0.06] p-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mode.icon} alt="" width={28} height={28} className="w-7 h-7 rounded-md ring-1 ring-white/15 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-white leading-tight truncate">{T(mode.th, mode.en)}</p>
            <p className="text-[11px] text-gray-400 leading-tight">{T(k.th, k.en)}{allOff && <span className="ml-1.5 text-gray-500">· {T('ปิดในเกมแล้ว', 'closed in game')}</span>}</p>
          </div>
          {!box && <span className="shrink-0 font-[family-name:var(--font-line)] text-[15px] text-amber-200 tabular-nums">{amt}</span>}
        </div>

        {/* ผ่านกล่อง: 2 ขั้น — ได้กล่องจากด่าน → สุ่มชิ้นนี้ออกจากกล่อง */}
        {box && s.box && (
          <div className="mt-2 rounded-lg bg-white/[0.04] p-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex flex-1 min-w-0 items-center gap-1.5">
                <span className="relative shrink-0">
                  <GameIcon icon={box.icon} size={36} />
                  <span className="absolute -top-1 -left-1 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-[10px] font-black text-black">1</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-amber-50 leading-tight line-clamp-2">{tx(box.name, lang)}</span>
                  <span className="block text-[10.5px] text-gray-400 leading-tight">{T('ได้กล่องจากด่าน', 'Stage gives the box')}</span>
                </span>
              </div>
              <span className="material-icons-round text-[20px] text-amber-300 shrink-0">east</span>
              <div className="flex flex-1 min-w-0 items-center gap-1.5">
                <span className="relative shrink-0">
                  <MatImg code={item.c} size={36} />
                  <span className="absolute -top-1 -left-1 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-[10px] font-black text-black">2</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-amber-50 leading-tight">{T('สุ่มได้ชิ้นนี้', 'May roll this')} <span className="font-[family-name:var(--font-line)] text-amber-200">{amt}</span></span>
                  <span className="block text-[10.5px] text-gray-400 leading-tight">
                    {box.sel ? T(`เลือกได้ 1 จาก ${box.n} อย่าง`, `Pick 1 of ${box.n}`) : T(`ของในกล่อง ${box.n} อย่าง`, `${box.n} possible items`)}
                  </span>
                </span>
              </div>
            </div>
            <button type="button" onClick={() => setOpenBox(o => (o === `${i}` ? null : `${i}`))} aria-expanded={openBox === `${i}`}
              className="mt-1.5 -ml-1 flex items-center gap-0.5 rounded-lg px-1 py-1 text-[12px] font-semibold text-sky-300 hover:text-sky-200">
              <span className={`material-icons-round text-[16px] transition-transform ${openBox === `${i}` ? 'rotate-90' : ''}`}>chevron_right</span>
              {T('ดูของในกล่อง', 'Box contents')}
            </button>
            {openBox === `${i}` && (
              <ul className="mt-1.5 grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {box.items.map(x => {
                  const bi = data?.boxItems[x.c]
                  const me = x.c.endsWith(`:${item.c}`)
                  return (
                    <li key={x.c} className={`flex flex-col items-center rounded-lg p-1.5 text-center ${me ? 'bg-amber-400/15 ring-1 ring-amber-300/50' : 'bg-black/25'}`}>
                      <GameIcon icon={bi?.icon} size={34} />
                      <span className="mt-0.5 text-[10px] leading-tight text-gray-200 line-clamp-2">{tx(bi?.name, lang)}</span>
                      <span className="text-[10px] font-bold text-white tabular-nums">×{fmt(x.a)}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        <div className="mt-2 flex flex-wrap gap-1.5 sm:gap-1">
          {spots.map(a => (
            <Link key={a.c} href={spotHref(s.m, a.c)} data-sound={SFX.select}
              className={`inline-flex items-center rounded-full px-2.5 h-7 sm:h-6 text-[12px] sm:text-[11.5px] ring-1 transition-colors ${a.off
                ? 'bg-white/[0.03] text-gray-500 ring-white/10 hover:text-gray-300'
                : 'bg-sky-500/10 text-sky-100 ring-sky-300/25 hover:bg-sky-500/20'}`}
              title={a.off ? T('ด่านนี้ปิดในเกมแล้ว', 'This stage is closed in game') : undefined}>
              {tx(a.l, lang)}
            </Link>
          ))}
          {s.at.length > SPOTS_SHOWN && !moreSpots.has(i) && (
            <button type="button" onClick={() => setMoreSpots(p => new Set(p).add(i))}
              className="inline-flex items-center rounded-full px-2.5 h-7 sm:h-6 text-[12px] sm:text-[11.5px] font-semibold bg-white/5 text-gray-300 ring-1 ring-white/10 hover:text-white">
              +{s.at.length - SPOTS_SHOWN} {T('ด่าน', 'more')}
            </button>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div role="dialog" aria-modal="true" aria-label={tx(item.name, lang)}
        className="lr-detail-zone relative w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[88vh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl border border-white/15 shadow-2xl"
        style={{ background: 'radial-gradient(120% 60% at 50% 0%, #3a2366 0%, #1c1230 45%, #140d22 100%)' }}>

        {/* ── หัว ── */}
        <div aria-hidden className="sm:hidden sticky top-0 z-[11] h-0 flex justify-center pointer-events-none"><span className="mt-1.5 h-1 w-10 rounded-full bg-white/25" /></div>
        <div className="sticky top-0 z-10 flex justify-end p-2 pointer-events-none">
          <button type="button" onClick={close} aria-label={T('ปิด', 'Close')} data-sound="none"
            className="pointer-events-auto grid h-9 w-9 place-items-center rounded-full bg-black/50 text-gray-200 ring-1 ring-white/15 hover:text-white">
            <span className="material-icons-round text-[20px]">close</span>
          </button>
        </div>
        <div className="-mt-11 px-4 pt-4 pb-3 sm:px-5">
          <div className="flex items-start gap-3 sm:gap-4 pr-10">
            <div className={`relative shrink-0 grid place-items-center w-[84px] h-[84px] sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ring-2 ${GRADE_FRAME[item.g] ?? GRADE_FRAME[1]}`}>
              <div aria-hidden className="absolute inset-2 rounded-full bg-amber-200/10 blur-xl" />
              <MatImg code={item.c} size={72} className="relative drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 className="font-[family-name:var(--font-line)] text-[19px] sm:text-[22px] leading-tight text-white break-words">{tx(item.name, lang)}</h2>
              {lang === 'th' && item.name.th !== item.name.en && <p className="text-[12px] text-gray-400 leading-tight mt-0.5">{item.name.en}</p>}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <MatStars cat={item.cat} n={item.g} />
                <span className={`inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 h-[22px] text-[11px] font-semibold ring-1 ring-white/10 ${cat.tone}`}>
                  <MatImg code={cat.img} size={16} />{T(cat.th, cat.en)}
                </span>
                <span className="font-mono text-[10.5px] text-gray-500">{item.c}</span>
              </div>
            </div>
          </div>
          {data && (data.desc.th || data.desc.en) && (
            <p className="mt-3 rounded-xl bg-black/25 px-3 py-2 text-[13px] leading-relaxed text-gray-200 whitespace-pre-line">{tx(data.desc, lang)}</p>
          )}
        </div>

        <div className="px-3 pb-5 sm:px-5 space-y-3">
          {failed && <p className="py-10 text-center text-gray-300">{T('โหลดรายละเอียดไม่ได้ — ลองใหม่ภายหลัง', 'Could not load the details — try again later')}</p>}
          {!data && !failed && (
            <div className="space-y-3">
              <div className="h-24 rounded-2xl bg-white/[0.04] animate-pulse" />
              <div className="h-40 rounded-2xl bg-white/[0.04] animate-pulse" />
            </div>
          )}

          {data && (
            <>
              {/* ── แปรรูป ── */}
              <Section icon="recycling" title={T('แปรรูปเป็นคริสตัล', 'Crystal Extraction')}
                aside={hasEx ? (
                  <span className="flex items-center gap-1 text-[11px] font-normal text-gray-300">
                    <button type="button" onClick={() => setQty(q => Math.max(1, q - 1))} data-sound={SFX.tick} aria-label="−"
                      className="grid h-8 w-8 sm:h-7 sm:w-7 place-items-center rounded-lg bg-white/10 hover:bg-white/15 active:scale-95"><span className="material-icons-round text-[16px]">remove</span></button>
                    <input type="number" inputMode="numeric" min={1} max={9999} value={qty}
                      onChange={e => setQty(Math.min(9999, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
                      aria-label={T('จำนวนชิ้น', 'Pieces')}
                      className="w-12 h-8 sm:h-7 rounded-lg bg-black/40 text-center text-[12px] text-white ring-1 ring-white/15 focus:outline-none focus:ring-amber-300/60 tabular-nums" />
                    <button type="button" onClick={() => setQty(q => Math.min(9999, q + 1))} data-sound={SFX.tick} aria-label="+"
                      className="grid h-8 w-8 sm:h-7 sm:w-7 place-items-center rounded-lg bg-white/10 hover:bg-white/15 active:scale-95"><span className="material-icons-round text-[16px]">add</span></button>
                    <span>{T('ชิ้น', 'pcs')}</span>
                  </span>
                ) : undefined}>
                {hasEx ? (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CRYSTALS.map((id, i) => (
                        <div key={id} className={`rounded-xl px-1.5 py-2 flex flex-col sm:flex-row items-center gap-1 sm:gap-2 text-center sm:text-left ${ex[i] ? 'bg-white/[0.06]' : 'bg-white/[0.02] opacity-45'}`}>
                          <SheetIcon id={id} size={26} />
                          <span className="min-w-0">
                            <span className="block text-[10.5px] leading-tight text-gray-400">{[T('ระดับล่าง', 'Low'), T('ระดับกลาง', 'Mid'), T('ระดับสูง', 'High')][i]}</span>
                            <span className="block text-[15px] font-bold text-white tabular-nums">×{fmt(ex[i] * qty)}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                    <Note>{T(
                      'ค่าพื้นฐานต่อชิ้นจากไฟล์เกม (extractionCrystalGain) — เลเวลห้องแปรรูปคริสตัล (Extract+) ในเกมอาจทำให้ได้มากกว่านี้ ซึ่งยังไม่รวมในตัวเลขนี้',
                      'Base crystals per piece from the game files (extractionCrystalGain). The Crystal Extraction Lab level (Extract+) can raise this in game and is not included here.')}</Note>
                  </>
                ) : <p className="text-[13px] text-gray-400">{T('ชิ้นนี้แปรรูปไม่ได้คริสตัล', 'This item gives no crystals')}</p>}
              </Section>

              {/* ── ผลิตในแล็บ (exposureLab = 1) ── */}
              {data.prod && (
                <Section icon={<LabIcon size={22} className="-my-1" />} title={T('ผลิตในห้องแล็บ', 'Lab Production')}>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <div className="rounded-xl bg-white/[0.06] px-2 py-2">
                      <span className="flex items-center gap-1 text-[10.5px] text-gray-400"><span className="material-icons-round text-[14px] text-sky-300">schedule</span>{T('เวลาต่อชิ้น', 'Time / piece')}</span>
                      <span className="block text-[15px] font-bold text-white">{fmtMinutes(data.prod.t, T)}</span>
                    </div>
                    <div className="rounded-xl bg-white/[0.06] px-2 py-2">
                      <span className="flex items-center gap-1 text-[10.5px] text-gray-400"><span className="material-icons-round text-[14px] text-emerald-300">stacks</span>{T('ผลิตได้สูงสุด', 'Max per batch')}</span>
                      <span className="block text-[15px] font-bold text-white tabular-nums">{fmt(data.prod.max)} {T('ชิ้น', 'pcs')}</span>
                    </div>
                    <div className="col-span-2 rounded-xl bg-white/[0.06] px-2 py-2">
                      <span className="block text-[10.5px] text-gray-400">{T('ใช้คริสตัลต่อชิ้น', 'Crystals per piece')}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {CRYSTALS.map((id, i) => data.prod!.cost[i] > 0 && (
                          <span key={id} className="inline-flex items-center gap-1 text-[15px] font-bold text-white tabular-nums">
                            <SheetIcon id={id} size={20} />{fmt(data.prod!.cost[i])}
                          </span>
                        ))}
                      </span>
                    </div>
                  </div>
                  <Note>{T('ตามไฟล์เกม (productionExecuteTime เป็นนาที) — เลเวลห้องผลิตวัสดุในเกมลดเวลาผลิตได้',
                    'From the game files (productionExecuteTime, in minutes). The material production lab level can shorten this in game.')}</Note>
                </Section>
              )}

              {/* ── ได้จากไหน ── */}
              <Section icon="travel_explore" title={T('ได้จากไหน', 'Where to Get')}>
                {data.src.length ? (
                  <>
                    <ul className="space-y-2">{data.src.map(sourceRow)}</ul>
                    <Note>{T('ไฟล์เกมไม่มีโอกาสดรอปของด่านและโอกาสสุ่มของในกล่อง — แสดงเฉพาะว่าได้จากที่ไหน · แตะชื่อด่านเพื่อเปิดหน้าด่านนั้น',
                      'The game files have no stage drop rates or box roll rates, so only the places are listed. Tap a stage to open it.')}</Note>
                  </>
                ) : (
                  <p className="text-[13px] leading-relaxed text-gray-400">{T(
                    'ไม่พบในตารางรางวัลของด่านในไฟล์เกม — อาจได้จากร้านค้า ภารกิจ อีเว้นท์ หรือกาชา ที่เซิร์ฟเวอร์เกมส่งมาเอง',
                    'Not found in any stage reward table in the game files. It may come from shops, missions, events or gacha set by the game server.')}</p>
                )}
              </Section>

              {/* ── ใช้อัพเกรดใคร ── */}
              <Section icon="upgrade" title={T('ใช้อัพเกรดเรนเจอร์', 'Used for Upgrades')}
                aside={data.used.length > 0 ? <span className="text-[11px] font-normal text-gray-400">{fmt(data.used.length)} {T('สูตร', 'recipes')}</span> : undefined}>
                {data.used.length === 0 ? (
                  <p className="text-[13px] leading-relaxed text-gray-400">{T(
                    'ไม่มีสูตรอัพเกรดเรนเจอร์ที่ใช้ชิ้นนี้ (unit_evln_mtrl) — อาจใช้กับระบบอื่น เช่น ศักยภาพ เกียร์ หรือแลกในอีเว้นท์',
                    'No ranger upgrade recipe uses this item (unit_evln_mtrl). It may be used elsewhere, such as Potential, gear or event exchanges.')}</p>
                ) : (
                  <>
                    {kinds.length > 1 && (
                      <div role="tablist" className="mb-2.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1">
                        {kinds.map(([k, n]) => (
                          <button key={k} type="button" role="tab" aria-selected={curKind === k}
                            onClick={() => { setKind(k); setShowAllUses(false) }}
                            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full pl-2.5 pr-2 h-8 text-[12.5px] font-bold ring-1 transition-colors ${curKind === k
                              ? `bg-gradient-to-r ${KIND_LABEL[k].tone} text-white ring-white/30 shadow`
                              : 'bg-white/5 text-gray-300 ring-white/10 hover:text-white'}`}>
                            {T(KIND_LABEL[k].th, KIND_LABEL[k].en)}
                            <span className={`rounded-full px-1.5 text-[10.5px] tabular-nums ${curKind === k ? 'bg-black/25' : 'bg-white/10'}`}>{n}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {kinds.length === 1 && curKind && (
                      <p className="mb-2 text-[12px] font-bold text-gray-200">
                        <span className={`inline-block rounded-full bg-gradient-to-r ${KIND_LABEL[curKind].tone} px-2.5 py-0.5 text-white`}>{T(KIND_LABEL[curKind].th, KIND_LABEL[curKind].en)}</span>
                      </p>
                    )}
                    {useCountByKind.length > 1 && (
                      <p className="mb-2 text-[11.5px] text-gray-400">
                        {T('จำนวนที่ใช้ต่อขั้นต่างกันตามร่าง:', 'Amount per step differs by form:')}{' '}
                        {useCountByKind.map(([n, c]) => <span key={n} className="mr-2 whitespace-nowrap"><b className="text-gray-200">×{n}</b> {c} {T('สูตร', 'recipes')}</span>)}
                      </p>
                    )}
                    <ul className="grid gap-1.5 sm:grid-cols-2">
                      {(showAllUses ? uses : uses.slice(0, USES_SHOWN)).map((u, i) => {
                        const fromName = tx(data.units[u.from], lang) || u.from
                        const toName = u.to ? tx(data.units[u.to], lang) || u.to : ''
                        const same = !u.to || u.to === u.from
                        return (
                          <li key={`${u.from}-${i}`}>
                            <button type="button" disabled={!u.d} data-sound={u.d ? SFX.open : 'none'}
                              onClick={() => u.d && setRanger({ code: u.from, name: fromName })}
                              className={`w-full flex items-center gap-2 rounded-xl bg-black/25 p-1.5 pr-2.5 text-left ring-1 ring-white/[0.06] transition-colors ${u.d ? 'hover:bg-white/[0.08] hover:ring-amber-300/30' : 'cursor-default'}`}>
                              <span className="flex items-center shrink-0">
                                <UnitImg code={u.from} size={40} />
                                {!same && u.to && <>
                                  <span className="material-icons-round text-[16px] text-amber-300 -mx-0.5">chevron_right</span>
                                  <UnitImg code={u.to} size={40} />
                                </>}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[12.5px] font-semibold text-white leading-tight line-clamp-1">{fromName}</span>
                                <span className="block text-[11px] text-gray-400 leading-tight line-clamp-1">
                                  {same ? (u.k === 'ELEMENT' ? T('ร่างเดิม · ปลดธาตุ', 'Same form · element') : T('ร่างเดิม', 'Same form')) : <>→ {toName}</>}
                                </span>
                              </span>
                              <span className="shrink-0 font-[family-name:var(--font-line)] text-[16px] text-amber-200 tabular-nums">×{u.n}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                    {uses.length > USES_SHOWN && (
                      <button type="button" onClick={() => setShowAllUses(v => !v)}
                        className="mt-2 w-full rounded-xl bg-white/5 py-2 text-[12.5px] font-semibold text-gray-200 ring-1 ring-white/10 hover:bg-white/10">
                        {showAllUses ? T('ย่อ', 'Show less') : T(`ดูทั้งหมด ${uses.length} สูตร`, `Show all ${uses.length}`)}
                      </button>
                    )}
                    <Note>{T('ซ้าย = ร่างก่อนอัพเกรด · ขวา = ร่างที่ได้ · แตะเพื่อดูรายละเอียดเรนเจอร์',
                      'Left = form before the upgrade, right = the result. Tap to open the ranger.')}</Note>
                  </>
                )}
              </Section>

              <p className="px-1 text-[11px] text-gray-500">{T(
                'ไม่แสดงราคาขาย — ค่าในไฟล์เกม (effectAmount / rewardAmount) ยังยืนยันความหมายไม่ได้',
                'Sell price is not shown: the game file values (effectAmount / rewardAmount) are not confirmed.')}</p>
            </>
          )}
        </div>
      </div>

      {ranger && (
        <GachaRangerDetailPopup rangerId={ranger.code} rangerName={ranger.name} rangerImageUrl={unitThumb(ranger.code)}
          mode="book" onClose={() => setRanger(null)} />
      )}
    </div>
  )
}
