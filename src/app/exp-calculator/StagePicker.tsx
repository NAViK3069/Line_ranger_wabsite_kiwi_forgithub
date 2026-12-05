'use client'

// ====================================================
// StagePicker — หน้าต่างเลือกด่านเพิ่มลงรายการ
//   แท็บ: สเตจหลัก (ปกติ / Hard / Extreme) · สเตจพิเศษ · สเตจจุติ
//   ขั้น 1 เลือกพื้นที่/ดาว (ปก + ชื่อ) → ขั้น 2 เลือกด่าน (ขนนก · EXP ต่อรอบ) → เพิ่มลงรายการ
// ====================================================

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'
import type { ExpCalcData, ExpCat, ExpGroup } from '@/lib/expCalc'
import { tx, fmt, type L } from '../main-stage/StageParts'
import { GameIcon } from '../infinity-tower/atlas'
import { btnFor, StageBtnArt } from '../main-stage/StageBtn'
import type { AdvDiff } from '@/lib/adventStage'
import { SpBtnArt } from '../special-stage/PlanetLayer'
import { LevelArt } from '../advent-stage/LevelChoice'
import TempleArt from '../advent-stage/TempleArt'
import { CAT, diffOf, IC, imgUrl, SP_PICKABLE, SP_STATUS_LABEL, spStatus, stageLabel, type Tfn } from './stages'
import { SFX } from '@/contexts/SoundContext'

// ฉากพื้นที่แบบหน้า /main-stage (แผนที่เกม + อนิเมชันฉาก) — canvas → ฝั่ง browser เท่านั้น
const AreaMap = dynamic(() => import('../main-stage/AreaMap'), { ssr: false })

/** ปุ่มด่านสเตจพิเศษของด่านนี้ (ด่านสุดท้ายของดาว = หัวกะโหลก · เลข = หลักที่ 5–6 ของรหัส sp16|01 แบบ PlanetLayer) */
export const spBtnOf = (g: ExpGroup, c: string) => {
  const i = g.stages.findIndex(s => s.c === c)
  return { final: i === g.stages.length - 1, n: Math.min(5, Math.max(1, Number(c.slice(4, 6)) || i + 1)) }
}

/** ป้ายสถานะดาวสเตจพิเศษ (เปิดอยู่ / วันนี้ไม่เปิด …) — ข้อความ/สีเดียวกับ /special-stage */
export function SpBadge({ st, T, className = '' }: { st: ReturnType<typeof spStatus>; T: Tfn; className?: string }) {
  const lb = SP_STATUS_LABEL[st]
  if (!lb) return null
  return <span className={`inline-block rounded-md px-1.5 text-[10px] font-bold leading-5 ring-1 ${lb.tone} ${className}`}>{T(lb.th, lb.en)}</span>
}

/** วิหารสเตจจุติแบบหน้า /advent-stage */
export function Temple({ g, className = '' }: { g: ExpGroup; className?: string }) {
  return <TempleArt element={g.el ?? 'fire'} unit={g.unit ?? ''} alt="" name={g.uname} stars={g.stars} className={className} />
}

/** 12,896,300 → 12.9M (ใต้ปุ่มด่านที่ที่แคบ) */
const fmtShort = (n: number) => (n >= 1e9 ? `${+(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : fmt(n))

const FAMILIES = ['main', 'special', 'advent'] as const
const MAIN_MODES: ExpCat[] = ['normal', 'hard', 'extreme']

export default function StagePicker({ data, lang, T, onPick, onClose }: {
  data: ExpCalcData; lang: L; T: Tfn
  onPick: (cat: ExpCat, stage: string) => void
  onClose: () => void
}) {
  const [cat, setCat] = useState<ExpCat>('normal')
  const [group, setGroup] = useState<ExpGroup | null>(null)
  const fam = CAT[cat].family

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (group) setGroup(null); else onClose() } }
    window.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [group, onClose])

  const groups = data.cats[cat] ?? []
  // เวลาตอนเปิดหน้าต่าง (สถานะดาวสเตจพิเศษ)
  const [now] = useState(() => Date.now())
  const spSt = (g: ExpGroup) => spStatus(g, now)
  // ด่านหลัก: พื้นที่ล่าสุดก่อน (คนฟาร์มด่านท้ายๆ)
  // สเตจพิเศษ: เฉพาะดาวที่เปิดอยู่จริงวันนี้ + เปิดวันอื่นในสัปดาห์ (statusOf ชุดเดียวกับ /special-stage) — เปิดอยู่ก่อน
  const shown = fam === 'main' ? [...groups].reverse()
    : fam === 'special' ? groups.filter(g => SP_PICKABLE.includes(spSt(g))).sort((a, b) => SP_PICKABLE.indexOf(spSt(a)) - SP_PICKABLE.indexOf(spSt(b)))
    : groups
  const goCat = (c: ExpCat) => { setCat(c); setGroup(null) }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={T('เลือกด่าน', 'Choose a stage')}
        className="w-full sm:max-w-3xl h-[88vh] sm:h-[80vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-white/10 bg-[#170f25] shadow-2xl overflow-hidden">
        {/* หัว */}
        <div className="shrink-0 border-b border-white/10 px-3 sm:px-4 pt-3 pb-2.5 space-y-2.5">
          <div className="flex items-center gap-2">
            {group && (
              <button onClick={() => setGroup(null)} aria-label={T('ย้อนกลับ', 'Back')}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-300 hover:bg-white/10"><span className="material-icons-round">arrow_back</span></button>
            )}
            <h3 className="min-w-0 flex-1 truncate font-[family-name:var(--font-line)] text-[17px] text-white">
              {group ? tx(group.name, lang) : T('เลือกด่าน', 'Choose a stage')}
            </h3>
            <button data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:bg-white/10 hover:text-white"><span className="material-icons-round">close</span></button>
          </div>
          <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl bg-black/40 p-1 ring-1 ring-white/10">
            {FAMILIES.map(f => {
              const c = f === 'main' ? 'normal' : f
              const on = fam === f
              const empty = f !== 'main' && !(data.cats[f]?.length)
              return (
                <button key={f} role="tab" aria-selected={on} disabled={empty} onClick={() => goCat(f === 'main' && fam === 'main' ? cat : c)}
                  className={`flex items-center justify-center gap-1.5 h-11 rounded-xl text-[13px] sm:text-[14px] font-semibold transition-colors disabled:opacity-30 ${on ? 'bg-white/[0.12] text-white ring-1 ring-white/20' : 'text-gray-400 hover:bg-white/5'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={CAT[c].icon} alt="" width={26} height={26} className="w-6 h-6 sm:w-7 sm:h-7 rounded-md" />
                  <span className="truncate">{T(...CAT[c].title)}</span>
                </button>
              )
            })}
          </div>
          {fam === 'main' && (
            <div className="flex gap-1.5">
              {MAIN_MODES.map(m => (
                <button key={m} onClick={() => goCat(m)} aria-pressed={cat === m}
                  className={`h-8 rounded-lg px-3 text-[13px] font-semibold ring-1 ${cat === m ? CAT[m].tone : 'text-gray-400 ring-white/10 hover:bg-white/5'}`}>
                  {T(...CAT[m].mode!)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* เนื้อ */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {!group ? (
            fam === 'main' ? (
              // สเตจหลัก: การ์ดพื้นที่แบบหน้า /main-stage — ฉากพื้นที่บนแผนที่เกม + ป้าย AREA + ชื่อ
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {shown.map(g => (
                  <button key={g.code} data-sound={SFX.select} onClick={() => setGroup(g)}
                    className={`group overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b ${CAT[cat].card} to-[#140d22] text-left hover:border-white/30 active:scale-[0.98] transition`}>
                    <span className="relative block">
                      <Thumb g={g} cat={cat} className="w-full rounded-none ring-0" />
                      <span className={`absolute left-1.5 top-1.5 rounded-md px-1.5 text-[10px] font-bold leading-5 ring-1 backdrop-blur ${CAT[cat].tone}`}>{T('พื้นที่', 'AREA')} {g.no}</span>
                    </span>
                    <span className="block px-2.5 py-2">
                      <span className="block font-[family-name:var(--font-line)] text-[13.5px] sm:text-[14.5px] leading-tight text-white truncate">{tx(g.name, lang)}</span>
                      <span className="block text-[11px] tabular-nums text-gray-500">{T('ด่าน', 'Stage')} {g.stages[0]?.n}-{g.stages[g.stages.length - 1]?.n}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : fam === 'special' ? (
              // สเตจพิเศษ: ดาวเต็มดวง (ดาวที่ปิดอยู่ = มืดลง) · ปุ่มด่านแบบ /special-stage อยู่ในขั้นถัดไป
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {shown.map(g => (
                  <button key={g.code} data-sound={SFX.select} onClick={() => setGroup(g)}
                    className={`group overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b ${CAT[cat].card} to-[#140d22] text-left hover:border-white/30 active:scale-[0.98] transition`}>
                    <span className="relative block">
                      {/* ดาวเต็มดวง (ไม่มีปุ่มด่าน/ป้ายชื่อ — ปุ่มอยู่ในขั้นเลือกด่าน) */}
                      <Thumb g={g} cat={cat} className="w-full aspect-square rounded-none ring-0 !bg-transparent transition-transform group-hover:scale-[1.04]" />
                      <SpBadge st={spSt(g)} T={T} className="absolute left-1.5 top-1.5 backdrop-blur" />
                    </span>
                    <span className="block px-2.5 pb-2 -mt-1">
                      <span className="block text-[12.5px] font-semibold leading-tight text-white truncate">{tx(g.name, lang)}</span>
                      <span className="block text-[11px] tabular-nums text-gray-500">{g.stages.length} {T('ด่าน', 'stages')}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              // สเตจจุติ: วิหาร + เรนเจอร์จุติ + เอฟเฟกต์ธาตุ แบบ /advent-stage
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {shown.map(g => (
                  <button key={g.code} data-sound={SFX.select} onClick={() => setGroup(g)}
                    className={`group overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b ${CAT[cat].card} to-[#140d22] text-left hover:border-white/30 active:scale-[0.98] transition`}>
                    <span className="relative block px-3 pt-2">
                      <Temple g={g} className="w-full" />
                      <span className={`absolute left-1.5 top-1.5 rounded-md px-1.5 text-[10px] font-bold leading-5 ring-1 backdrop-blur ${CAT[cat].tone}`}>{T('พื้นที่', 'AREA')} {g.no}</span>
                    </span>
                    <span className="block px-2 pb-2 pt-1">
                      <span className="block text-[12px] font-semibold leading-tight text-white line-clamp-2 min-h-[2lh]">{tx(g.name, lang)}</span>
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : fam === 'main' ? (
            <>
              {/* หัวพื้นที่: ฉากพื้นที่ + ชื่อ (แบบการ์ดพื้นที่ของ /main-stage) */}
              <div className="mb-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
                <Thumb g={group} cat={cat} className="w-[120px] sm:w-[150px]" />
                <div className="min-w-0">
                  <span className={`inline-block rounded-md px-1.5 text-[10px] font-bold leading-5 ring-1 ${CAT[cat].tone}`}>{T('พื้นที่', 'AREA')} {group.no} · {T(...CAT[cat].mode!)}</span>
                  <p className="mt-1 font-[family-name:var(--font-line)] text-[16px] sm:text-[18px] leading-tight text-white">{tx(group.name, lang)}</p>
                  <p className="text-[11.5px] text-gray-500">{T('แตะปุ่มด่านเพื่อเพิ่มลงรายการ', 'Tap a stage to add it')}</p>
                </div>
              </div>
              {/* ปุ่มด่าน 12 ปุ่มของเกม (ชุดเดียวกับ /main-stage) + ขนนก/EXP ใต้ปุ่ม */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-x-2 gap-y-3">
                {group.stages.map(s => (
                  <button key={s.c} data-sound={SFX.select} onClick={() => onPick(cat, s.c)} aria-label={`${T('ด่าน', 'Stage')} ${s.n}`}
                    className="group flex flex-col items-center rounded-xl p-1 hover:bg-white/[0.06] active:scale-95 transition">
                    <StageBtnArt b={btnFor(cat as 'normal' | 'hard' | 'extreme', group.season ?? 1)} no={s.n ?? 0} boss={!!s.b}
                      className="w-[64px] sm:w-[72px] transition-[filter,transform] group-hover:brightness-110 group-hover:scale-105" />
                    <span className="mt-0.5 text-[11px] font-semibold tabular-nums text-gray-200">{s.l}{s.b ? <span className="text-gray-500"> · {s.n}</span> : null}</span>
                    <span className="flex items-center gap-0.5 text-[10.5px] tabular-nums text-gray-400"><GameIcon icon={IC.exp} className="w-3.5 h-3.5" />{fmtShort(s.e)}</span>
                    <span className="flex items-center gap-0.5 text-[10.5px] tabular-nums text-gray-500"><GameIcon icon={IC.heart} className="w-3.5 h-3.5" />{s.h}</span>
                  </button>
                ))}
              </div>
            </>
          ) : fam === 'special' ? (
            <>
              {/* หัวดาว: ดาวเต็มดวงขนาดใหญ่ (ไม่มีปุ่ม/ป้ายชื่อ) — เลือกด่านจากปุ่มข้างล่าง */}
              <div className="mb-3 flex flex-col sm:flex-row items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
                <Thumb g={group} cat={cat} className="w-[240px] sm:w-[260px] aspect-square ring-0 !bg-transparent" />
                <div className="min-w-0 text-center sm:text-left">
                  <SpBadge st={spSt(group)} T={T} />
                  <p className="mt-1 font-[family-name:var(--font-line)] text-[16px] sm:text-[18px] leading-tight text-white">{tx(group.name, lang)}</p>
                  <p className="text-[11.5px] text-gray-500">{T('แตะปุ่มด่านเพื่อเพิ่มลงรายการ', 'Tap a stage to add it')}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-x-2 gap-y-3">
                {group.stages.map(s => {
                  const d = diffOf(s.d), b = spBtnOf(group, s.c)
                  return (
                    <button key={s.c} data-sound={SFX.select} onClick={() => onPick(cat, s.c)} aria-label={`${T('ด่าน', 'Stage')} ${s.l}`}
                      className="group flex flex-col items-center rounded-xl p-1 hover:bg-white/[0.06] active:scale-95 transition">
                      <SpBtnArt final={b.final} n={b.n} lit={!group.off} className="relative w-[56px] sm:w-[60px] transition-transform group-hover:scale-105" />
                      {d && <span className={`mt-0.5 text-[11px] font-semibold ${d.tone}`}>{T(d.th, d.en)}</span>}
                      <span className="flex items-center gap-0.5 text-[10.5px] tabular-nums text-gray-300"><GameIcon icon={IC.exp} className="w-3.5 h-3.5" />{fmtShort(s.e)}</span>
                      <span className="flex items-center gap-0.5 text-[10.5px] tabular-nums text-gray-500"><GameIcon icon={IC.heart} className="w-3.5 h-3.5" />{s.h}{s.x != null && s.x < 999 ? ` · ${s.x}/${T('วัน', 'day')}` : ''}</span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : fam === 'advent' ? (
            <>
              {/* วิหารแบบ /advent-stage + ปุ่มระดับ 5 ปุ่มของเกม */}
              <div className="mb-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
                <Temple g={group} className="w-[88px] sm:w-[110px] shrink-0" />
                <div className="min-w-0">
                  <span className={`inline-block rounded-md px-1.5 text-[10px] font-bold leading-5 ring-1 ${CAT[cat].tone}`}>{T('พื้นที่', 'AREA')} {group.no}</span>
                  <p className="mt-1 font-[family-name:var(--font-line)] text-[16px] sm:text-[18px] leading-tight text-white">{tx(group.name, lang)}</p>
                  <p className="text-[11.5px] text-gray-500">{T('แตะระดับเพื่อเพิ่มลงรายการ', 'Tap a difficulty to add it')}</p>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
                {group.stages.map(s => {
                  const d = diffOf(s.d)
                  return (
                    <button key={s.c} data-sound={SFX.select} onClick={() => onPick(cat, s.c)} aria-label={d ? T(d.th, d.en) : s.l}
                      className="group flex flex-col items-center rounded-xl p-1 hover:bg-white/[0.06] active:scale-95 transition">
                      <LevelArt diff={s.d as AdvDiff} name={d ? T(d.th, d.en) : ''} lang={lang} className="relative w-full max-w-[96px] transition-transform group-hover:scale-105" />
                      <span className="mt-0.5 flex items-center gap-0.5 text-[10.5px] sm:text-[11.5px] tabular-nums text-gray-300"><GameIcon icon={IC.exp} className="w-3.5 h-3.5" />{fmtShort(s.e)}</span>
                      <span className="flex items-center gap-0.5 text-[10.5px] sm:text-[11.5px] tabular-nums text-gray-500"><GameIcon icon={IC.heart} className="w-3.5 h-3.5" />{s.h}</span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {group.stages.map(s => {
                const d = diffOf(s.d)
                return (
                  <button key={s.c} data-sound={SFX.select} onClick={() => onPick(cat, s.c)}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left hover:border-amber-300/50 hover:bg-white/[0.08] active:scale-[0.98] transition">
                    <span className="flex items-baseline gap-1.5">
                      <span className="font-[family-name:var(--font-line)] text-[18px] text-white">{stageLabel(cat, s, T)}</span>
                      {s.n != null && <span className="text-[11px] text-gray-500">#{s.n}</span>}
                      {d && <span className={`ml-auto text-[12px] font-semibold ${d.tone}`}>{T(d.th, d.en)}</span>}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-gray-300">
                      <span className="inline-flex items-center gap-1"><GameIcon icon={IC.heart} className="w-4 h-4" />{s.h}</span>
                      <span className="inline-flex items-center gap-1"><GameIcon icon={IC.exp} className="w-4 h-4" />{fmt(s.e)}</span>
                      {s.x != null && s.x < 999 && <span className="text-gray-500">{s.x}/{T('วัน', 'day')}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * ปกของพื้นที่/ดาว/พื้นที่จุติ — ด่านหลัก = AreaMap ของ /main-stage (แผนที่เกม + ฉากอนิเมชัน · สัดส่วน 6:5 → ใส่แค่ความกว้าง) · จุติ = รูปเรนเจอร์จุติ (<img> lerico ตรงๆ)
 * สเตจพิเศษ = เฟรมแรกของอนิเมชันดาว res/<sa>/sp_planet_<sa>.sam (ทุกดาวมี · สำเนาบนเว็บเรา res-mirror.json)
 */
export function Thumb({ g, cat, dim, className = '' }: { g: ExpGroup; cat: ExpCat; /** สเตจพิเศษ: ดาวที่ไม่เปิดวันนี้ = มืดลง (แบบ /special-stage) */ dim?: boolean; className?: string }) {
  const fam = CAT[cat].family
  return (
    <span className={`relative shrink-0 flex items-center justify-center overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10 ${className}`}>
      {fam === 'main' && g.land && g.tower ? (
        <AreaMap land={g.land} tower={g.tower} mode={cat as 'normal' | 'hard' | 'extreme'} className="w-full" />
      ) : fam === 'special' ? <PlanetStill code={g.code} dim={dim ?? !!g.off} /> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imgUrl(g)} alt="" loading="lazy" decoding="async" draggable={false}
          onError={e => { e.currentTarget.style.visibility = 'hidden' }}
          className={fam === 'advent' ? 'w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]' : 'max-w-[92%] max-h-[92%] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]'} />
      )}
    </span>
  )
}

/**
 * ดาวของสเตจพิเศษ — อนิเมชันท่า idle ของ res/<sa>/sp_planet_<sa>.sam (ชุดเดียวกับ /special-stage แต่ไม่มีปุ่มด่าน/ป้ายชื่อ)
 * กรอบ .sam มีที่ว่างรอบดาวเยอะ → ตอนโหลด วาดบางเฟรมลง canvas ชั่วคราว หาขอบภาพจริง (alpha · รวมหลายเฟรมกันขอบหลุดตอนขยับ)
 * แล้วเล่นทุกเฟรมโดยขยายช่วงนั้นให้เต็มกล่อง · เล่นเฉพาะตอนอยู่บนจอ · ผู้ใช้ลดการเคลื่อนไหว = ภาพนิ่ง
 */
function PlanetStill({ code, dim }: { code: string; dim: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!visible) return
    let live = true, raf = 0
    loadSam(`${code}/sp_planet_${code}`).then(({ sam, sprites }) => {
      const cv = ref.current
      const clip = sam.animations.idle?.length ? 'idle' : Object.keys(sam.animations).find(k => !k.startsWith('_') && sam.animations[k]?.length)
      const frames = clip ? sam.animations[clip] : null
      if (!live || !cv || !frames?.length) return
      // หาขอบภาพจริง (หน่วยพิกัดของไฟล์ .sam)
      const { w, h, x, y } = sam.canvas
      const z0 = Math.min(1, 400 / Math.max(w, h))
      const off = document.createElement('canvas')
      off.width = Math.ceil(w * z0); off.height = Math.ceil(h * z0)
      const octx = off.getContext('2d', { willReadFrequently: true })!
      let x0 = off.width, y0 = off.height, x1 = -1, y1 = -1
      try {
        const step = Math.max(1, Math.floor(frames.length / 8))
        for (let f = 0; f < frames.length; f += step) {
          octx.clearRect(0, 0, off.width, off.height)
          renderSAMFrame(octx, frames[f], sam.images, sprites, -x * z0, -y * z0, z0)
          const px = octx.getImageData(0, 0, off.width, off.height).data
          for (let j = 0; j < off.height; j++) for (let i = 0; i < off.width; i++) {
            if (px[(j * off.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j }
          }
        }
      } catch { /* รูปข้ามโดเมนอ่านพิกเซลไม่ได้ → ใช้ทั้งกรอบ */ }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = off.width - 1; y1 = off.height - 1 }
      const bx = x0 / z0 + x, by = y0 / z0 + y, bw = (x1 - x0 + 1) / z0, bh = (y1 - y0 + 1) / z0
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      let shown = false
      const draw = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = Math.max(1, Math.round(cv.clientWidth * dpr)), H = Math.max(1, Math.round(cv.clientHeight * dpr))
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
        const Z = Math.min(W / bw, H / bh) * 0.9
        const i = still ? 0 : Math.floor(((performance.now() - t0) / 1000) * 30) % frames.length
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, W, H)
        renderSAMFrame(ctx, frames[i], sam.images, sprites, (W - bw * Z) / 2 - bx * Z, (H - bh * Z) / 2 - by * Z, Z)
        if (!shown) { shown = true; setReady(true) }
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      draw()
    }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [code, visible])
  return (
    <canvas ref={ref} aria-hidden className={`absolute inset-0 w-full h-full ${dim ? 'brightness-75 saturate-50' : ''}`}
      style={{ opacity: ready ? 1 : 0, transition: 'opacity .3s' }} />
  )
}
