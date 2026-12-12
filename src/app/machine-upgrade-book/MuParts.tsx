'use client'

// ====================================================
// ชิ้นส่วนของหน้า /machine-upgrade-book: ไอคอนหมวด · รูปแบบตัวเลข · ป้ายระดับ · ตัวเลือกเลเวล · แผ่นไม้แบบหน้าอัพเกรดในเกม
//   รูปทั้งหมดจาก atlas ของเกมใน public/gameres/hd/laboratory (upgrade_main_ui / .16 / ml_upgrade_main_ui_<ภาษา>.16)
// ====================================================

import { useEffect, useState } from 'react'
import type { TIcon, TText } from '@/lib/infinityTower'
import type { MachineUpgradeData, MuCat, MuTierKey } from '@/lib/machineUpgrade'
import { GameIcon, useIconUrl } from '../infinity-tower/atlas'
import { fmt, short, type L } from '../main-stage/StageParts'

export const PER = 99
export const TIER_ABBR: Record<MuTierKey, string> = { N: '', M: 'M', S: 'S', U: 'U', L: 'L', SL: 'SL' }
export const TIER_ORDER: MuTierKey[] = ['N', 'M', 'S', 'U', 'L', 'SL']

/** เลเวลรวม → [ระดับ 0–5, เลเวลในระดับ 1–99] */
export const split = (lv: number): [number, number] => {
  const t = Math.max(0, Math.min(5, Math.ceil(lv / PER) - 1))
  return [t, lv - t * PER]
}
export const join = (tier: number, w: number) => tier * PER + w
/** ป้ายเลเวลสั้นแบบ lerico: 36 · M25 · SL99 */
export const lvLabel = (lv: number) => { const [t, w] = split(lv); return `${TIER_ABBR[TIER_ORDER[t]]}${w}` }

// ── สีประจำระดับ (ป้ายในเกม upgrade_level_<ระดับ>_bg) ──
export const TIER_STYLE: Record<MuTierKey, { plate: TIcon | null; light: TIcon | null; chip: string; ring: string; text: string; band: string }> = {
  N: { plate: null, light: null, chip: 'bg-[#6b4a2b]', ring: 'ring-amber-200/30', text: 'text-amber-100', band: 'rgba(180,140,90,0.10)' },
  M: { plate: { atlas: 'upg', frame: 'upgrade_level_master_bg.png' }, light: { atlas: 'upg', frame: 'upgrade_light_master.png' }, chip: 'bg-[#c3272b]', ring: 'ring-red-300/50', text: 'text-red-50', band: 'rgba(230,60,60,0.10)' },
  S: { plate: { atlas: 'upg', frame: 'upgrade_level_super_bg.png' }, light: { atlas: 'upg', frame: 'upgrade_light_super.png' }, chip: 'bg-[#9b2fc4]', ring: 'ring-fuchsia-300/50', text: 'text-fuchsia-50', band: 'rgba(190,80,240,0.10)' },
  U: { plate: { atlas: 'upg', frame: 'upgrade_level_ultra_bg.png' }, light: { atlas: 'upg', frame: 'upgrade_light_ultra.png' }, chip: 'bg-[#3340a8]', ring: 'ring-indigo-300/50', text: 'text-indigo-50', band: 'rgba(90,110,240,0.12)' },
  L: { plate: { atlas: 'upg', frame: 'upgrade_level_legend_bg.png' }, light: { atlas: 'upg', frame: 'upgrade_light_legend.png' }, chip: 'bg-[#1d1d24]', ring: 'ring-amber-300/60', text: 'text-amber-200', band: 'rgba(250,200,80,0.08)' },
  SL: { plate: { atlas: 'upg', frame: 'upgrade_level_superlegend_bg.png' }, light: { atlas: 'upg', frame: 'upgrade_light_legend.png' } /* เกมไม่มีแสงของซุปเปอร์เลเจนด์ → ใช้ของเลเจนด์ */, chip: 'bg-gradient-to-r from-[#1d1424] to-[#3b1450]', ring: 'ring-pink-300/60', text: 'text-pink-100', band: 'rgba(240,100,220,0.10)' },
}

/** สีเน้นของแต่ละระดับ (แถบ/เส้น/ขีดใต้) */
export const TIER_ACCENT: Record<MuTierKey, string> = { N: '#b8925f', M: '#e5484d', S: '#b65cf0', U: '#5b6cf2', L: '#f2c14e', SL: '#f066d9' }

export const UI = {
  bg: { atlas: 'upg', frame: 'upgrade_main_bg.png' } as TIcon,
  coin: { atlas: 'upg16', frame: 'upgrade_main_coin.png' } as TIcon,
  lock: { atlas: 'upg', frame: 'upgrade_unit_info.png' } as TIcon,
  woodUp: { atlas: 'upg', frame: 'upgrade_unit_pattern_up.png' } as TIcon,
  woodMid: { atlas: 'upg', frame: 'upgrade_unit_pattern_mid.png' } as TIcon,
  woodBottom: { atlas: 'upg', frame: 'upgrade_unit_pattern_bottom.png' } as TIcon,
  shelf: { atlas: 'upg', frame: 'upgrade_main_unit_shelf.png' } as TIcon,
  /** ป้ายข้อความ "มาสเตอร์ อัพเกรด" ฯลฯ */
  tierBtn: (k: MuTierKey, lang: L): TIcon | null => {
    const n = { N: null, M: 'master', S: 'super', U: 'ultra', L: 'legend', SL: 'superlegend' }[k]
    return n ? { atlas: lang === 'th' ? 'upgml_th' : 'upgml_en', frame: `ml_upgrade_btn_${n}_${lang}.png` } : null
  },
}

// ── หมวด: ชื่อสั้น (ตามภาพตัวหนังสือในเกม ml_upgrade_main_*) · ไอคอน · รูปแบบตัวเลข ──
const item = (n: number): TIcon => ({ atlas: 'upg', frame: `upgrade_item_${String(n).padStart(2, '0')}.png` })
/** ขีปนาวุธ/ฐานในเกมเปลี่ยนรูปตามเลเวล (9 แบบ) — แบ่งช่วงเท่าๆ กันตามเลเวลสูงสุดของหมวด */
const stepIcon = (kind: 'missile' | 'tower', lv: number, max: number): TIcon =>
  ({ atlas: 'upg16', frame: `upgrade_${kind}_0${Math.max(1, Math.min(9, Math.ceil((lv / max) * 9)))}.png` })

interface CatMeta { n: TText; icon: (lv: number, max: number) => TIcon; f: (v: number) => string; group: 'base' | 'ranger' | 'type' | 'lucky' }
const pct = (v: number, d = 1) => `${v.toFixed(d)}%`
export const META: Record<string, CatMeta> = {
  ENRG_PRDN: { n: { th: 'อัตราการผลิตแร่', en: 'Production Rate' }, icon: () => ({ atlas: 'upg16', frame: 'upgrade_main_img_05.png' }), f: v => `${v.toFixed(1)}/s`, group: 'base' },
  ENRG_LMT: { n: { th: 'จำนวนแร่สูงสุด', en: 'Max Limit' }, icon: () => ({ atlas: 'upg16', frame: 'upgrade_main_img_07.png' }), f: v => fmt(Math.round(v)), group: 'base' },
  ATCK: { n: { th: 'พลังของขีปนาวุธ', en: 'Missile Power' }, icon: (lv, max) => stepIcon('missile', lv, max), f: v => fmt(Math.round(v)), group: 'base' },
  HP: { n: { th: 'พลัง (HP) ของฐาน', en: 'Tower HP' }, icon: (lv, max) => stepIcon('tower', lv, max), f: v => fmt(Math.round(v)), group: 'base' },
  ACQS_ENRG: { n: { th: 'ปริมาณแร่ที่ได้รับ', en: 'Mineral Gained' }, icon: () => item(1), f: v => pct(v * 100), group: 'base' },
  CHRG: { n: { th: 'เวลาในการชาร์จ', en: 'Recharge Time' }, icon: () => item(2), f: v => `${v.toFixed(2)}s`, group: 'base' },
  UNIT_ATCK: { n: { th: 'พลังโจมตีของเรนเจอร์', en: "Ranger's ATK" }, icon: () => item(3), f: v => `+${pct(v * 100, 0)}`, group: 'ranger' },
  UNIT_HP: { n: { th: 'พลังชีวิตของเรนเจอร์', en: "Ranger's HP" }, icon: () => item(4), f: v => `+${pct(v * 100, 0)}`, group: 'ranger' },
  DD_STR: { n: { th: 'ชนิดพลัง', en: 'Strength Type' }, icon: () => item(7), f: v => `-${pct(v * 100)}`, group: 'type' },
  IC_AGI: { n: { th: 'ชนิดความว่องไว', en: 'Agility Type' }, icon: () => item(6), f: v => `+${pct(v * 100)}`, group: 'type' },
  IMD_INT: { n: { th: 'ชนิดไหวพริบ', en: 'Intelligence Type' }, icon: () => item(5), f: v => `+${pct(v * 100)}`, group: 'type' },
  LCKY_CHANCE: { n: { th: 'ลัคกี้แชนส์', en: 'Lucky Chance' }, icon: () => item(8), f: v => pct(v), group: 'lucky' },
  LCKY_SALLY1: { n: { th: 'ลัคกี้มิสไซล์ 1', en: 'Lucky Missile 1' }, icon: () => item(9), f: v => `+${pct(v)}`, group: 'lucky' },
  LCKY_SALLY2: { n: { th: 'ลัคกี้มิสไซล์ 2', en: 'Lucky Missile 2' }, icon: () => item(10), f: v => `-${v.toFixed(2)}s`, group: 'lucky' },
  LCKY_SALLY3: { n: { th: 'ลัคกี้มิสไซล์ 3', en: 'Lucky Missile 3' }, icon: () => item(11), f: v => `+${v.toFixed(2)}s`, group: 'lucky' },
  TWR_RESIST: { n: { th: 'ลดความเสียหายป้อมปราการ', en: 'Tower Damage Reduction' }, icon: () => item(12), f: v => pct(v, 2), group: 'lucky' },
  SCND_LCKY_CHANCE: { n: { th: 'ดับเบิ้ลลัคกี้แชนส์', en: 'Double Lucky Chance' }, icon: () => item(13), f: v => pct(v, 2), group: 'lucky' },
}
/** ชนิดเรนเจอร์ของ 3 หมวดชนิด (ไอคอน STR/AGI/INT ของเว็บ) */
export const TYPE_OF: Record<string, string> = { DD_STR: '/gacha/images/Str.png', IC_AGI: '/gacha/images/Agi.png', IMD_INT: '/gacha/images/Int.png' }

export const catName = (c: MuCat, lang: L) => META[c.t]?.n[lang] ?? c.t
export const catIcon = (c: MuCat, lv = c.max) => META[c.t]?.icon(lv, c.max) ?? item(1)
export const fmtVal = (c: MuCat, v: number) => META[c.t]?.f(v) ?? String(v)
/** ค่าสถานะที่เลเวลรวม lv (ก่อนปลดล็อก = null · เกินสูงสุด = ค่าที่สูงสุด) */
export const valAt = (c: MuCat, lv: number): number | null => (lv < c.start ? null : c.val[Math.min(lv, c.max) - c.start])
/** ค่าใช้จ่ายของเลเวลเดียว (อัพ "ไปถึง" lv) */
export const stepCost = (c: MuCat, lv: number): number | null => (lv <= c.start || lv > c.max ? null : c.cost[lv - c.start - 1])
/** ค่าใช้จ่ายรวมจาก a → b (a < b) */
export function costBetween(c: MuCat, a: number, b: number): number {
  let s = 0
  for (let l = Math.max(a, c.start) + 1; l <= Math.min(b, c.max); l++) s += c.cost[l - c.start - 1]
  return s
}
export const tierOf = (lv: number): MuTierKey => TIER_ORDER[split(lv)[0]]
export const totalCost = (d: MachineUpgradeData) => d.cats.reduce((a, c) => a + c.cost.reduce((x, y) => x + y, 0), 0)

/** เหรียญ + จำนวน */
/** compact = จอเล็กแสดงแบบสั้น (833M) · จอ ≥ 640px แสดงเต็ม */
export function Coins({ n, className = '', big, compact }: { n: number; className?: string; big?: boolean; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`} title={fmt(n)}>
      <GameIcon icon={UI.coin} className={big ? 'h-6 w-6' : 'h-4 w-4'} />
      {n >= 1e6
        ? compact
          ? <><span className="sm:hidden">{short(n)}</span><span className="hidden sm:inline">{fmt(n)} <span className="text-[0.8em] opacity-60">({short(n)})</span></span></>
          : <>{fmt(n)} <span className="text-[0.8em] opacity-60">({short(n)})</span></>
        : fmt(n)}
    </span>
  )
}

/** ป้ายระดับแบบเกม (แผ่นป้ายสีของระดับ + ตัวอักษร) */
export function TierBadge({ k, d, lang, className = '' }: { k: MuTierKey; d: MachineUpgradeData; lang: L; className?: string }) {
  const st = TIER_STYLE[k]
  const name = d.tiers.find(t => t.k === k)?.n[lang] ?? k
  return (
    <span className={`relative inline-flex h-6 items-center justify-center overflow-hidden rounded-full px-2.5 text-[11px] font-bold ring-1 ${st.ring} ${st.text} ${st.chip}`}>
      <span className={`relative drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] ${className}`}>{TIER_ABBR[k] ? `${TIER_ABBR[k]} · ` : ''}{name}</span>
    </span>
  )
}

/** ป้ายเลเวลสั้น (M25) สีประจำระดับ */
export function LvChip({ lv, className = '' }: { lv: number; className?: string }) {
  const k = tierOf(lv), st = TIER_STYLE[k]
  return <span className={`inline-flex min-w-[42px] justify-center rounded-md px-1.5 text-[11.5px] font-bold leading-5 tabular-nums ring-1 ${st.chip} ${st.ring} ${st.text} ${className}`}>{lvLabel(lv)}</span>
}

/**
 * ตัวเลือกเลเวล = ระดับ (ปกติ/M/S/U/L/SL) + เลเวลในระดับ 1–99 · คืนค่าเลเวลรวม
 * min/max = ช่วงที่เลือกได้ (ระดับนอกช่วงไม่แสดง · เลเวลถูกหนีบให้อยู่ในช่วง)
 */
export function LevelPicker({ value, min, max, onChange, d, lang, label }: {
  value: number; min: number; max: number; onChange: (lv: number) => void; d: MachineUpgradeData; lang: L; label: string
}) {
  const [t, w] = split(value)
  const tMin = split(min)[0], tMax = split(max)[0]
  const clamp = (lv: number) => Math.max(min, Math.min(max, lv))
  const lo = t === tMin ? split(min)[1] : 1
  const hi = t === tMax ? split(max)[1] : PER
  return (
    <span className="inline-flex min-w-0 items-center gap-1" role="group" aria-label={label}>
      <select value={t} aria-label={`${label} — ${lang === 'th' ? 'ระดับ' : 'tier'}`} onChange={e => onChange(clamp(join(Number(e.target.value), w)))}
        className={`h-9 w-[58px] shrink-0 appearance-none rounded-lg px-1 text-center text-[13px] font-bold text-white ring-1 outline-none focus:ring-amber-300/70 ${TIER_STYLE[TIER_ORDER[t]].chip} ${TIER_STYLE[TIER_ORDER[t]].ring}`}>
        {TIER_ORDER.map((k, i) => i >= tMin && i <= tMax && (
          <option key={k} value={i} className="bg-[#2a1a0e] text-white" title={d.tiers[i]?.n[lang]}>{TIER_ABBR[k] || (lang === 'th' ? 'ปกติ' : 'Norm')}</option>
        ))}
      </select>
      <input type="number" inputMode="numeric" min={lo} max={hi} value={w} aria-label={`${label} — ${lang === 'th' ? 'เลเวล' : 'level'}`}
        onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && e.target.value !== '') onChange(clamp(join(t, Math.max(1, Math.min(PER, Math.round(n)))))) }}
        className="h-9 w-[52px] shrink-0 rounded-lg bg-black/40 px-1.5 text-center text-[14px] font-bold tabular-nums text-white ring-1 ring-white/15 outline-none focus:ring-amber-300/70" />
      <span className="shrink-0 text-[11px] text-amber-100/60 tabular-nums">/{hi}</span>
    </span>
  )
}

/**
 * ลายไม้ upgrade_unit_pattern_mid.png (เฉพาะเนื้อไม้ ไม่เอาขอบข้าง) ต่อกัน 3 แผ่น (372×264) เป็นภาพเดียว
 */
let stripPromise: Promise<string | null> | null = null
export function useWoodStrip() {
  const mid = useIconUrl(UI.woodMid)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!mid) return
    let live = true
    stripPromise ??= new Promise<string | null>(res => {
      const im = new Image()
      im.onload = () => {
        const cv = document.createElement('canvas')
        // ตัดขอบข้างของแผ่น (เงาโปร่ง 8px + ขอบเข้ม 4px ต่อข้าง) → เหลือเนื้อไม้ x 12–383 (กว้าง 372) ให้เต็มหัวหน้าต่าง
        cv.width = 372 * 2; cv.height = 88 * 3 * 2
        const g = cv.getContext('2d')
        if (!g) return res(null)
        g.scale(2, 2)
        for (let i = 0; i < 3; i++) g.drawImage(im, 12, 0, 372, 88, 0, i * 88, 372, 88)
        res(cv.toDataURL('image/png'))
      }
      im.onerror = () => res(null)
      im.src = mid
    })
    stripPromise.then(u => { if (live) setUrl(u) })
    return () => { live = false }
  }, [mid])
  return url
}

/** แผ่นไม้ = ลายไม้ upgrade_unit_pattern_mid ต่อซ้ำแนวตั้ง (แบบเดียวกับหัวหน้าต่างรายละเอียด) */
export function WoodPanel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const wood = useWoodStrip()
  const bg = wood ? { backgroundImage: `url(${wood})`, backgroundSize: '100% auto', backgroundRepeat: 'repeat-y' } : undefined
  return (
    <div className={`relative rounded-[14px] bg-[#ac6536] shadow-[0_6px_14px_rgba(0,0,0,0.45)] ring-1 ring-[#5c2a0e] ${className}`} style={bg}>
      {children}
    </div>
  )
}
