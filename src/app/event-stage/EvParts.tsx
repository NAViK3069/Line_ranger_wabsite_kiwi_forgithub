'use client'

// ====================================================
// ชิ้นส่วนของหน้า /event-stage
//   EvLevelButton  ปุ่มระดับแบบหน้าต่างเลือกระดับของเกม (res/event_stage_img/event_stage_level)
//   TowerRoute     ทางวิ่ง 0 → ระยะสุดทาง + ป้อมตามระยะ (event_stage_structure_area) · TowerCard ค่าพลังป้อม
//   PointCalc      คำนวณคะแนนต่อรอบจากสูตรของเกม (game_factor EVENT_STAGE_*)
//   (รางวัลอีเว้นท์ → RewardPopup.tsx)
// ====================================================

import { useState } from 'react'
import type { EvDiff, EvRules, EvStage, EvStructure } from '@/lib/eventStage'
import type { AtlasKey, TIcon } from '@/lib/infinityTower'
import { GameIcon } from '../infinity-tower/atlas'
import { SamLoop } from '../infinity-tower/TowerLoading'
import { fmt, short, type L, type Tfn } from '../main-stage/StageParts'
import { LABEL } from '../advent-stage/LevelChoice'

/** ค่าพลังที่ระดับ L (เหมือน evTowerAt ใน lib — lib ฝั่งเซิร์ฟเวอร์ import มาฝั่ง browser ไม่ได้) */
const towerAt = (s: EvStructure, level: number) => ({ hp: s.hp + s.hpDelta * (level - 1), atk: s.atk + s.atkDelta * (level - 1) })

export const DIFF_TONE: Record<EvDiff, string> = {
  easy: 'text-lime-200 bg-lime-500/15 ring-lime-300/35',
  normal: 'text-amber-200 bg-amber-500/15 ring-amber-300/35',
  hard: 'text-rose-200 bg-rose-500/15 ring-rose-300/35',
}
const BTN: Record<EvDiff, string> = { easy: 'advent_popup_level_very_easy.png', normal: 'eventstage_popup_level_normal.png', hard: 'eventstage_popup_level_hard.png' }

/** ตัวหนังสือระดับ (ภาพของเกม) ขนาดตามไฟล์ × scale */
export function EvLevelLabel({ diff, name, lang, scale = 0.5 }: { diff: EvDiff; name: string; lang: L; scale?: number }) {
  const [w, h] = LABEL[lang][diff]
  return (
    <span className="inline-flex shrink-0" style={{ width: w * scale, height: h * scale }}>
      <GameIcon icon={{ atlas: 'evlevel', frame: `ml_advent_popup_level_${diff}_${lang}.png` }} alt={name} className="w-full h-full" />
    </span>
  )
}

/** ค่าเข้าด่าน: ตั๋วสเตจ Event (needTicket · ไอเทม ni-17) + ขนนก (needHeart = ขนนกปกติ) */
/** แสงหลังปุ่มที่เลือก (สีตามปุ่ม) */
const GLOW: Record<EvDiff, string> = { easy: 'bg-lime-400', normal: 'bg-amber-400', hard: 'bg-orange-500' }
const TICKET_IC: TIcon = { atlas: 'evticket', frame: 'pop_bonus_icon_eventstage_ticket.png' }
const FEATHER_IC: TIcon = { atlas: 'commonui', frame: 'stage_feather_icon.png' }

export function EvLevelButton({ s, name, lang, T, on, onClick }: { s: EvStage; name: string; lang: L; T: Tfn; on: boolean; onClick: () => void }) {
  const [w, h] = LABEL[lang][s.diff]
  return (
    <button onClick={onClick} aria-pressed={on} aria-label={name}
      className={`group relative flex flex-col items-center gap-1.5 p-1.5 sm:p-2 transition-all ${on ? '' : 'opacity-60 saturate-[0.7] hover:opacity-90 hover:saturate-100'}`}>
      {/* ปุ่มที่เลือก: แสงเรืองจางๆ ด้านหลัง (ไม่มีกรอบ) */}
      <span aria-hidden className={`pointer-events-none absolute left-1/2 top-[36%] -translate-x-1/2 -translate-y-1/2 w-[58%] max-w-[72px] aspect-square rounded-full blur-xl transition-opacity ${on ? 'opacity-45' : 'opacity-0'} ${GLOW[s.diff]}`} />
      <span className={`relative block w-full max-w-[110px] md:max-w-[108px] lg:max-w-[118px] aspect-[133/142] transition-transform duration-150 ${on ? 'scale-[1.06] drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]' : 'group-hover:scale-[1.04] group-active:scale-[0.97]'}`}>
        <GameIcon icon={{ atlas: 'evlevel', frame: BTN[s.diff] }} className="absolute inset-0 w-full h-full" />
        <span className="absolute left-1/2 top-[69%] -translate-x-1/2 -translate-y-1/2 flex" style={{ width: `${(w / 132) * 100}%`, aspectRatio: `${w} / ${h}` }}>
          <GameIcon icon={{ atlas: 'evlevel', frame: `ml_advent_popup_level_${s.diff}_${lang}.png` }} alt={name} className="w-full h-full" />
        </span>
      </span>
      <span className={`rounded-full px-2.5 md:px-3.5 text-[12px] md:text-[14.5px] font-bold leading-6 md:leading-7 tabular-nums ring-1 ${DIFF_TONE[s.diff]}`}>{T(`คะแนน ×${s.point}`, `Points ×${s.point}`)}</span>
      <span className="flex items-center gap-1 md:gap-1.5 text-[12px] md:text-[15px] font-semibold text-gray-100 tabular-nums">
        <GameIcon icon={TICKET_IC} alt={T('ตั๋วสเตจ Event', 'Event Stage ticket')} className="h-[18px] md:h-[24px] w-auto" />×{s.needTicket}
        <span className="text-gray-500">/</span>
        <GameIcon icon={FEATHER_IC} alt={T('ขนนก', 'Feathers')} className="h-[18px] md:h-[24px] w-auto" />×{s.needHeart}
      </span>
    </button>
  )
}

// ── ป้อม ──

export const TOWER: Record<number, { th: string; en: string; sprite: string; tone: string; dot: string }> = {
  // type 4 = ป้อมเวท (แม่มด · ใบ้ใส่เรนเจอร์ effect วิ) — ผู้เล่นยืนยันในเกม ม.ค. 2026: ป้อม 1/4 ของระดับยาก (type 4) คือ Magic Tower
  4: { th: 'ป้อมเวท', en: 'Magic Tower', sprite: 'twm-ev02-body', tone: 'from-fuchsia-500/20 ring-fuchsia-300/30', dot: 'bg-fuchsia-400' },
  // type 5 = ป้อมโจมตีระยะใกล้ (ไม่มีเอฟเฟกต์ · ระยะ 50–150)
  5: { th: 'ป้อมโจมตี', en: 'Attack Tower', sprite: 'twm-ev03-body', tone: 'from-sky-500/20 ring-sky-300/30', dot: 'bg-sky-400' },
  6: { th: 'ป้อมความเร็ว', en: 'Speed Tower', sprite: 'twm-ev01-body', tone: 'from-amber-500/20 ring-amber-300/30', dot: 'bg-amber-400' },
  7: { th: 'ป้อมดีบัฟ', en: 'Debuff Tower', sprite: 'twm-ev04-body', tone: 'from-violet-500/25 ring-violet-300/30', dot: 'bg-violet-400' },
}
/** พิกัดในตาราง (event_stage.distance / event_stage_structure_area.location) → เมตรที่เกมแสดง
 *  เทียบกับที่ผู้เล่นวัดในเกม (ม.ค. 2026 ระดับยาก): 1800→~80 m · 3600→~185 · 5100→~270 · 7200→~390
 *  เส้นตรงที่พอดี: (พิกัด − 400) ÷ 17.5 → ป้อมสุดท้าย (HP ∞) ราว 989 m — ตรงกับคลิปที่ไปได้ 941 m และค่ากันโกง 900–1000 m ของ game_factor */
export const evMeters = (loc: number) => Math.max(0, Math.round((loc - 400) / 17.5))
/** ระยะไกลสุดที่ไปได้ = ป้อมสุดท้าย (พิกัดมากสุด) — ไม่มีป้อม = สุดทาง */
export const evMaxMeters = (s: EvStage) => evMeters(s.towers.length ? Math.max(...s.towers.map(t => t.loc)) : s.distance)

const towerName = (type: number, T: Tfn) => (TOWER[type] ? T(TOWER[type].th, TOWER[type].en) : `Tower ${type}`)

function effectText(st: EvStructure, T: Tfn): string | null {
  if (!st.effect) return null
  if (st.type === 4) return T(`ใบ้ ${st.effect} วิ (ใช้สกิลไม่ได้)`, `Silence ${st.effect}s (no skills)`)
  if (st.type === 6) return T(`ความเร็ว ${Math.round(st.effect * 100)}%`, `Speed ${Math.round(st.effect * 100)}%`)
  if (st.type === 7) return T(`ดีบัฟ ระดับ ${st.effect}`, `Debuff lv ${st.effect}`)
  return null
}

export function TowerRoute({ s, structures, T }: { s: EvStage; structures: Record<string, EvStructure>; T: Tfn }) {
  // สเกลถึงป้อมสุดท้าย (ไกลสุดที่ไปได้จริง) — ไม่ใช้ความยาวทางในตาราง ที่ยาวเกินป้อมสุดท้ายจนท้ายแถบโล่ง
  const max = evMaxMeters(s) || 1
  const pct = (m: number) => Math.min(100, (m / max) * 100)
  // ป้ายระยะ (PC): ป้อมที่ใกล้กันเกินไปให้ป้ายสลับลงแถวล่าง ไม่ให้ทับกัน
  let prev = -100, prevRow = 1
  const pins = s.towers.map((t, i) => {
    const st = structures[t.code]
    const m = evMeters(t.loc)
    const p = pct(m)
    const row = p - prev < 6.5 && prevRow === 0 ? 1 : 0
    prev = p; prevRow = row
    return { i, t, st, m, p, row }
  })
  const twoRows = pins.some(x => x.row)
  const ticks = Array.from({ length: Math.floor(max / 100) }, (_, k) => (k + 1) * 100).filter(v => v < max - 20)
  return (
    <div className="rounded-xl border border-white/10 bg-gradient-to-b from-[#2a1636] to-[#160d24] px-3 pt-3 pb-2.5 sm:px-4">
      <div className={`relative mx-3 h-[64px] ${twoRows ? 'md:h-[90px]' : 'md:h-[74px]'}`}>
        {/* ทาง: รางมืด + แถบไล่สี เขียว→เหลือง→แดง (ยิ่งไกลยิ่งยาก) */}
        <span aria-hidden className="absolute inset-x-0 top-[40px] h-2 -translate-y-1/2 overflow-hidden rounded-full bg-white/10 ring-1 ring-black/30">
          <span className="block h-full w-full bg-gradient-to-r from-emerald-400/80 via-amber-300/80 to-rose-400/80" />
        </span>
        {/* ขีดทุก 100 m */}
        {ticks.map(v => (
          <span key={v} aria-hidden className="absolute top-[47px] h-1.5 w-px -translate-x-1/2 bg-white/20" style={{ left: `${pct(v)}%` }} />
        ))}
        {/* จุดเริ่ม */}
        <span className="absolute left-0 top-[40px] flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-400 text-[10.5px] font-bold text-emerald-950 shadow-[0_0_10px_rgba(52,211,153,0.55)] ring-2 ring-[#1a1028]">S</span>
        <span className="absolute left-0 top-[58px] hidden -translate-x-1/2 text-[11px] font-semibold tabular-nums text-emerald-300/90 md:block">0 m</span>
        {pins.map(({ i, t, st, m, p, row }) => {
          const info = TOWER[st?.type ?? 0]
          const end = !!st?.end
          return (
            <div key={i} className="group" title={`${towerName(st?.type ?? 0, T)} Lv.${t.level} · ~${fmt(m)} m`}>
              {/* หมุด: เลขป้อม + ก้าน + จุดบนทาง */}
              <span className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${p}%` }}>
                <span className={`flex h-5 min-w-5 md:h-6 md:min-w-6 items-center justify-center rounded-full px-0.5 md:px-1 text-[10px] md:text-[11px] font-bold text-black ring-2 ring-[#1a1028] transition-transform group-hover:scale-110 ${end ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]' : info?.dot ?? 'bg-gray-300'}`}>
                  {end ? '🏁' : i + 1}
                </span>
                <span aria-hidden className="h-[17px] md:h-[11px] w-px md:w-0.5 bg-white/35" />
                <span aria-hidden className={`h-1.5 w-1.5 md:h-2.5 md:w-2.5 rounded-full ring-1 md:ring-2 ring-[#1a1028] ${end ? 'bg-white' : info?.dot ?? 'bg-gray-300'}`} />
              </span>
              {/* ระยะของป้อม (PC) */}
              <span className={`absolute hidden -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums md:block ${row ? 'top-[74px]' : 'top-[58px]'} ${end ? 'font-bold text-white' : 'font-semibold text-gray-300'}`}
                style={{ left: `${p}%` }}>
                {fmt(m)} m
              </span>
            </div>
          )
        })}
      </div>
      {/* มือถือ: แกนระยะ 0 / กลาง / สุดทาง */}
      <div className="mx-3 flex justify-between text-[10.5px] tabular-nums text-gray-400 md:hidden">
        <span>0 m</span><span>{fmt(Math.round(max / 2))} m</span><span className="font-semibold text-white">{fmt(max)} m</span>
      </div>
    </div>
  )
}

export function TowerCard({ i, t, st, T }: { i: number; t: EvStage['towers'][number]; st: EvStructure | undefined; T: Tfn }) {
  if (!st) return null
  const info = TOWER[st.type]
  const v = towerAt(st, t.level)
  const eff = effectText(st, T)
  return (
    <li className={`relative flex items-center gap-2.5 rounded-xl bg-gradient-to-r ${info?.tone ?? 'from-white/10 ring-white/10'} to-transparent p-2 ring-1`}>
      <span className="absolute left-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-black/50 px-1 text-[10px] font-bold text-white ring-1 ring-white/20">{i + 1}</span>
      {info && <SamLoop base={`special_middle_tower/${info.sprite}`} clip="idle" className="shrink-0 w-14 h-14 sm:w-16 sm:h-16" />}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-1.5 text-[13.5px] font-semibold text-white">
          {towerName(st.type, T)}
          <span className="text-[11px] font-bold text-amber-200">Lv.{t.level}</span>
          {st.end && <span className="rounded bg-white/15 px-1 text-[10px] font-bold uppercase text-white">{T('ป้อมสุดท้าย', 'Final')}</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11.5px] tabular-nums text-gray-300">
          <span><span className="text-rose-300/90">HP</span> {st.end ? '∞' : short(v.hp)}</span>
          {v.atk > 0 && <span><span className="text-orange-300/90">ATK</span> {short(v.atk)}</span>}
          <span><span className="text-gray-400">{T('ระยะ', 'At')}</span> ~{fmt(evMeters(t.loc))} m</span>
        </p>
        {eff && <p className="mt-0.5 text-[11.5px] text-sky-100/90">{eff}</p>}
      </div>
    </li>
  )
}

// ── คำนวณคะแนน ──

export function PointCalc({ s, rules, topPoint, T }: { s: EvStage; rules: EvRules; topPoint: number | null; T: Tfn }) {
  // ระยะเป็นเมตร (แบบที่เกมแสดง) · สูงสุด = ป้อมสุดท้าย
  const maxM = evMaxMeters(s)   // ไปได้ไกลสุด = ป้อมสุดท้าย (HP ∞)
  const [dist, setDist] = useState(Math.min(500, maxM))
  const [buff, setBuff] = useState(0)
  const [mul, setMul] = useState(1)
  const d = Math.max(0, Math.min(dist || 0, maxM))
  // สูตรเกม (หน้าผล EVENT STAGE RESULT): ระยะ × ระดับ × (1 + 0.1 × เรนเจอร์บัฟ) × ทวีคูณ — เช่น 941.1 m × 10 × 1.0 × 10 = 94,110
  const total = Math.floor(d * s.point * (1 + buff * rules.buffPerRanger) * mul)
  const gems = Math.round(d * mul * (s.gemRate ?? 0))   // ข้อมูลเก่ายังไม่มี gemRate → ไม่แสดง
  const runs = topPoint && total ? Math.ceil(topPoint / total) : null
  return (
    <section className="rounded-xl border border-amber-300/20 bg-gradient-to-br from-amber-400/[0.10] to-transparent p-3">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-amber-100/90">
        <span className="material-icons-round text-[18px] text-amber-300">calculate</span>{T('คำนวณคะแนนต่อรอบ', 'Points per run')}
      </p>
      <div className="space-y-3">
        {/* ระยะ: ช่องตัวเลข (−/+ ทีละ 10 m · พิมพ์ได้ · กดออกแล้วปัดเข้าช่วง) + ปุ่มระยะสูงสุด + แถบเลื่อน */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-gray-300">{T('ระยะทางที่ไปได้', 'Distance reached')}</span>
            <span className="flex items-center gap-1.5">
              <span className="flex h-9 items-stretch overflow-hidden rounded-lg bg-black/45 ring-1 ring-white/15 focus-within:ring-amber-300/80">
                <button type="button" onClick={() => setDist(Math.max(0, d - 10))} disabled={d <= 0} aria-label={T('ลด 10 m', 'Minus 10 m')}
                  className="flex w-8 items-center justify-center text-amber-200/80 hover:bg-white/10 disabled:opacity-30">
                  <span className="material-icons-round text-[18px]">remove</span>
                </button>
                <span className="flex items-baseline gap-0.5 border-x border-white/10 px-1.5">
                  <input type="text" inputMode="numeric" aria-label={T('ระยะทาง (เมตร)', 'Distance (m)')} value={dist}
                    onChange={e => setDist(Number(e.target.value.replace(/\D/g, '').slice(0, 5)) || 0)}
                    onBlur={() => setDist(d)} onFocus={e => e.target.select()}
                    className="w-[46px] self-center bg-transparent text-right font-[family-name:var(--font-line)] text-[16px] leading-none text-white tabular-nums focus:outline-none" />
                  <span className="self-center text-[11.5px] text-gray-400">m</span>
                </span>
                <button type="button" onClick={() => setDist(Math.min(maxM, d + 10))} disabled={d >= maxM} aria-label={T('เพิ่ม 10 m', 'Plus 10 m')}
                  className="flex w-8 items-center justify-center text-amber-200/80 hover:bg-white/10 disabled:opacity-30">
                  <span className="material-icons-round text-[18px]">add</span>
                </button>
              </span>
              <button type="button" onClick={() => setDist(maxM)} title={T('ไปถึงป้อมสุดท้าย', 'Reach the final tower')}
                className={`h-9 rounded-lg px-2 text-[11.5px] tabular-nums ring-1 transition-colors ${d >= maxM ? 'bg-amber-400/20 text-amber-100 ring-amber-300/50' : 'text-gray-300 ring-white/10 hover:bg-white/[0.06]'}`}>
                {T('สูงสุด', 'Max')} ~{fmt(maxM)} m
              </button>
            </span>
          </div>
          <input type="range" min={0} max={maxM} step={1} value={d} onChange={e => setDist(Number(e.target.value))}
            aria-label={T('ระยะทาง', 'Distance')} className="mt-2 w-full accent-amber-400" />
        </div>
        <label className="block">
          <span className="flex justify-between text-[12px] text-gray-300"><span>{T('เรนเจอร์บัฟในทีม', 'Buffed rangers in team')}</span><span className="tabular-nums text-white">{buff} {T('ตัว', '')} (+{Math.round(buff * rules.buffPerRanger * 100)}%)</span></span>
          <input type="range" min={0} max={rules.teamSize} step={1} value={buff} onChange={e => setBuff(Number(e.target.value))} className="mt-1 w-full accent-amber-400" />
        </label>
        <div>
          <span className="text-[12px] text-gray-300">{T('อัตราทวีคูณ', 'Multiplier')}</span>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {[1, 5, 10].map(m => (
              <button key={m} onClick={() => setMul(m)} aria-pressed={mul === m}
                className={`flex h-9 items-center justify-center rounded-lg ring-1 transition-colors ${mul === m ? 'bg-amber-400/25 ring-amber-300' : 'bg-black/25 ring-white/10 hover:bg-white/10'}`}>
                <GameIcon icon={{ atlas: 'evbattle', frame: `eventstage_number_info_${m}.png` }} alt={`x${m}`} className="h-[22px] w-auto" />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 rounded-lg bg-black/30 p-2.5 ring-1 ring-white/10">
        <p className="text-[11px] text-gray-400 tabular-nums">{fmt(d)} m × {s.point} × {(1 + buff * rules.buffPerRanger).toFixed(1)} × {mul}</p>
        <p className="font-[family-name:var(--font-line)] text-[26px] leading-tight text-amber-100 tabular-nums">{fmt(total)} <span className="text-[13px] text-amber-200/70">{T('คะแนน', 'pts')}</span></p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11.5px] text-gray-300 tabular-nums">
          <span className="inline-flex items-center gap-1"><GameIcon icon={TICKET_IC} alt={T('ตั๋วสเตจ Event', 'Event Stage ticket')} className="h-[15px] w-auto" />×{s.needTicket * mul}<GameIcon icon={FEATHER_IC} alt={T('ขนนก', 'Feathers')} className="ml-1 h-[15px] w-auto" />×{s.needHeart * mul}</span>
          {gems > 0 && <span className="inline-flex items-center gap-1"><GameIcon icon={{ atlas: 'commonui', frame: 'pop_gift_icon_gem_coin.png' }} alt={T('เพชร', 'Gems')} className="h-[15px] w-auto" />≈ +{fmt(gems)}</span>}
          {runs != null && <span>{T(`เล่นประมาณ ${fmt(runs)} รอบ ถึงรางวัลคะแนนสูงสุด (${short(topPoint!)})`, `≈ ${fmt(runs)} runs to the top point reward (${short(topPoint!)})`)}</span>}
        </p>
      </div>
    </section>
  )
}

// ── รางวัล ──

// ── ไอเทมจากป้อม ──

export function ItemOdds({ rules, T }: { rules: EvRules; T: Tfn }) {
  const p = rules.itemProb
  const none = Math.max(0, 100 - p.shell - p.shield - p.heal - p.speed)
  // สีประจำไอเทม (แถบสัดส่วน + ขอบช่อง) — ตามสีไอคอนของเกม
  const rows: { sam: string; th: string; en: string; v: number; bar: string; ring: string; glow: string }[] = [
    { sam: 'getitem_heal', th: 'ฟื้นฟูพลังชีวิต', en: 'Heal', v: p.heal, bar: 'bg-rose-400', ring: 'ring-rose-300/25', glow: 'from-rose-500/20' },
    { sam: 'getitem_shield', th: 'อมตะชั่วคราว', en: 'Invincible', v: p.shield, bar: 'bg-amber-400', ring: 'ring-amber-300/25', glow: 'from-amber-500/20' },
    { sam: 'getitem_speedup', th: 'เพิ่มความเร็ว', en: 'Speed up', v: p.speed, bar: 'bg-sky-400', ring: 'ring-sky-300/25', glow: 'from-sky-500/20' },
    { sam: 'getitem_shelling', th: 'ยิงถล่ม', en: 'Shelling', v: p.shell, bar: 'bg-fuchsia-400', ring: 'ring-fuchsia-300/25', glow: 'from-fuchsia-500/20' },
  ]
  return (
    // h-full + flex-col: ยืดสูงเท่าตัวคำนวณคะแนนข้างๆ (จอใหญ่) — ช่องไอเทมขยายเต็มที่ว่าง
    <section className="flex h-full flex-col rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <p className="mb-2.5 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-300">
        <span className="material-icons-round text-[18px] text-emerald-300">redeem</span>{T('ไอเทมเมื่อทำลายป้อม', 'Items from towers')}
      </p>
      {/* แถบสัดส่วนโอกาส (รวมไม่ได้ไอเทม) */}
      <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-white/10" role="img"
        aria-label={rows.map(r => `${T(r.th, r.en)} ${r.v}%`).join(', ') + `, ${T('ไม่ได้ไอเทม', 'No item')} ${none}%`}>
        {rows.map(r => <span key={r.sam} className={`${r.bar} border-r border-black/40 last:border-r-0`} style={{ width: `${r.v}%` }} />)}
        {none > 0 && <span className="bg-white/15" style={{ width: `${none}%` }} />}
      </div>
      <ul className="grid flex-1 grid-cols-2 gap-2">
        {rows.map(r => (
          <li key={r.sam} className={`relative flex items-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-br ${r.glow} to-black/30 p-2 ring-1 ${r.ring} lg:flex-col lg:justify-center lg:gap-1.5 lg:py-3`}>
            <GameIcon icon={{ atlas: `evit_${r.sam.slice(8)}` as AtlasKey, frame: `${r.sam}_74x76.png` }} alt={T(r.th, r.en)}
              className="shrink-0 w-11 h-11 lg:w-14 lg:h-14 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.5)]" />
            <span className="min-w-0 flex-1 lg:flex-none lg:text-center">
              <span className="block text-[12px] leading-tight text-gray-200 lg:text-[13px]">{T(r.th, r.en)}</span>
              <span className="block font-[family-name:var(--font-line)] text-[18px] leading-tight text-white tabular-nums lg:text-[22px]">{r.v}%</span>
            </span>
            <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 ${r.bar} opacity-70`} />
          </li>
        ))}
      </ul>
      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11.5px] text-gray-300">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 ring-1 ring-white/10">
          <span className="h-2 w-2 rounded-full bg-white/30" />{T(`ไม่ได้ไอเทม ${none}%`, `No item ${none}%`)}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 ring-1 ring-white/10">
          <span className="material-icons-round text-[15px] text-amber-300">more_time</span>{T(`ทำลายป้อม +${rules.bonusSec} วินาที`, `+${rules.bonusSec}s per tower destroyed`)}
        </span>
      </div>
    </section>
  )
}

export const elementName = (el: string, T: Tfn) => ({
  fire: T('ไฟ', 'Fire'), water: T('น้ำ', 'Water'), tree: T('ไม้', 'Wood'), light: T('แสง', 'Light'), dark: T('มืด', 'Dark'),
} as Record<string, string>)[el] ?? T('หลายธาตุ', 'Mixed')

export const titleIcon = (lang: L): TIcon => ({ atlas: 'evmain', frame: `ml_eventstage_title_${lang}.png` })
