'use client'

// ====================================================
// DropCards — ของที่อาจได้รับแบบการ์ดในหน้าต่างเข้าด่านพิเศษของเกม
//   กรอบ = hd/special/special_stage_entry_ui specialstage_item_bg.png (100×120 px)
//   ดาวใต้ไอคอน = hd/common/star_layer com_level0<ชุด>_star01 × จำนวน (≤ 5) · ≥ 6 = ภาพดาวมีปีก com_level0<ชุด>_star0<n>
//   เหรียญ / ขนนก = ตัวเลขจำนวน (ไม่มีคอมมา) แทนดาว · ไอเทมที่ไม่มีเกรด (กล่อง/กาชาย่อย) = ชื่อของแทนดาว
// ====================================================

import type { TItem, TReward } from '@/lib/infinityTower'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, tx, type L } from '../main-stage/StageParts'

const star = (set: number, n: number) => ({ atlas: 'starlayer' as const, frame: `com_level0${set}_star0${n}.png` })

function Stars({ s }: { s: NonNullable<TItem['stars']> }) {
  if (s.n >= 6 && s.n <= 9) {
    // ภาพดาวมีปีก 94–198 × 50 px
    const w = { 6: 94, 7: 128, 8: 164, 9: 198 }[s.n as 6 | 7 | 8 | 9]
    return (
      <span className="block" style={{ width: (w / 50) * 16, height: 16 }}>
        <GameIcon icon={star(s.set, s.n)} className="w-full h-full" />
      </span>
    )
  }
  return (
    <span className="flex justify-center -space-x-[2px]">
      {Array.from({ length: Math.min(5, s.n) }, (_, i) => <GameIcon key={i} icon={star(s.set, 1)} className="w-[15px] h-[15px]" />)}
    </span>
  )
}

export default function DropCards({ list, items, lang, hl }: { list: TReward[]; items: Record<string, TItem>; lang: L
  /** ของที่เลือกในรางวัลของดาว (AreaRewards) → เน้นการ์ดนั้น */
  hl?: string | null }) {
  // มือถือ 4 ต่อแถว (2×4) · คอม 8 ต่อแถว (1×8)
  return (
    <ul className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2 sm:max-w-[848px]">
      {list.map((r, i) => {
        const it = items[r.item]
        const name = tx(it?.name, lang)
        return (
          <li key={i} title={r.amount > 1 ? `${name} ×${fmt(r.amount)}` : name} aria-label={name}
            className={`relative mx-auto w-full max-w-[96px] aspect-[100/120] rounded-lg transition ${hl ? (hl === r.item ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.5)]' : 'opacity-40') : ''}`}>
            <GameIcon icon={{ atlas: 'specialentry', frame: 'specialstage_item_bg.png' }} className="absolute inset-0 w-full h-full" />
            {/* ไอคอนของ — กลางกรอบส่วนบน */}
            <span className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[68%] aspect-square flex items-center justify-center">
              {it?.icon
                ? <GameIcon icon={it.icon} alt={name} className="w-full h-full" />
                : <span className="material-icons-round text-[28px] text-gray-400">inventory_2</span>}
            </span>
            {/* ดาว / จำนวน — ล่างของกรอบ */}
            <span className="absolute inset-x-1 bottom-[15%] flex justify-center">
              {r.amount > 1
                // เหรียญ / ขนนก: ตัวเลขใหญ่ไม่มีคอมมาแบบในเกม — ย่อขนาดตามจำนวนหลัก ไม่ให้ล้นกรอบ
                ? <span className="font-[family-name:var(--font-line)] leading-none text-amber-100 [text-shadow:0_0_2px_#4a2a00,0_1px_2px_#000,0_0_1px_#000]"
                    style={{ fontSize: String(r.amount).length > 8 ? 11 : String(r.amount).length > 6 ? 13 : 15 }}>{r.amount}</span>
                : it?.stars ? <Stars s={it.stars} />
                // กล่อง/ของที่ไม่มีเกรด: ชื่อของแทนดาว (ต่ำกว่าแถวดาวนิดหน่อย)
                : <span className="translate-y-[5px] line-clamp-2 text-center text-[10px] sm:text-[10.5px] font-semibold leading-[1.15] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">{name}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
