'use client'

// ====================================================
// AreaRewards — รางวัลทั้งหมดของดาว (คอม/แท็บเล็ต ใต้ข้อมูลดาว · มือถือไม่แสดง)
//   ของแต่ละชิ้น = ไอคอน + จุด 6 จุด (ด่าน 1–6): ม่วง = ดรอปในด่านนั้น · ทอง = รางวัลเคลียร์ครั้งแรกอย่างเดียว
//   กดของ → ปุ่มด่านที่มีของนี้ใหญ่ขึ้น ปุ่มอื่นมืดลง (PlanetLayer mark) · กดซ้ำ = ยกเลิก
// ====================================================

import type { TItem } from '@/lib/infinityTower'
import type { SpArea } from '@/lib/specialStage'
import { GameIcon } from '../infinity-tower/atlas'
import { tx, type L, type Tfn } from '../main-stage/StageParts'

/** ลำดับชนิดของ: เรนเจอร์ → วัสดุ → กล่อง/กาชาย่อย → อื่นๆ → เหรียญ/หัวใจ */
const RANK: Record<string, number> = { UNIT: 0, EV_MTRL: 1, MINI_GACHA: 2, COIN: 8, HEART: 8 }

export interface AreaItem { key: string; drop: Set<string>; first: Set<string> }

export function areaItems(a: SpArea): AreaItem[] {
  const m = new Map<string, AreaItem>()
  const get = (k: string) => m.get(k) ?? (m.set(k, { key: k, drop: new Set(), first: new Set() }), m.get(k)!)
  for (const s of a.stages) {
    for (const r of s.drops) get(r.item).drop.add(s.code)
    for (const r of s.first) get(r.item).first.add(s.code)
  }
  const rank = (k: string) => RANK[k.split(':')[0]] ?? 5
  return [...m.values()].sort((x, y) => rank(x.key) - rank(y.key)
    || (y.drop.size + y.first.size) - (x.drop.size + x.first.size) || x.key.localeCompare(y.key))
}

export default function AreaRewards({ a, list, items, lang, T, pick, onPick }: {
  a: SpArea; list: AreaItem[]; items: Record<string, TItem>; lang: L; T: Tfn
  pick: string | null; onPick: (key: string | null) => void
}) {
  if (!list.length) return null
  const cur = list.find(x => x.key === pick) ?? null
  const where = cur ? a.stages.filter(s => cur.drop.has(s.code) || cur.first.has(s.code)).map(s => s.idx) : []
  return (
    <div className="hidden sm:block mt-3 rounded-xl border border-white/10 bg-black/25 p-2.5">
      <div className="mb-2 flex items-center gap-2 min-h-6">
        <span className="material-icons-round text-[17px] text-fuchsia-300">redeem</span>
        <span className="text-[12px] font-semibold uppercase tracking-wider text-gray-300">{T('รางวัลในดาวนี้', 'Rewards on this planet')}</span>
        <span className="rounded-full bg-white/10 px-1.5 text-[11px] leading-5 text-gray-300 tabular-nums">{list.length}</span>
        {cur ? (
          <span className="ml-auto flex min-w-0 items-center gap-1.5 text-[12px]">
            <span className="truncate font-semibold text-amber-200">{tx(items[cur.key]?.name, lang)}</span>
            <span className="shrink-0 text-gray-400">· {T('ด่าน', 'Stage')} {where.join(', ')}</span>
            <button onClick={() => onPick(null)} aria-label={T('ยกเลิกไฮไลท์', 'Clear highlight')}
              className="shrink-0 flex items-center justify-center w-6 h-6 rounded-full text-gray-400 hover:bg-white/10 hover:text-white">
              <span className="material-icons-round text-[16px]">close</span>
            </button>
          </span>
        ) : (
          <span className="ml-auto hidden lg:inline text-[11.5px] text-gray-500">{T('กดของเพื่อดูว่าอยู่ด่านไหน', 'Pick an item to see its stages')}</span>
        )}
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {list.map(x => {
          const it = items[x.key]
          const name = tx(it?.name, lang)
          const on = pick === x.key
          return (
            <li key={x.key}>
              <button onClick={() => onPick(on ? null : x.key)} title={name} aria-label={name} aria-pressed={on}
                className={`group flex flex-col items-center gap-1 rounded-lg px-1.5 pt-1.5 pb-1 ring-1 transition
                  ${on ? 'bg-amber-400/15 ring-amber-300/70 shadow-[0_0_14px_rgba(251,191,36,0.35)]'
                    : pick ? 'bg-white/[0.03] ring-white/5 opacity-45 hover:opacity-100'
                    : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.08] hover:ring-white/25'}`}>
                <span className="flex items-center justify-center w-10 h-10">
                  {it?.icon
                    ? <GameIcon icon={it.icon} alt={name} className="w-full h-full transition-transform group-hover:scale-110" />
                    : <span className="material-icons-round text-[24px] text-gray-400">inventory_2</span>}
                </span>
                {/* ด่าน 1–6 */}
                <span className="flex gap-[3px]" aria-hidden>
                  {a.stages.map(s => (
                    <span key={s.code} className={`w-[5px] h-[5px] rounded-full ${x.drop.has(s.code) ? 'bg-fuchsia-400' : x.first.has(s.code) ? 'bg-amber-300' : 'bg-white/15'}`} />
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 flex items-center gap-3 text-[11px] text-gray-500">
        <span className="flex items-center gap-1"><span className="w-[6px] h-[6px] rounded-full bg-fuchsia-400" />{T('ดรอป', 'Drop')}</span>
        <span className="flex items-center gap-1"><span className="w-[6px] h-[6px] rounded-full bg-amber-300" />{T('เคลียร์ครั้งแรก', 'First clear')}</span>
        <span>{T('จุด = ด่าน 1-6', 'dots = stages 1-6')}</span>
      </p>
    </div>
  )
}
