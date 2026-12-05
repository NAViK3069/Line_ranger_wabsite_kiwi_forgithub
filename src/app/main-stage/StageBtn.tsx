'use client'

// ====================================================
// ปุ่มด่านของเกม (สเตจหลัก) — ใช้ร่วมกันระหว่าง /main-stage กับ /exp-calculator
//   ปกติ: ปุ่มตามซีซั่นของพื้นที่ (1 area · 2 area2 · อื่นๆ area3) · Hard / Extreme: area_hard_mode
//   atlas ทั้งหมดอยู่บนเว็บเรา (hd/area หรือสำเนา res-mirror.json) — ไม่ผ่าน Worker
// ====================================================

import type { TIcon } from '@/lib/infinityTower'
import type { StageMode } from '@/lib/mainStage'
import { GameIcon, useIconUrl } from '../infinity-tower/atlas'

/** ปุ่มด่านของเกมตามโหมด (ปกติ = ทอง · Hard = ม่วง · Extreme = ส้ม · บอส = แดงหัวกะโหลก) + ตัวเลขของโหมดนั้น */
export type Btn = { on: TIcon; off: TIcon; boss: TIcon; bossOff: TIcon; num: (d: string) => TIcon }
/** โหมดปกติ: ปุ่มต่างกันตามซีซั่นของพื้นที่ (1 = ทอง · 2 = ฟ้า · 3 = ทองแบบใหม่) */
const SEASON_BTN: Record<number, Btn> = {
  1: {
    on: { atlas: 'area', frame: 'area-btn-on.png' }, off: { atlas: 'area', frame: 'area-btn-off.png' },
    boss: { atlas: 'area', frame: 'area-btn-boss-on.png' }, bossOff: { atlas: 'area', frame: 'area-btn-boss-off.png' },
    num: d => ({ atlas: 'area', frame: `area-num-0${d}.png` }),
  },
  2: {
    on: { atlas: 'area2', frame: 'area2-btn-on.png' }, off: { atlas: 'area2', frame: 'area2-btn-off.png' },
    boss: { atlas: 'area2', frame: 'area2-btn-boss-on.png' }, bossOff: { atlas: 'area2', frame: 'area2-btn-boss-off.png' },
    num: d => ({ atlas: 'area', frame: `area2-num-0${d}.png` }),
  },
}
export const BTN: Record<StageMode, Btn> = {
  normal: {
    on: { atlas: 'area3', frame: 'area3-btn-on.png' }, off: { atlas: 'area3', frame: 'area3-btn-off.png' },
    boss: { atlas: 'area3', frame: 'area3-btn-boss-on.png' }, bossOff: { atlas: 'area3', frame: 'area3-btn-boss-off.png' },
    num: d => ({ atlas: 'area3', frame: `area3-num-0${d}.png` }),
  },
  hard: {
    on: { atlas: 'areahard', frame: 'area-btn-hard-on.png' }, off: { atlas: 'areahard', frame: 'area-btn-hard-off.png' },
    boss: { atlas: 'areahard', frame: 'area-btn-hard-boss-on.png' }, bossOff: { atlas: 'areahard', frame: 'area-btn-hard-boss-off.png' },
    num: d => ({ atlas: 'areahard', frame: `area-num-hard-0${d}.png` }),
  },
  extreme: {
    on: { atlas: 'areahard', frame: 'area-btn-extreme-on.png' }, off: { atlas: 'areahard', frame: 'area-btn-extreme-off.png' },
    boss: { atlas: 'areahard', frame: 'area-btn-extreme-boss-on.png' }, bossOff: { atlas: 'areahard', frame: 'area-btn-extreme-boss-off.png' },
    num: d => ({ atlas: 'areahard', frame: `area-num-extreme-0${d}.png` }),
  },
}

/** ปุ่มของพื้นที่ (โหมด + ซีซั่นของพื้นที่ปกติ) */
export const btnFor = (mode: StageMode, season: number): Btn => (mode === 'normal' ? SEASON_BTN[season] ?? BTN.normal : BTN[mode])

export function Digit({ icon }: { icon: TIcon }) {
  const url = useIconUrl(icon)
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" draggable={false} style={{ height: '100%', width: 'auto', maxWidth: 'none', margin: '0 -1px' }} /> : null
}

/**
 * ภาพปุ่มด่าน + เลขด่าน (ตัวเลขของเกม) — กล่องสัดส่วน 90:76 เท่าปุ่มในเกม
 * ด่านบอส = ปุ่มหัวกะโหลก (ไม่มีเลข แบบในเกม) · on = ปุ่มสว่าง
 */
export function StageBtnArt({ b, no, boss, on = true, className = '' }: { b: Btn; no: number; boss: boolean; on?: boolean; className?: string }) {
  return (
    <span className={`relative block aspect-[90/76] ${className}`}>
      <GameIcon icon={on ? (boss ? b.boss : b.on) : (boss ? b.bossOff : b.off)} className="absolute inset-0 w-full h-full" />
      {!boss && (
        <span className="absolute inset-x-0 top-[22%] h-[38%] flex items-center justify-center" style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.6))' }}>
          {String(no).split('').map((d, i) => <Digit key={i} icon={b.num(d)} />)}
        </span>
      )}
    </span>
  )
}
