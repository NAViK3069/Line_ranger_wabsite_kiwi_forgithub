'use client'

// ====================================================
// StageParts — ชิ้นส่วนที่หน้าด่านใช้ร่วมกัน (Main Stage / Special Stage)
//   หัวข้อ · ชิป · ไอคอนของ · รายการรางวัล · ตารางศัตรู · เงื่อนไขช่วงศัตรู
// ====================================================

import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { TEnemy, TIcon, TItem, TReward, TText } from '@/lib/infinityTower'
import type { MSEnemy, MSTrigger, MSWave } from '@/lib/mainStage'
import { GameIcon } from '../infinity-tower/atlas'
import type { Lang } from '@/i18n/langs'
import { pickText } from '@/i18n/langs'

export type L = Lang
export type Tfn = (th: string, en: string) => string
export const fmt = (n: number) => n.toLocaleString('en-US')
export const tx = (t: Partial<TText> | undefined | null, lang: L) => pickText(t, lang)
export const ELEMENT_ICON: Record<string, string> = { fire: 'fire', water: 'water', tree: 'wood', wood: 'wood', light: 'light', dark: 'dark' }
export const TYPE_ICON: Record<string, string> = { STR: '/gacha/images/Str.png', AGI: '/gacha/images/Agi.png', INT: '/gacha/images/Int.png' }
export const thumbOf = (code: string): TIcon => ({ url: `${LERICO_ORIGIN}/res/${code}/${code}-thum.png` })

export const TRIGGER_TONE: Record<MSTrigger, string> = {
  START: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30',
  FRONT: 'bg-sky-500/15 text-sky-200 ring-sky-400/30',
  ENEMY_HP: 'bg-rose-500/15 text-rose-200 ring-rose-400/30',
  BOSS_HP: 'bg-red-500/20 text-red-200 ring-red-400/40',
  TIME: 'bg-amber-500/15 text-amber-200 ring-amber-400/30',
  SPECIAL: 'bg-fuchsia-500/15 text-fuchsia-200 ring-fuchsia-400/30',
}
export function triggerText(w: MSWave, T: Tfn) {
  switch (w.trigger) {
    case 'START': return T('เริ่มด่าน', 'Battle start')
    case 'FRONT': return T(`เมื่อเรนเจอร์บุกถึง ${w.value}% ของสนาม`, `When Rangers reach ${w.value}% of the field`)
    case 'ENEMY_HP': return T(`เมื่อ HP ป้อมศัตรูเหลือ ${w.value}%`, `When the enemy castle drops to ${w.value}% HP`)
    case 'BOSS_HP': return T(`เมื่อ HP บอสเหลือ ${w.value}%`, `When the boss drops to ${w.value}% HP`)
    case 'TIME': return T(`เมื่อผ่านไป ${w.value} วินาที`, `After ${w.value} seconds`)
    default: return T(`เงื่อนไขพิเศษ (${w.value})`, `Special condition (${w.value})`)
  }
}

export function H({ children, icon }: { children: React.ReactNode; icon?: TIcon }) {
  return (
    <h4 className="relative mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-300">
      {icon && <GameIcon icon={icon} size={22} />}{children}
    </h4>
  )
}

export function Chip({ icon, label, children }: { icon?: TIcon; label: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/45 pl-1 pr-2.5 h-7 text-[12.5px] text-white ring-1 ring-white/10 backdrop-blur" title={label} aria-label={label}>
      {icon && <GameIcon icon={icon} className="w-5 h-5" />}{children}
    </span>
  )
}

export function ItemIcon({ icon, alt, className }: { icon: TIcon | null | undefined; alt: string; className: string }) {
  if (!icon) return <span className={`inline-flex items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-white/10 ${className}`}><span className="material-icons-round text-[18px] text-gray-400">inventory_2</span></span>
  return <GameIcon icon={icon} alt={alt} className={className} />
}

export function RewardList({ list, data, lang, cols = 1 }: { list: TReward[]; data: { items: Record<string, TItem> }; lang: L; cols?: 1 | 2 }) {
  return (
    <ul className={`relative text-[13px] ${cols === 2 ? 'grid grid-cols-2 gap-x-3 gap-y-1.5' : 'space-y-1.5'}`}>
      {list.map((r, i) => {
        const it = data.items[r.item]
        return (
          <li key={i} className="flex items-center gap-2">
            <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="w-9 h-9" />
            <span className="flex-1 min-w-0 truncate text-amber-50">{tx(it?.name, lang)}</span>
            <span className="font-[family-name:var(--font-line)] text-[15px] text-white">×{fmt(r.amount)}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function RewardGrid({ list, data, lang }: { list: TReward[]; data: { items: Record<string, TItem> }; lang: L }) {
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      {list.map((r, i) => {
        const it = data.items[r.item]
        return (
          <li key={i} className="flex items-center gap-2 rounded-lg bg-black/20 p-1.5 ring-1 ring-white/[0.06]" title={tx(it?.name, lang)}>
            <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="w-9 h-9 shrink-0" />
            <span className="min-w-0 flex-1 text-[12px] leading-tight text-gray-200 line-clamp-2">{tx(it?.name, lang)}</span>
            {r.amount > 1 && <span className="shrink-0 text-[12px] font-semibold text-white">×{fmt(r.amount)}</span>}
          </li>
        )
      })}
    </ul>
  )
}

export const respawn = (e: TEnemy) => (e.minSec === e.maxSec ? `${e.minSec}` : `${e.minSec}-${e.maxSec}`)
export const short = (n: number) => (n >= 1e9 ? `${Math.round(n / 1e8) / 10}B` : n >= 1e6 ? `${Math.round(n / 1e5) / 10}M` : n >= 1e4 ? `${Math.round(n / 100) / 10}K` : fmt(n))

export function EnemyList({ list, lang, T, onEnemy }: { list: MSEnemy[]; lang: L; T: Tfn; onEnemy: (e: TEnemy) => void }) {
  return (
    <>
      {/* มือถือ: การ์ด */}
      <ul className="sm:hidden divide-y divide-white/[0.06]">
        {list.map(e => (
          <li key={e.slot}>
            <button onClick={() => onEnemy(e)} className="w-full flex items-center gap-2.5 p-2 text-left active:bg-white/10">
              <GameIcon icon={thumbOf(e.unitCode)} className="w-11 h-11" />
              <span className="min-w-0 flex-1">
                <EnemyName e={e} lang={lang} />
                <span className="mt-1 grid grid-cols-4 gap-1 text-[10.5px] text-gray-400">
                  <span><b className="block text-[12px] font-semibold text-white">{short(e.hp)}</b>HP</span>
                  <span><b className="block text-[12px] font-semibold text-white">{short(Math.max(e.attack, e.specialAttack))}</b>{T('โจมตี', 'ATK')}</span>
                  <span><b className="block text-[12px] font-semibold text-white">{e.initDelay}{T('วิ', 's')}</b>{T('ออกแรก', 'First')}</span>
                  <span><b className="block text-[12px] font-semibold text-white">×{e.maxCount}</b>{T('สูงสุด', 'Max')}</span>
                </span>
              </span>
              <span className="material-icons-round text-gray-500">chevron_right</span>
            </button>
          </li>
        ))}
      </ul>
      {/* จอใหญ่: ตาราง */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="text-[11px] text-gray-400">
            <tr>
              <th className="px-3 py-1.5 text-left font-medium">{T('ศัตรู', 'Enemy')}</th>
              <th className="px-2 py-1.5 text-right font-medium">HP</th>
              <th className="px-2 py-1.5 text-right font-medium">{T('โจมตีกายภาพ', 'Phys ATK')}</th>
              <th className="px-2 py-1.5 text-right font-medium">{T('โจมตีเวท', 'Magic ATK')}</th>
              <th className="px-2 py-1.5 text-right font-medium">{T('ออกครั้งแรก', 'First')}</th>
              <th className="px-2 py-1.5 text-right font-medium">{T('เกิดใหม่ทุก', 'Respawn')}</th>
              <th className="px-3 py-1.5 text-right font-medium">{T('สูงสุด', 'Max')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map(e => (
              <tr key={e.slot} onClick={() => onEnemy(e)} tabIndex={0} role="button" aria-label={tx(e.name, lang)}
                onKeyDown={ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onEnemy(e) } }}
                className="border-t border-white/5 cursor-pointer transition-colors hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-400">
                <td className="px-3 py-1.5">
                  <span className="flex items-center gap-2">
                    <GameIcon icon={thumbOf(e.unitCode)} className="w-10 h-10" />
                    <EnemyName e={e} lang={lang} />
                  </span>
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums text-gray-100">{fmt(e.hp)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-gray-200">{e.attack ? fmt(e.attack) : '-'}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-gray-200">{e.specialAttack ? fmt(e.specialAttack) : '-'}</td>
                <td className="px-2 py-1.5 text-right text-gray-200">{e.initDelay}{T(' วิ', 's')}</td>
                <td className="px-2 py-1.5 text-right text-gray-200">{respawn(e)}{T(' วิ', 's')}</td>
                <td className="px-3 py-1.5 text-right text-gray-200">{fmt(e.maxCount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function EnemyName({ e, lang }: { e: MSEnemy; lang: L }) {
  const el = ELEMENT_ICON[e.element?.toLowerCase()]
  return (
    <span className="min-w-0 block">
      <span className="flex items-center gap-1.5">
        <span className="truncate text-[13.5px] text-white">{tx(e.name, lang)}</span>
        {e.unique && <span className="shrink-0 rounded bg-amber-400/85 px-1 text-[9.5px] font-bold leading-[1.5] text-black">UNIQUE</span>}
      </span>
      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-400">
        <span className="tabular-nums">Lv.{fmt(e.level)}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {TYPE_ICON[e.type] && <img src={TYPE_ICON[e.type]} alt={e.type} className="w-3.5 h-3.5" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {el && <img src={`/tierlist/el-${el}.png`} alt={e.element} className="w-3.5 h-3.5" />}
        {e.buff && <span className="rounded bg-rose-500/20 px-1 text-[10px] text-rose-200">{e.buff.type} +{fmt(e.buff.value)}</span>}
      </span>
    </span>
  )
}
