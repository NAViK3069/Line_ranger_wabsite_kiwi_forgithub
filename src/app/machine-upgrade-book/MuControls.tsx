'use client'

/**
 * ส่วนควบคุมบนสุดของเครื่องคิดเลข (สไตล์เดียวกับ /exp-calculator):
 *   • TierLevelControl — ปุ่มระดับ 6 ปุ่ม (ป้ายระดับของเกม) + ปุ่ม −10 / − / ช่องพิมพ์ / + / +10
 *   • PlayerPanel — การ์ด "เลเวลผู้เล่น"
 *   • SummaryPanel — "รวมทั้งหมด" + "ตั้งเลเวลปัจจุบันทุกหมวด" + เริ่มใหม่ ในการ์ดเดียว
 */
import { useEffect, useState } from 'react'
import type { MachineUpgradeData, MuTierKey } from '@/lib/machineUpgrade'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, short, type L, type Tfn } from '../main-stage/StageParts'
import { badge, useHold } from './MuCard'
import { join, LvChip, lvLabel, PER, split, TIER_ORDER, TIER_STYLE, UI, WoodPanel } from './MuParts'
import { tr } from '@/i18n/ui'

const TIER_TH: Record<MuTierKey, string> = { N: 'ปกติ', M: 'มาสเตอร์', S: 'ซุปเปอร์', U: 'อัลตร้า', L: 'เลเจนด์', SL: 'ซุปเปอร์เลเจนด์' }
const TIER_EN: Record<MuTierKey, string> = { N: 'Normal', M: 'Master', S: 'Super', U: 'Ultra', L: 'Legend', SL: 'Super Legend' }
/** ชื่อบนปุ่ม (สั้น ไม่ให้ตัดคำ) — ชื่อเต็มอยู่ใน title */
const TIER_BTN_TH: Record<MuTierKey, string> = { ...TIER_TH, SL: 'ซ.เลเจนด์' }
const TIER_BTN_EN: Record<MuTierKey, string> = { ...TIER_EN, SL: 'S.Legend' }

/** ระดับ + เลเวลในระดับ → คืนเลเวลรวม (หนีบอยู่ใน min–max) */
export function TierLevelControl({ value, min, max, onChange, lang, T, label, compact }: {
  value: number; min: number; max: number; onChange: (lv: number) => void; lang: L; T: Tfn; label: string
  /** แบบย่อ: ปุ่มระดับเป็นป้ายอย่างเดียว (ไม่มีชื่อ) */
  compact?: boolean
}) {
  const [t, w] = split(value)
  const clamp = (lv: number) => Math.max(min, Math.min(max, lv))
  const tMin = split(min)[0], tMax = split(max)[0]
  const lo = t === tMin ? split(min)[1] : 1
  const hi = t === tMax ? split(max)[1] : PER
  const [text, setText] = useState(String(w))
  useEffect(() => { setText(String(w)) }, [w])
  const hold = useHold()
  const step = (n: number) => onChange(clamp(join(t, Math.max(lo, Math.min(hi, w + n)))))

  const btn = 'shrink-0 flex h-10 items-center justify-center rounded-lg text-gray-200 transition active:scale-95 hover:bg-white/10 disabled:opacity-30 disabled:active:scale-100'
  return (
    <div className="space-y-2" role="group" aria-label={label}>
      <div role="radiogroup" aria-label={T('ระดับ', 'Tier')} className={`grid gap-1.5 ${compact ? 'grid-cols-6' : 'grid-cols-3 sm:grid-cols-6 lg:grid-cols-3'}`}>
        {TIER_ORDER.map((k, i) => {
          const on = i === t, can = i >= tMin && i <= tMax, b = badge(k), st = TIER_STYLE[k]
          return (
            <button key={k} type="button" role="radio" aria-checked={on} disabled={!can} title={T(TIER_TH[k], TIER_EN[k])}
              onClick={() => onChange(clamp(join(i, w)))}
              className={`relative flex h-10 min-w-0 items-center justify-center gap-1 overflow-hidden rounded-xl px-1 text-[12px] font-semibold leading-tight ring-1 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-25 ${on ? `${st.ring} ring-2 text-white shadow-[0_4px_14px_-6px_rgba(255,255,255,0.45)]` : 'bg-white/[0.03] text-gray-400 ring-white/10 hover:bg-white/[0.07]'}`}>
              {on && <span className={`absolute inset-0 ${st.chip}`} />}
              {b && <GameIcon icon={b} className="relative h-7 w-6 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)]" />}
              {(!compact || !b) && <span className="relative truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">{tr(TIER_BTN_TH[k], TIER_BTN_EN[k])}</span>}
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center rounded-xl bg-black/40 ring-1 ring-white/10">
          <button type="button" className={`${btn} w-9 border-r border-white/10 rounded-r-none text-[12px] font-bold tabular-nums text-amber-200/90`} disabled={w <= lo} {...hold(() => step(-10))} aria-label={T('ลด 10', 'Decrease by 10')}>−10</button>
          <button type="button" className={`${btn} w-9`} disabled={w <= lo} {...hold(() => step(-1))} aria-label={T('ลด', 'Decrease')}><span className="material-icons-round text-[20px]">remove</span></button>
          <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
            <span className="text-[12px] text-gray-400">Lv.</span>
            <input type="text" inputMode="numeric" value={text} aria-label={`${label} — ${T('เลเวล', 'level')}`}
              onChange={e => {
                const s = e.target.value.replace(/\D/g, '').slice(0, 2); setText(s)
                if (s) onChange(clamp(join(t, Math.max(lo, Math.min(hi, Number(s))))))
              }}
              onBlur={() => setText(String(w))}
              className="h-10 w-9 bg-transparent text-center text-[17px] font-bold tabular-nums text-white outline-none" />
            <span className="text-[12px] tabular-nums text-gray-500">/{hi}</span>
          </label>
          <button type="button" className={`${btn} w-9`} disabled={w >= hi} {...hold(() => step(1))} aria-label={T('เพิ่ม', 'Increase')}><span className="material-icons-round text-[20px]">add</span></button>
          <button type="button" className={`${btn} w-9 border-l border-white/10 rounded-l-none text-[12px] font-bold tabular-nums text-amber-200/90`} disabled={w >= hi} {...hold(() => step(10))} aria-label={T('เพิ่ม 10', 'Increase by 10')}>+10</button>
        </div>
        <button type="button" onClick={() => onChange(max)} disabled={value >= max}
          className="h-10 shrink-0 rounded-xl bg-amber-400/15 px-3 text-[12.5px] font-bold text-amber-100 ring-1 ring-amber-300/40 transition active:scale-95 hover:bg-amber-400/25 disabled:opacity-30">MAX</button>
      </div>
    </div>
  )
}

/** ความกว้างของตัวเลข (หน่วย em ของฟอนต์ LineBold วัดจริง: ตัวเลข 0.64 · จุลภาค 0.3) + เผื่อ 3% */
const numEm = (str: string) => ([...str].reduce((a, ch) => a + (ch === ',' ? 0.3 : 0.64), 0) || 1) * 1.03

/**
 * แถบยอดรวม — แถวเต็มกว้างใต้หัวข้อเครื่องคิดเลข
 *   ทุกช่องจองขนาดคงที่ (ความสูงแถว · ความกว้างคอลัมน์ขวา · ป้ายจำนวนหมวด) → ตัวเลขเปลี่ยนแค่ "ขนาดตัวอักษร" ไม่มีอะไรขยับ
 *   ขนาดตัวเลข = min(34px, ความกว้างกล่อง ÷ ความยาวเลข) ผ่าน cqw
 */
export function TotalBar({ total, toMax, upgrading, cats, T }: { total: number; toMax: number; upgrading: number; cats: number; T: Tfn }) {
  const n = fmt(total)
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2b1d0d] via-[#1d140b] to-[#150f0a] ring-1 ring-amber-300/25 shadow-[inset_0_1px_0_rgba(255,220,150,0.08)]">
      <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_232px]">
        {/* ยอดรวม */}
        <div className="flex min-w-0 items-center gap-3 px-3.5 py-3 sm:px-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-black/35 ring-1 ring-amber-200/15">
            <GameIcon icon={UI.coin} fit="cover" className="h-10 w-10 drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex h-5 items-center justify-between gap-2 sm:justify-start sm:gap-2.5">
              <span className="text-[12.5px] font-semibold text-amber-100/80">{T('รวมทั้งหมด', 'Grand total')}</span>
              <span className="w-[96px] shrink-0 rounded-full bg-amber-300/10 py-0.5 text-center text-[11px] font-semibold tabular-nums text-amber-100 ring-1 ring-amber-300/25">
                {T(`อัพ ${upgrading}/${cats} หมวด`, `${upgrading}/${cats} to upgrade`)}
              </span>
            </div>
            {/* แถวตัวเลขสูงคงที่ 38px · ตัวเลขชิดล่างกลางแถว */}
            <div className="flex h-[38px] items-center [container-type:inline-size]">
              <p className="whitespace-nowrap font-[family-name:var(--font-line)] leading-none tabular-nums text-white"
                style={{ fontSize: `min(34px, calc(100cqw / ${numEm(n).toFixed(2)}))` }} title={n}>
                {n}
              </p>
            </div>
          </div>
        </div>
        {/* ข้อมูลรอง — ความกว้างคงที่ 232px (จอกว้าง) / แบ่งครึ่งเท่ากัน (มือถือ) */}
        <dl className="grid grid-cols-2 border-t border-amber-200/10 bg-black/20 text-[12px] sm:grid-cols-1 sm:border-l sm:border-t-0">
          <div className="flex min-w-0 flex-col justify-center px-3.5 py-2 sm:px-4">
            <dt className="text-[11px] text-gray-400">{T('แบบย่อ', 'Short')}</dt>
            <dd className="truncate font-bold tabular-nums text-amber-100">{short(total)}</dd>
          </div>
          <div className="flex min-w-0 flex-col justify-center border-l border-amber-200/10 px-3.5 py-2 sm:border-l-0 sm:border-t sm:px-4">
            <dt className="truncate text-[11px] text-gray-400">{T('อัพเต็มทุกหมวด', 'Max every category')}</dt>
            <dd className="flex items-center gap-1 truncate font-bold tabular-nums text-amber-100" title={fmt(toMax)}>
              <GameIcon icon={UI.coin} className="h-3.5 w-3.5 shrink-0" />{short(toMax)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

const card = 'rounded-3xl border border-white/10 bg-[#181026]/95 p-3 sm:p-4'
const head = 'flex items-center gap-2 font-[family-name:var(--font-line)] text-[16px] text-white'

export function PlayerPanel({ player, onChange, d, lang, T, unlocked, maxed }: {
  player: number; onChange: (lv: number) => void; d: MachineUpgradeData; lang: L; T: Tfn; unlocked: number; maxed: number
}) {
  const k = TIER_ORDER[split(player)[0]], st = TIER_STYLE[k], b = badge(k)
  return (
    <section className={`${card} relative flex h-full flex-col overflow-hidden`}>
      <div className="relative mb-3 flex items-center gap-2.5">
        {b && (
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-black/35 ring-1 ring-white/10">
            <GameIcon icon={b} className="h-9 w-8" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className={head}>{T('เลเวลผู้เล่น', 'Player level')}</h3>
          <p className="truncate text-[11.5px] text-gray-400">{T('แต่ละหมวดอัพได้ไม่เกินเลเวลนี้', 'No category can go above this')}</p>
        </div>
        <div className="text-right">
          <LvChip lv={player} className="!text-[14px] !leading-6" />
          <p className="mt-0.5 text-[11px] tabular-nums text-gray-400">{T('เลเวลรวม', 'Overall')} {player}</p>
        </div>
      </div>
      <div className="relative">
        <TierLevelControl value={player} min={1} max={d.levels} onChange={onChange} lang={lang} T={T} label={T('เลเวลผู้เล่น', 'Player level')} />
      </div>
      <div className="relative mt-3 grid grid-cols-2 gap-2 lg:mt-auto lg:pt-3">
        <Mini icon="lock_open" label={T('ปลดล็อกแล้ว', 'Unlocked')} value={`${unlocked} / ${d.cats.length}`} />
        <Mini icon="workspace_premium" label={T('อัพเต็มแล้ว', 'Maxed out')} value={`${maxed} / ${d.cats.length}`} />
      </div>
    </section>
  )
}

function Mini({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-black/30 px-3 py-2 ring-1 ring-white/10">
      <span className="material-icons-round text-[20px] text-amber-300">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-[11px] text-gray-400">{label}</span>
        <span className="block text-[15px] font-bold tabular-nums text-white">{value}</span>
      </span>
    </div>
  )
}

export function SetAllPanel({ d, lang, T, onSetAll, onReset }: {
  d: MachineUpgradeData; lang: L; T: Tfn; onSetAll: (lv: number) => void; onReset: () => void
}) {
  const [allLv, setAllLv] = useState(1)
  return (
    <section className={`${card} flex h-full flex-col gap-3`}>
      {/* ตั้งเลเวลปัจจุบันทุกหมวด */}
      <div className="flex items-center gap-2.5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-black/35 ring-1 ring-white/10">
          <span className="material-icons-round text-[24px] text-amber-300">done_all</span>
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={head}>{T('ตั้งเลเวลทุกหมวด', 'Set all categories')}</h3>
          <p className="truncate text-[11.5px] text-gray-400">{T('ตั้งเลเวลปัจจุบันของทุกหมวดทีเดียว', 'Set every current level at once')}</p>
        </div>
        <LvChip lv={allLv} className="!text-[14px] !leading-6" />
      </div>
      <div className="flex flex-1 flex-col">
        <TierLevelControl value={allLv} min={1} max={d.levels} onChange={setAllLv} lang={lang} T={T} label={T('เลเวลทุกหมวด', 'Level for all')} />
        <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
          <button type="button" onClick={() => onSetAll(allLv)}
            className="h-10 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[13.5px] font-bold text-[#3a1c06] shadow-[0_3px_0_#9a5a08] transition active:translate-y-[2px] active:shadow-[0_1px_0_#9a5a08] hover:brightness-105">
            {T(`ใช้ ${lvLabel(allLv)} กับทุกหมวด`, `Apply ${lvLabel(allLv)} to all`)}
          </button>
          <button type="button" onClick={onReset} aria-label={T('เริ่มใหม่', 'Reset')}
            className="flex h-10 items-center gap-1 rounded-xl bg-white/[0.06] px-3 text-[12.5px] text-gray-200 ring-1 ring-white/10 transition hover:bg-white/10 active:scale-95">
            <span className="material-icons-round text-[18px]">restart_alt</span>{T('เริ่มใหม่', 'Reset')}
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-gray-500 lg:mt-auto lg:pt-2">{T('หมวดที่เปิดทีหลังหรือตันก่อนจะถูกปรับให้อยู่ในช่วงของหมวดนั้นเอง', 'Each category is kept within its own range')}</p>
      </div>
    </section>
  )
}
