'use client'

// ====================================================
// คลังโบราณวัตถุ — การ์ดเข้า (วางเหนือรางวัลเขาวงกต) + Popup (กรอบเดียวกับ LabyRewardPopup)
//   การ์ด: ไอคอนโบราณวัตถุระดับ A เรียงซ้อนกัน + จำนวนแยกระดับ / บัฟ / ดีบัฟ
//   Popup: ตัวกรอง (ติดหัว) + ค้นหา + รายการครบทุกชิ้น เลื่อนในตัว · ปิด: × · กดพื้นหลัง · Esc · ล็อกการเลื่อนหน้า
// ====================================================

import { useEffect, useMemo, useState } from 'react'
import type { LabyrinthIndex } from '@/lib/labyrinth'
import { GameIcon } from '../infinity-tower/atlas'
import { tx, type L, type Tfn } from '../main-stage/StageParts'
import { ArtifactBook, ArtifactIcon, GradeIcon } from './LabyParts'
import { SFX } from '@/contexts/SoundContext'

const BOOK_ICON = { atlas: 'laby16' as const, frame: 'labyrinth_main_icon_artifact.png' }

export function LabyArtifactEntry({ data, lang, T }: { data: LabyrinthIndex; lang: L; T: Tfn }) {
  const [open, setOpen] = useState(false)
  const all = Object.values(data.artifacts)
  const sum = useMemo(() => {
    const list = Object.values(data.artifacts)
    const byPt = (a: (typeof list)[number], b: (typeof list)[number]) => b.point - a.point
    // พรีวิว: ระดับสูงสุด บัฟ 3 + ดีบัฟ 2 สลับกัน
    const buff = list.filter(a => a.effect === 'BUFF').sort((a, b) => b.grade - a.grade || byPt(a, b)).slice(0, 3)
    const debuff = list.filter(a => a.effect === 'DEBUFF').sort((a, b) => b.grade - a.grade || byPt(a, b)).slice(0, 2)
    const peek = [buff[0], debuff[0], buff[1], debuff[1], buff[2]].filter(Boolean)
    return {
      peek,
      grade: [3, 2, 1].map(g => ({ g, n: list.filter(a => a.grade === g).length })).filter(x => x.n),
      buff: list.filter(a => a.effect === 'BUFF').length,
      debuff: list.filter(a => a.effect === 'DEBUFF').length,
    }
  }, [data])
  if (!all.length) return null

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#181026]/95">
      <button type="button" data-sound={SFX.open} onClick={() => setOpen(true)} aria-haspopup="dialog"
        className="group relative flex w-full items-center gap-3 overflow-hidden px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-4 sm:py-3">
        {/* แสงพื้นหลัง */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-amber-400/[0.13] via-violet-500/[0.06] to-transparent" />
        <span aria-hidden className="pointer-events-none absolute -left-6 top-1/2 h-24 w-40 -translate-y-1/2 rounded-full bg-amber-300/10 blur-2xl" />

        {/* ไอคอนซ้อนกันแบบพัด */}
        <span className="relative flex shrink-0 items-center pl-1">
          {sum.peek.map((a, i) => (
            <span key={i} style={{ zIndex: 10 - i, transform: `rotate(${(i - (sum.peek.length - 1) / 2) * 5}deg)` }}
              className={`relative transition-transform duration-300 ${i ? '-ml-[22px] sm:-ml-[20px]' : ''} ${i >= 2 ? 'hidden sm:block' : ''} group-hover:-translate-y-0.5`}>
              <ArtifactIcon a={a} size="w-[44px] sm:w-[52px]" />
            </span>
          ))}
        </span>

        <span className="relative min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <GameIcon icon={BOOK_ICON} alt="" className="h-6 w-6 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
            <span className="truncate font-[family-name:var(--font-line)] text-[17px] leading-tight text-white">{T('คลังโบราณวัตถุ', 'Artifact book')}</span>
            <span className="shrink-0 rounded-md bg-amber-400/20 px-1.5 text-[11px] font-bold leading-5 text-amber-100 ring-1 ring-amber-300/40 tabular-nums">{all.length}</span>
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:gap-x-2.5 sm:text-[11.5px] text-gray-300">
            <span className="flex items-center gap-1.5">
              {sum.grade.map(x => (
                <span key={x.g} className="inline-flex items-center gap-0.5 tabular-nums">
                  <GradeIcon grade={x.g} className="h-[18px] w-[18px]" />{x.n}
                </span>
              ))}
            </span>
            <span className="hidden h-3 w-px bg-white/15 sm:block" />
            <span className="inline-flex items-center gap-1 tabular-nums">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
              {tx(data.ui.LABYRINTH_ARTIFACT_BUFF, lang) || T('บัฟ', 'Buff')} {sum.buff}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <span className="h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.8)]" />
              {tx(data.ui.LABYRINTH_ARTIFACT_DEBUFF, lang) || T('ดีบัฟ', 'Debuff')} {sum.debuff}
            </span>
          </span>
        </span>

        <span className="relative flex shrink-0 items-center gap-0.5 rounded-full bg-amber-400/15 py-1 pl-2.5 pr-1.5 text-[12px] font-semibold text-amber-100 ring-1 ring-amber-300/40 transition-colors group-hover:bg-amber-400/25">
          <span className="hidden sm:inline">{T('เปิดดู', 'Browse')}</span>
          <span className="material-icons-round text-[18px] transition-transform group-hover:translate-x-0.5">chevron_right</span>
        </span>
      </button>
      {open && <LabyArtifactPopup data={data} lang={lang} T={T} onClose={() => setOpen(false)} />}
    </section>
  )
}

function LabyArtifactPopup({ data, lang, T, onClose }: { data: LabyrinthIndex; lang: L; T: Tfn; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={T('คลังโบราณวัตถุ', 'Artifact book')} onClick={e => e.stopPropagation()}
        className="relative flex max-h-[88dvh] w-full max-w-[860px] flex-col rounded-t-[22px] border-[3px] border-b-0 border-[#2a2266] bg-gradient-to-b from-[#4b46b8] to-[#2a2470] p-2 pt-0 shadow-[0_-10px_40px_rgba(0,0,0,0.6)] sm:max-h-[85vh] sm:rounded-[22px] sm:border-b-[3px] sm:pb-2.5">
        <div className="relative flex shrink-0 items-center justify-center pt-3 pb-2">
          <span className="relative flex h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#7a5cf0] to-[#4630b0] pl-2.5 pr-5 shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_3px_0_#251a66]">
            <GameIcon icon={BOOK_ICON} alt="" className="h-8 w-8 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]" />
            <span className="font-[family-name:var(--font-line)] text-[18px] text-white [text-shadow:0_2px_0_#251a66]">{T('คลังโบราณวัตถุ', 'Artifact book')}</span>
          </span>
          <button data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')}
            className="absolute right-0.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#17123d] text-indigo-100 ring-2 ring-[#7d76e0] hover:bg-[#221b55]">
            <span className="material-icons-round text-[20px]">close</span>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl bg-[#120e33] px-2 pb-2 sm:px-3">
          <ArtifactBook data={data} lang={lang} T={T} all grid="sm:grid-cols-2"
            bar="sticky top-0 z-10 -mx-2 bg-[#120e33]/95 px-2 pt-2 pb-2 backdrop-blur sm:-mx-3 sm:px-3 border-b border-white/5" />
        </div>
      </div>
    </div>
  )
}
