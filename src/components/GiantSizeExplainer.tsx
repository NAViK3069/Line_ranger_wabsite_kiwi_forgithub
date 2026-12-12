'use client'

// ====================================================
// GiantSizeExplainer — ความสามารถ "ไซส์ยักษ์" (aptitudeType COLOSSUS · ab236_colossus) จากตารางเกม
//
// libgame 12.4.4 (TIME_STACK 0xc969a8):
//   โบนัส = floor(เวลาการรบ ÷ (subBuffFactor × subRate)) × (buffFactor × buffRate)   — ไม่มีเพดาน
//   เวลาการรบ = นับจากเริ่มการรบ (ไม่ใช่ตอนลงสนาม) · ATK/MATK บวกรวมกับบัฟ % อื่น · HP เพิ่ม = floor(HP ฐาน × โบนัส)
//   ตัวคูณ (buffRate / subRate) จาก ability_stage_multiple_info ตามประเภทด่าน · ไม่มีแถว = ×1
//   ด่านหลัก (S) เลือกแถวตามความยาก (ตรงกันก่อน → แถวไม่ระบุความยาก → ×1)
// ====================================================

import { tr, trT } from '@/i18n/ui'
import { useMemo, useState } from 'react'
import type { AbilityGame } from '@/lib/rangerGameCalc'

type T2 = (th: string, en: string) => string

/** ชื่อประเภทด่าน (ability_stage_multiple_info.stageType) */
const STAGE: Record<string, { th: string; en: string }> = {
  S: { th: 'ด่านหลัก', en: 'Main Stage' },
  P: { th: 'PvP', en: 'PvP' },
  W: { th: 'กิลด์วอร์', en: 'Guild War' },
}
const DIFF: Record<string, { th: string; en: string }> = {
  NORMAL: { th: 'ปกติ', en: 'Normal' }, HARD: { th: 'ยาก', en: 'Hard' }, EXTREME: { th: 'เอ็กซ์ตรีม', en: 'Extreme' },
}
const STAT: Record<string, { th: string; en: string }> = {
  ATK: { th: 'พลังโจมตี', en: 'ATK' }, SP_ATK: { th: 'พลังเวทโจมตี', en: 'Magic ATK' }, HP: { th: 'พลังชีวิต', en: 'HP' },
}
const ORDER = ['ATK', 'SP_ATK', 'HP']

interface Mode { key: string; label: string; buffRate: number; subRate: number }

const pct = (v: number) => `${+(v * 100).toFixed(1)}%`
const secs = (v: number) => +v.toFixed(2)

/** ความสามารถนี้เป็นไซส์ยักษ์ไหม (ตัวหลักหรือตัวย่อยมี aptitudeType COLOSSUS) */
export function isGiantAbility(a: AbilityGame | undefined): boolean {
  return !!a && (a.aptitudeType === 'COLOSSUS' || (a.subs ?? []).some(s => s.aptitudeType === 'COLOSSUS'))
}

export default function GiantSizeExplainer({ ability, th }: { ability: AbilityGame; th: boolean }) {
  const T: T2 = (a, b) => (th ? a : tr(a, b))
  const stacks = useMemo(
    () => [ability, ...(ability.subs ?? [])].filter(s => s.actionType === 'TIME_STACK')
      .sort((a, b) => ORDER.indexOf(a.buffFactorType) - ORDER.indexOf(b.buffFactorType)),
    [ability],
  )
  // โหมดทั้งหมดที่มีตัวคูณในตาราง + "ด่านอื่นๆ" (ไม่มีแถว = ×1) — ทุกตัวย่อยในเกมใช้ตัวคูณชุดเดียวกัน
  const modes = useMemo<Mode[]>(() => {
    const out: Mode[] = [{ key: '', label: T('ด่านทั่วไป', 'Other stages'), buffRate: 1, subRate: 1 }]
    for (const r of stacks[0]?.stageRates ?? []) {
      const st = STAGE[r.stageType]
      const base = st ? trT(st) : r.stageType
      const d = r.difficulty ? DIFF[r.difficulty] : null
      out.push({
        key: `${r.stageType}:${r.difficulty}`,
        label: d ? `${base} ${trT(d)}` : base,
        buffRate: r.buffRate, subRate: r.subRate,
      })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stacks, th])
  const [t, setT] = useState(60)

  if (!stacks.length) return null
  const rateOf = (s: AbilityGame, m: Mode) => {
    const r = s.stageRates?.find(x => `${x.stageType}:${x.difficulty}` === m.key)
    return { step: s.buffFactor * (r?.buffRate ?? m.buffRate), period: s.subBuffFactor * (r?.subRate ?? m.subRate) }
  }
  // กันเศษทศนิยม (10 × 0.3 = 3.0000000000000004)
  const bonusAt = (step: number, period: number) => (period > 0 ? Math.floor(Math.max(0, t) / period + 1e-9) * step : 0)
  const sameStat = stacks.every(s => s.buffFactor === stacks[0].buffFactor && s.subBuffFactor === stacks[0].subBuffFactor)

  return (
    <div className="mt-2.5 rounded-lg bg-amber-400/[0.05] ring-1 ring-amber-400/25 p-2.5 sm:p-3">
      <div className="flex items-center gap-1.5 text-[13px] font-bold text-amber-200">
        <span className="material-icons-round text-[16px]">trending_up</span>
        {T('ค่าสถานะเพิ่มตามเวลาการรบ (ตามประเภทด่าน)', 'Stat growth over battle time (by stage type)')}
      </div>
      <p className="text-[11px] text-gray-400 mt-1 leading-snug">
        {T(
          'นับจากเวลาเริ่มการรบ ไม่ใช่ตอนลงสนาม · โบนัส = ปัดลง(เวลา ÷ ช่วงเวลา) × ค่าต่อขั้น ไม่มีเพดาน · พลังโจมตีบวกรวมกับบัฟ % อื่น · ลงสนามได้ทีละ 1 ตัวต่อฝั่ง',
          'Counted from battle start, not deploy time · bonus = floor(time ÷ interval) × step, no cap · ATK adds with other % buffs · only one Super Giant per side at a time',
        )}
      </p>

      {/* ตารางอัตราตามโหมด */}
      <div className="mt-2 overflow-x-auto rounded-md ring-1 ring-white/10">
        <table className="w-full text-[12px] sm:text-[13px]">
          <thead className="bg-white/[0.06] text-gray-300">
            <tr>
              <th className="text-left font-semibold px-2.5 py-1.5">{T('ประเภทด่าน', 'Stage type')}</th>
              <th className="text-left font-semibold px-2.5 py-1.5">{T('อัตรา', 'Rate')}</th>
              {(sameStat ? [stacks[0]] : stacks).map(s => (
                <th key={s.code} className="text-right font-semibold px-2.5 py-1.5 whitespace-nowrap">
                  {sameStat ? T(`โบนัส ณ ${t} วิ`, `Bonus @ ${t}s`) : `${(STAT[s.buffFactorType] ? trT(STAT[s.buffFactorType]) : undefined) ?? s.buffFactorType} @ ${t}s`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {modes.map(m => {
              const r0 = rateOf(stacks[0], m)
              return (
                <tr key={m.key}>
                  <td className="px-2.5 py-1.5 text-gray-100 whitespace-nowrap">{m.label}</td>
                  <td className="px-2.5 py-1.5 text-gray-300 whitespace-nowrap tabular-nums">
                    +{pct(r0.step)} / {secs(r0.period)} {T('วิ', 's')}
                  </td>
                  {(sameStat ? [stacks[0]] : stacks).map(s => {
                    const r = rateOf(s, m)
                    return (
                      <td key={s.code} className="px-2.5 py-1.5 text-right font-bold text-amber-200 tabular-nums">
                        +{pct(bonusAt(r.step, r.period))}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {sameStat && (
        <p className="text-[11px] text-gray-500 mt-1">
          {T('ใช้ค่าเดียวกันกับ', 'Same value for')} {stacks.map(s => (STAT[s.buffFactorType] ? trT(STAT[s.buffFactorType]) : undefined) ?? s.buffFactorType).join(' · ')}
        </p>
      )}

      {/* ตัวเลื่อนเวลา */}
      <label className="mt-2 flex items-center gap-2 text-[12px] text-gray-300">
        <span className="shrink-0">{T('เวลาการรบ', 'Battle time')}</span>
        <input type="range" min={0} max={300} step={1} value={t} onChange={e => setT(+e.target.value)}
          className="flex-1 accent-amber-400" aria-label={T('เวลาการรบ (วินาที)', 'Battle time (seconds)')} />
        <span className="w-12 text-right font-bold text-white tabular-nums">{t} {T('วิ', 's')}</span>
      </label>
    </div>
  )
}
