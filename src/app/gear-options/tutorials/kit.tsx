'use client'

// ====================================================
// ชุดชิ้นส่วนร่วมของวิดีโอสอนออพชั่นเกียร์ (atk.tsx, hp.tsx, …)
//
// ทุกวิดีโอใช้โครงเรื่อง + เวลาเดียวกัน (TL) — ฉากสร้างจาก scripts/gear-options/scene-lib.cjs (const T ตรงกับ TL):
//   0–7.6      ชื่อหัวข้อ → การ์ดเกียร์ ไฮไลท์ค่าที่ทดสอบ (Basic ช่องแรก)
//   8.2–11.9   การ์ดเรนเจอร์เรา       12.5–15.9  การ์ดอีกฝั่ง
//   16.4–20.6  สูตรโจมตีปกติ (DEF)    20.8–24.2  รอบ 1 โจมตีปกติ ไม่ใส่เกียร์
//   24.4–29.3  สูตรสกิล (ต้านสกิล)     29.3–34.8  รอบ 2 สกิล ไม่ใส่เกียร์
//   34.8–38.7  ใส่เกียร์               38.7–42.3  รอบ 3 โจมตีปกติ ใส่เกียร์
//   42.4–47.8  รอบ 4 สกิล ใส่เกียร์    48–55      สรุป
// คิวในฉาก: atk_before / skill_before / atk_after / skill_after (CUE_IDS)
//
// หน่วยทุกอย่าง = พิกเซลเวที 1280×720 (ชั้นซ้อนถูกย่อ/ขยายตามกล่องวิดีโอ) — ตัวหนังสือใหญ่ไว้ ดูบนมือถือก็ยังอ่านได้
// ====================================================

import { trT } from '@/i18n/ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CanvasFxCtx, CanvasLayers, OverlayCtx } from '@/components/ScenePlayer'
import { apiFetch, DATA_BASE, gearEffectsFile, lericoProxy } from '@/lib/staticApi'
import { aggregateGearBonuses, type StatBonus, type StatBonusMap } from '@/lib/gearEffectParser'
import { gearLevelBadgeUrl, gearMaxLevel, recalcGearEffects } from '@/lib/gearLevelCalc'
import type { GearEffect, GearEffects } from '@/lib/pvpScraper'
import { assets, type RangerRuntime } from '@/anme/engine/assets'
import { clamp01, countUp, easeInOut, easeOut, easeOutBack, fmtInt, popStyle, prog, pulse, span } from './anim'
import { AtlasSprite, frameBBox, SamSprite } from './sam'

// ── ค่าคงที่ / เวลา ──────────────────────────────────

export const K = 18000                   // ค่าคงที่สูตรลดดาเมจจาก DEF
export const FPS = 30
export const GEAR_LEVEL = 5              // ระดับเกียร์ที่ใช้ทดสอบ (+5 = Basic เต็ม)

/** เวลาในวิดีโอ — ต้องตรงกับ const T ใน scripts/gear-options/scene-lib.cjs */
export const TL = {
  /** รีเลือดก่อนตีแต่ละรอบ (รอบ 1–4) */
  refill: [20.9, 29.45, 38.85, 42.65],
  /** จังหวะโดนของแต่ละรอบ ถ้ายังหาจากไทม์ไลน์ไม่ได้ */
  hitFallback: [22.32, 31.333, 40.42, 44.433],
  skillCard: [24.4, 29.3] as const,
  equip: 35.95,
  summary: 48.0,
  end: 55,
}
export const CUE_IDS = ['atk_before', 'skill_before', 'atk_after', 'skill_after'] as const
/** ตายแล้ว (นับจากจังหวะโดน): knockback → ค้างท่าสุดท้าย → ร่างจางหาย (อยู่ในฉาก) · วิญญาณออกจากร่าง + เสียงตายตอน soul (ตรงกับ DEATH ใน scene-lib.cjs) */
export const DEATH = { soul: 1.4, soulDur: 1.9 }

// ── ข้อมูล ────────────────────────────────────────────

export interface Skill { slot: string; code: string; name: string; description?: string; iconUrl?: string }
export interface RangerStats {
  id: string
  imageUrl: string
  playerMaxLevel: number | null
  /** ธาตุจากข้อมูลเกม (fire / water / wood / light / dark) */
  element?: string | null
  /** ชนิด STR / AGI / INT */
  category?: string | null
  baseStats: { phyAtk: number; magAtk: number; phyDef: number; magDef: number; hp: number }
  rates: { skillResistance: number }
  skills: Skill[]
}

/** ธาตุ → ไอคอน + ชื่อ (รูปและคำเดียวกับหน้า Ranger Book) */
const ELEMENTS: Record<string, { icon: string; th: string; en: string }> = {
  fire: { icon: '/gacha/images/Fire.png', th: 'ไฟ', en: 'Fire' },
  water: { icon: '/gacha/images/Water.png', th: 'น้ำ', en: 'Water' },
  wood: { icon: '/gacha/images/Tree.png', th: 'ไม้', en: 'Wood' },
  tree: { icon: '/gacha/images/Tree.png', th: 'ไม้', en: 'Wood' },
  light: { icon: '/gacha/images/Light.png', th: 'แสง', en: 'Light' },
  dark: { icon: '/gacha/images/Dark.png', th: 'มืด', en: 'Dark' },
}
export const elementOf = (r: RangerStats) => ELEMENTS[(r.element ?? '').trim().toLowerCase()] ?? null

/** ค่าพลังเลเวลเต็ม (ไฟล์เดียวกับ Ranger Book) */
export const loadStats = (id: string) =>
  apiFetch(`/api/meta/ranger-stats?id=${encodeURIComponent(id)}`).then(r => r.json() as Promise<RangerStats>)

/** ค่าเกียร์ที่ +5 (หรือ level ที่ระบุ เช่น +10 = Switchable เต็ม) (recalcGearEffects = ตัวเดียวกับสไลเดอร์ระดับในหน้าต่างเกียร์) + โบนัสรวมแบบ Ranger Book (เฉพาะ Basic) */
export async function loadGear(code: string, level = GEAR_LEVEL): Promise<{ gear: GearEffects; bonus: StatBonusMap }> {
  const fx = await fetch(`${DATA_BASE}/${gearEffectsFile(code)}`).then(r => r.json() as Promise<Record<string, GearEffects>>)
  const gear = recalcGearEffects(fx['5'], level) as GearEffects
  return { gear, bonus: aggregateGearBonuses([gear], [null]) }
}

export const totalAtk = (r: RangerStats) => r.baseStats.phyAtk + r.baseStats.magAtk

/**
 * ค่าพลังหลังใส่เกียร์แบบในเกม: ฐาน + ตัดเศษ(ฐาน × %รวม + ค่าบวกตรงรวม)
 *   % จากหลายแหล่งบวกกันก่อนแล้วค่อยคูณฐาน · เกมคิด float32 แล้วตัดเศษทิ้ง (ยืนยันจากโค้ดเกม)
 */
export function gearStat(base: number, b: StatBonus | undefined): number {
  if (!b) return base
  const f = Math.fround
  return base + Math.trunc(f(f(f(base) * f(b.pct)) + b.flat))
}

/** ชนิดช่องเกียร์ (ลำดับเดียวกับแถวช่องในเกม: อาวุธ · เกราะ · เครื่องประดับ) */
export type GearKind = 'weapon' | 'armor' | 'acc'
export const GEAR_KIND: Record<GearKind, { icon: string; th: string; en: string; slot: number }> = {
  weapon: { icon: '/gacha/images/gear_weapon.png', th: 'อาวุธ', en: 'Weapon', slot: 0 },
  armor: { icon: '/gacha/images/gear_armor.png', th: 'เกราะ', en: 'Armor', slot: 1 },
  acc: { icon: '/gacha/images/gear_accessory.png', th: 'เครื่องประดับ', en: 'Accessory', slot: 2 },
}

/** ดาเมจโจมตีปกติ 1 ส่วน (กายภาพ หรือ เวท) */
export interface HitPart { kind: 'phy' | 'mag'; atk: number; def: number; factor: number; dmg: number }
export interface NormalHit {
  parts: HitPart[]
  /** ดาเมจเพิ่มตาม HP ปัจจุบันของผู้ตี (HP_PER_DMG_NORMAL · ไม่ผ่าน DEF) — 0 = ไม่มี */
  extra: number
  total: number
}
/**
 * โจมตีปกติแบบในเกม (ยืนยันจากโค้ดเกม):
 *   ATK กายภาพ × K/(K + DEF กายภาพ)  +  ATK เวท × K/(K + DEF เวท)
 *   แต่ละส่วนลดด้วย DEF ของตัวเองแยกกันแล้วค่อยรวม · เกมคิดเป็น float32 แล้วตัดเศษทิ้ง
 *   ส่วนที่ ATK = 0 ไม่ต้องแสดง
 * 12.4.4 (libgame 0xccc5bc / 0xcedeb0): + ดาเมจเพิ่ม = ตัดเศษ(ΣHP_PER_DMG_NORMAL × HP ปัจจุบันของผู้ตี) — ไม่ผ่าน DEF
 *   (Spec+ "จู่โจมสะท้านปฐพี" SPC_acc_0010) · ไม่ส่ง opts = ไม่มีส่วนนี้ (เหมือนเดิม)
 */
export function normalHit(phyAtk: number, magAtk: number, d: { phyDef: number; magDef: number },
  opts?: { hpPerDmg?: number; curHp?: number }): NormalHit {
  const f = Math.fround
  const part = (kind: HitPart['kind'], atk: number, def: number): HitPart => {
    const factor = f(1 - f(def / f(K + def)))
    return { kind, atk, def, factor, dmg: Math.trunc(f(factor * atk)) }
  }
  const all = [part('phy', phyAtk, d.phyDef), part('mag', magAtk, d.magDef)]
  const parts = all.filter(p => p.atk > 0)
  const extra = opts?.hpPerDmg && opts.curHp ? Math.trunc(opts.hpPerDmg * opts.curHp) : 0
  return { parts, extra, total: all.reduce((a, p) => a + p.dmg, 0) + extra }
}
export const firstSkill = (r: RangerStats) => r.skills.find(k => k.slot === 'skill1') ?? r.skills[0]
/** ความแรงสกิลจากคำอธิบาย "ATK x 3000%" → 30 */
export function skillMultiplier(s: Skill): number {
  const m = (s.description ?? '').match(/ATK x ([\d.]+)%/)
  return m ? parseFloat(m[1]) / 100 : 1
}
export const switchableOf = (g: GearEffects, nameKey: string) => g.switchable?.allEffects.find(e => e.effect.nameKey === nameKey)?.effect ?? null
/**
 * Switchable (ค่าระดับสูงของเกียร์ 7★+) ที่เรนเจอร์ตัวนี้ใช้ได้จริง — ตามกฎเกม: เงื่อนไขต้องตรง (ไม่มีเงื่อนไข / ชนิด STR·AGI·INT / ธาตุ)
 *   ไม่ตรง = เกมไม่ใช้ค่านั้น (GEAR_STAT_NOT_TRIGGERED_BY_TYPE_MISMATCH) → โยน error ให้รู้ทันที ดีกว่าแสดงตัวเลขผิดเงียบๆ
 */
export function switchableFor(g: GearEffects, nameKey: string, r: RangerStats): GearEffect {
  const el = ({ wood: 'TREE', tree: 'TREE' } as Record<string, string>)[String(r.element).toLowerCase()] ?? String(r.element).toUpperCase()
  const o = g.switchable?.allEffects.find(e => e.effect.nameKey === nameKey && (e.trigType == null || e.trigType === r.category || e.trigType === el))
  if (!o) throw new Error(`${g.itemCode}: ${nameKey} ใช้กับ ${r.id} ไม่ได้ (เงื่อนไขไม่ตรง)`)
  return o.effect
}
export const gearIconUrl = (code: string) => lericoProxy(`https://rangers.lerico.net/res/gear_icon/${code}_icon.png`)
export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`
/** % ที่ไม่ปัดทิ้ง: ลงตัว = ไม่มีทศนิยม (30%) · ไม่ลงตัว = 1 ตำแหน่ง (79.8%) */
export const pctAuto = (v: number) => pct(v, Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 ? 0 : 1)

/**
 * ความเร็วโจมตีแบบเกม (ยืนยันจาก libgame.so):
 *   attackDelay ที่ใส่เกียร์ = ตัดเศษ(attackDelay + r × (−1/(1+r)) × attackDelay) ≈ attackDelay ÷ (1 + r)   (float32)
 *   r = Attack Speed รวม: Basic ทุกชิ้นบวกกัน + Switchable (ตรงเงื่อนไข) ที่สูงสุดตัวเดียว
 */
export function gearAttackDelay(delay: number, r: number): number {
  if (!r) return delay
  const f = Math.fround
  return Math.trunc(f(f(delay) + f(f(f(-1) / f(r + 1)) * f(delay) * f(r))))
}
/** ช่วงยิงจริง (วินาที) = max(attackDelay ÷ 30, ความยาวท่ายิง attack_ready + attack ÷ 30) — ยิงเร็วกว่าท่ายิงไม่ได้ */
export const attackInterval = (delayFrames: number, animFrames: number) => Math.max(delayFrames, animFrames) / 30

/** โหลดข้อมูลของวิดีโอครั้งเดียว */
export function useTutorialData<T>(load: () => Promise<T>) {
  const [d, setD] = useState<T | null>(null)
  const [err, setErr] = useState('')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load().then(setD).catch(e => setErr(String(e))) }, [])
  return { d, err }
}
export const LoadBox = ({ err, T }: { err: string; T: (th: string, en: string) => string }) => err
  ? <div className="aspect-video grid place-items-center text-red-300 text-sm">{T('โหลดข้อมูลไม่ได้', 'Failed to load data')}: {err}</div>
  : <div className="w-full aspect-video bg-black rounded-xl grid place-items-center text-gray-400 text-sm">Loading...</div>

// ── หน้าตาพื้นฐาน ─────────────────────────────────────

/** ผสมสีทีละนิดตามเวลา (k 0→1) — ไม่ให้สีตัวหนังสือเปลี่ยนแบบกระพริบทีเดียว */
type RGB = readonly [number, number, number]
export const mix = (a: RGB, b: RGB, k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * clamp01(k))).join(',')})`
export const C = { white: [255, 255, 255], amber100: [254, 243, 199], amber200: [253, 230, 138], blue100: [219, 234, 254] } as const

export const CARD = 'rounded-[22px] border-2 border-white/15 bg-[#0b1122] shadow-[0_24px_70px_-10px_rgba(0,0,0,0.9)]'

// ── กันล้นจอ (ข้อความภาษาอังกฤษมักยาวกว่าไทย) ──────────────
const STAGE_W = 1280
const STAGE_H = 720
const STAGE_MARGIN = 14

/**
 * การ์ดซ้อนวิดีโอที่ไม่มีทางล้นเวที 1280×720 — ใช้แทน <div className={`absolute … ${CARD}`}> ทุกการ์ด
 *   วัดขนาดจริงหลังจัดหน้า (offset* = ขนาดก่อน transform จึงไม่วนลูป) ถ้าสูง/กว้างเกินที่เหลือ → ย่อทั้งการ์ดลงพอดี
 *   ย่อจากขอบบนตรงกลาง (ตำแหน่งบนคงเดิม) · ตอน dev เตือนใน console ให้รู้ว่าการ์ดไหนแน่นไป
 */
export function FitCard({ className = '', style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !el.offsetHeight) return
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = el
    const cx = x + w / 2
    const fy = (STAGE_H - STAGE_MARGIN - Math.max(y, STAGE_MARGIN)) / h
    const fx = Math.min(cx - STAGE_MARGIN, STAGE_W - STAGE_MARGIN - cx) / (w / 2)
    const next = Math.max(0.5, Math.min(1, fy, fx))
    if (Math.abs(next - fit) > 0.004) {
      setFit(next)
      if (process.env.NODE_ENV === 'development' && next < 1) {
        console.warn(`[gear-options] การ์ดเกินจอ → ย่อเหลือ ${(next * 100).toFixed(0)}%:`, (el.textContent ?? '').slice(0, 60))
      }
    }
  })
  const tf = style?.transform ?? ''
  return (
    <div ref={ref} data-fit={fit.toFixed(3)} className={`absolute ${CARD} ${className}`}
      style={{ ...style, ...(fit < 1 ? { transform: `${tf} scale(${fit})`, transformOrigin: 'top center' } : {}) }}>
      {children}
    </div>
  )
}

/**
 * ข้อความ (หรือแถว) บรรทัดเดียวที่ย่อตัวเองให้พอดีความกว้างที่มี — แทนการขึ้นบรรทัดใหม่/ตัดคำ
 *   วัดความกว้างจริงที่ zoom 1 แล้วตั้ง CSS zoom ให้พอดี (ย่อทั้งตัวหนังสือ ไอคอน และระยะห่างพร้อมกัน) · ไม่ย่อเกิน min
 */
export function Fit1({ children, className = '', style, min = 0.55 }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; min?: number }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current
    if (!o || !i) return
    i.style.zoom = '1'
    const need = i.offsetWidth, avail = o.clientWidth
    if (need > avail + 0.5 && avail > 0) i.style.zoom = String(Math.max(min, avail / need))
  })
  return (
    <div ref={outer} className={`min-w-0 overflow-hidden ${className}`} style={style}>
      <div ref={inner} className="inline-flex items-center whitespace-nowrap align-top">{children}</div>
    </div>
  )
}
export const ICON = { atk: '/gacha/images/atk.png', hp: '/gacha/images/hp.png', def: '/gacha/images/def.png' }

/** แถวค่อยๆ เลื่อนเข้าจากซ้าย ตอนเวลา a */
export const step = (t: number, a: number) => ({ opacity: easeOut(prog(t, a, a + 0.4)), transform: `translateX(${(1 - easeOut(prog(t, a, a + 0.4))) * -24}px)` })

/** ขนาดเส้นกรอบ SVG — ตั้งผ่าน CSS (calc ในแอตทริบิวต์ width/height ของ SVG ใช้ไม่ได้ทุกเบราว์เซอร์) */
const RECT: React.CSSProperties = { width: 'calc(100% - 3px)', height: 'calc(100% - 3px)' }

/**
 * ไฮไลท์แบบ "โหลด": เส้นแสงวิ่งรอบกรอบ 0 → 100% (มีหัวแสงสว่างนำ) แล้วค่อยเป็นกรอบทองเต้นจังหวะปกติ
 * ใช้ครอบแถวที่ต้องการเน้น · at = วินาทีที่เริ่มวิ่ง
 */
export function Highlight({ t, at, dur = 0.9, radius = 16, children, className = '' }: {
  t: number; at: number | null; dur?: number; radius?: number; children: React.ReactNode; className?: string
}) {
  const on = at != null && t >= at
  const p = on ? easeInOut(prog(t, at!, at! + dur)) : 0
  const settle = on ? easeOut(prog(t, at! + dur * 0.85, at! + dur + 0.35)) : 0
  const g = 0.5 + 0.5 * pulse(t, 1.4)
  return (
    <div className={`relative rounded-2xl ${className}`}
      style={settle > 0 ? {
        background: `rgba(251,191,36,${(0.12 + 0.1 * g) * settle})`,
        boxShadow: `0 0 0 3px rgba(251,191,36,${(0.55 + 0.4 * g) * settle}), 0 0 ${26 + 16 * g}px rgba(251,191,36,${0.45 * g * settle})`,
      } : undefined}>
      {children}
      {on && p < 1 && (
        <svg className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
          <rect x="1.5" y="1.5" rx={radius} pathLength={100}
            fill="none" stroke="rgba(253,224,71,0.95)" strokeWidth="3.5" strokeDasharray={`${p * 100} 100`} strokeLinecap="round" style={RECT} />
          {/* หัวแสงวิ่งนำ */}
          <rect x="1.5" y="1.5" rx={radius} pathLength={100}
            fill="none" stroke="#fff" strokeWidth="6" strokeDasharray="3 97" strokeDashoffset={-(p * 100 - 3)} strokeLinecap="round"
            style={{ ...RECT, filter: 'drop-shadow(0 0 8px #fde047) drop-shadow(0 0 16px #f59e0b)' }} />
        </svg>
      )}
    </div>
  )
}

export function StatRow({ icon, label, value, parts, hlAt, dim, t, note }: {
  icon?: string; label: string; value?: string; hlAt?: number; dim?: boolean; t: number; note?: string
  /** แสดงหลายค่าซ้อนกันแทน value เช่น DEF กายภาพ / เวท */
  parts?: { label: string; value: string }[]
}) {
  const k = hlAt != null ? easeInOut(prog(t, hlAt, hlAt + 0.5)) : 0
  return (
    <Highlight t={t} at={hlAt ?? null} className="px-4 py-2.5">
      <div style={{ opacity: dim ? 0.55 : 1 }}>
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {icon && <img src={icon} alt="" className="w-10 h-10 shrink-0 object-contain" />}
          <Fit1 className="flex-1"><span className="text-[26px] text-gray-200 font-bold">{label}</span></Fit1>
          {parts
            ? <span className="ml-auto shrink-0 flex flex-col items-end gap-1">
                {parts.map(p => (
                  <span key={p.label} className="flex items-baseline gap-2 leading-none">
                    <span className="text-[19px] text-gray-400 font-bold">{p.label}</span>
                    <span className="text-[30px] font-black tabular-nums" style={{ color: mix(C.white, C.amber200, k) }}>{p.value}</span>
                  </span>
                ))}
              </span>
            : <span className="ml-auto shrink-0 whitespace-nowrap text-[38px] font-black tabular-nums leading-none" style={{ color: mix(C.white, C.amber200, k) }}>{value}</span>}
        </div>
        {note && <div className="text-[18px] text-gray-400 mt-0.5 pl-[52px]">{note}</div>}
      </div>
    </Highlight>
  )
}

/**
 * หลอดดาเมจ: เริ่มเต็ม 100% → ส่วนที่ถูกลด (สีเทาลายทาง) กินเข้ามาจากขวา เหลือส่วนสีที่ยังเหลืออยู่
 *   keep = สัดส่วนดาเมจที่เหลือ (0–1) · ป้ายใต้หลอด: ซ้าย = ที่เหลือ · ขวา = ที่ถูกลดไป
 */
export function DamageBar({ t, at, keep, keepCls, keepText, keepLabel, cutLabel }: {
  t: number; at: number; keep: number; keepCls: string; keepText: string; keepLabel: string; cutLabel: string
}) {
  const k = easeInOut(prog(t, at, at + 0.9))
  const cut = (1 - keep) * k
  const pctTxt = (v: number) => `${(v * 100).toFixed(2).replace(/\.?0+$/, '')}%`
  return (
    <div>
      <div className="relative h-6 rounded-full bg-white/10 overflow-hidden ring-1 ring-black/50">
        <div className={`absolute inset-y-0 left-0 bg-gradient-to-r ${keepCls}`} style={{ width: `${(1 - cut) * 100}%` }} />
        <div className="absolute inset-y-0 right-0 bg-slate-600"
          style={{ width: `${cut * 100}%`, backgroundImage: 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.10) 0 8px, transparent 8px 16px)' }} />
      </div>
      <div className="flex justify-between mt-1.5 text-[22px] font-bold tabular-nums" style={{ opacity: easeOut(prog(t, at + 0.5, at + 0.9)) }}>
        <span className={keepText}>■ {keepLabel} {pctTxt(keep)}</span>
        <span className="text-slate-400">{cutLabel} {pctTxt(1 - keep)} ■</span>
      </div>
    </div>
  )
}

// ── ช่องเกียร์ (res/gear_main) ─────────────────────────

const SLOT_KINDS = ['weapon', 'armor', 'acc'] as const
export const SLOT_W = 150    // ระยะห่างต่อช่องในแถว
export const SLOT_Y = 76     // กึ่งกลางกรอบช่องในแถว
/** กรอบช่องเรืองแสงสีส้มใน atlas ของ fx70-gear-slot (11 เฟรม) — เล่นครั้งเดียวตอนใส่เกียร์ */
const SLOT_GLOW = ['', '_2', '_3', '_4', '_5', '_6', '_7', '_8', '_9', '_10', '_11'].map(s => `fx70-gear-slot_106x112${s}.png`)
const GLOW_FPS = 16

/**
 * แถวช่องเกียร์ 3 ช่อง (หน้าตาแบบในเกม) · equip = ใส่ของลงช่องอาวุธตอนเวลา at → กรอบเรืองแสงส้มวูบเดียว (เฟรมจาก fx70-gear-slot) + แสงวาบ
 *   กรอบช่อง = gear_main_slot_bg · ป้ายทองแดงทับขอบบน = gear_main_slot_plate_bg + ไอคอนชนิดช่อง (ไม่มีข้อความ)
 *   ช่องว่าง = ไอคอนมืดแบบสลัก · ช่องที่ใส่ของแล้ว = ไอคอน _on เรืองแสง
 *   เกียร์ในช่อง = ป้ายเลเวลมุมบนขวา (เลเวลที่ใช้คิดค่าในวิดีโอ = GEAR_LEVEL) + ดาวใต้ไอคอน — แบบช่องเกียร์บนเว็บ
 */
export interface SlotGear { icon: string; grade: number; /** เลเวลของเกียร์ (ไม่ใส่ = GEAR_LEVEL) */ level?: number }
export type EquipSlot = SlotGear & { at: number; kind?: GearKind }
/** ชุดเกียร์ → ใส่ทีละช่องพร้อมอนิเมชัน (ห่างกัน stagger วินาที เรียง อาวุธ → เกราะ → เครื่องประดับ) */
export function equipSlots(slots: Partial<Record<GearKind, SlotGear>>, at: number, stagger = 0.15): EquipSlot[] {
  return (['weapon', 'armor', 'acc'] as GearKind[]).filter(k => slots[k]).map((k, i) => ({ ...slots[k]!, kind: k, at: at + i * stagger }))
}
export function GearSlots({ t, equip, filled }: {
  t: number; equip?: EquipSlot | EquipSlot[]
  /** ช่องที่ใส่ของอยู่แล้วตั้งแต่ต้น (ไม่มีแสงวาบ) เช่น เกียร์ของศัตรู */
  filled?: Partial<Record<GearKind, SlotGear>>
}) {
  return (
    <div className="relative mx-auto" style={{ width: SLOT_W * 3, height: 140 }}>
      {SLOT_KINDS.map((key, i) => {
        const cx = SLOT_W * i + SLOT_W / 2
        const eq = (Array.isArray(equip) ? equip : equip ? [equip] : []).find(e => i === GEAR_KIND[e.kind ?? 'weapon'].slot && t >= e.at) ?? null
        const pre = filled?.[(Object.keys(GEAR_KIND) as GearKind[]).find(k => GEAR_KIND[k].slot === i)!]
        // แสงช่องเล่นครั้งเดียว (ไม่วน) แล้วจางลงเหลือกรอบช่องปกติ
        const gi = eq ? Math.floor((t - eq.at) * GLOW_FPS) : -1
        const glowFrame = eq && gi < SLOT_GLOW.length ? SLOT_GLOW[gi] : null
        const glowAlpha = 1 - prog(gi, SLOT_GLOW.length - 4, SLOT_GLOW.length)
        const burst = eq ? 1 - prog(t, eq.at, eq.at + 0.5) : 0
        const pop = eq ? easeOutBack(prog(t, eq.at + 0.15, eq.at + 0.55)) : 0
        return (
          <div key={key}>
            <AtlasSprite atlas="gear_main/gear_common" name="gear_main_slot_bg.png" x={cx} y={SLOT_Y} scale={0.9} />
            {glowFrame && <AtlasSprite atlas="gear_main/fx70-gear-slot" name={glowFrame} x={cx} y={SLOT_Y} scale={1.05} alpha={glowAlpha} />}
            {burst > 0 && (
              <div className="absolute rounded-full" style={{
                left: cx, top: SLOT_Y, width: 60 + 160 * (1 - burst), height: 60 + 160 * (1 - burst), transform: 'translate(-50%,-50%)',
                opacity: burst, background: 'radial-gradient(circle, rgba(255,247,200,0.95), rgba(251,191,36,0.5) 45%, rgba(251,191,36,0) 70%)',
              }} />
            )}
            {pre && !eq && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={pre.icon} alt="" className="absolute w-[76px] h-[76px] object-contain"
                style={{ left: cx - 38, top: SLOT_Y + 6 - 38 }} />
            )}
            {eq && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={eq.icon} alt="" className="absolute w-[76px] h-[76px] object-contain"
                style={{ left: cx - 38, top: SLOT_Y + 6 - 38, transform: `scale(${pop})` }} />
            )}
            {/* ป้ายทองแดงทับขอบบนของกรอบ + ไอคอนชนิดช่อง */}
            <AtlasSprite atlas="gear_main/gear_common" name="gear_main_slot_plate_bg.png" x={cx} y={SLOT_Y - 52} scale={1.05} />
            <AtlasSprite atlas="gear_main/gear_common" name={`gear_main_slot_icon_${key}_on.png`} x={cx} y={SLOT_Y - 52} scale={0.9}
              style={eq || pre ? { filter: 'drop-shadow(0 0 6px rgba(253,224,71,0.9))' } : { filter: 'brightness(0.18) contrast(1.4)', opacity: 0.85 }} />
            {/* ป้ายเลเวลมุมบนขวา + ดาวใต้ไอคอน (โผล่ตามไอคอนตอนใส่ · วาดหลังป้ายทองแดงจะได้ไม่ถูกบัง) */}
            {(eq || pre) && (() => {
              const g = (eq ?? pre)!
              const a = eq ? pop : 1
              return (
                <>
                  {gearLevelBadgeUrl(g.level ?? GEAR_LEVEL) && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={gearLevelBadgeUrl(g.level ?? GEAR_LEVEL)!} alt="" className="absolute h-[32px] w-auto max-w-none"
                      style={{ left: cx + 48, top: SLOT_Y - 44, transform: `translate(-100%, 0) scale(${a})`, transformOrigin: 'right top', opacity: Math.min(1, a) }} />
                  )}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/gacha/images/${g.grade}star.png`} alt={`${g.grade}★`} className="absolute h-[22px] w-auto max-w-none"
                    style={{ left: cx, top: SLOT_Y + 32, transform: `translateX(-50%) scale(${a})`, opacity: Math.min(1, a) }} />
                </>
              )
            })()}
          </div>
        )
      })}
    </div>
  )
}

/** การ์ดค่าพลัง + ช่องเกียร์ของเรนเจอร์ */
export function RangerCard({ r, name, rows, s, x, y, tag, tagColor, slots, T }: {
  r: RangerStats; name: string; rows: React.ReactNode; s: ReturnType<typeof span>
  x: number; y: number; tag: string; tagColor: string; slots: React.ReactNode
  T: (th: string, en: string) => string
}) {
  if (!s.on) return null
  const el = elementOf(r)
  return (
    <FitCard className="w-[560px] p-5" style={{ left: x, top: y, ...popStyle(s, 34) }}>
      <div className="flex items-center gap-4 mb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lericoProxy(r.imageUrl)} alt="" className="w-[88px] h-[88px] shrink-0 rounded-2xl bg-white/5 object-contain" />
        <div className="min-w-0 flex-1">
          <Fit1><span className={`text-[18px] font-black px-3 py-0.5 rounded-lg ${tagColor}`}>{tag}</span></Fit1>
          <Fit1 className="mt-1"><span className="text-[32px] font-black text-white leading-tight">{name}</span></Fit1>
          {/* ธาตุ (ไอคอน + ชื่อ) หน้าเลเวล */}
          <div className="flex items-center gap-2 text-[20px] font-black">
            {el && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/[0.07] pl-0.5 pr-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={el.icon} alt="" className="w-7 h-7 object-contain" />
                <span className="text-white">{trT(el)}</span>
              </span>
            )}
            <span className="text-cyan-300">Lv.{r.playerMaxLevel ?? 'MAX'} · MAX</span>
          </div>
        </div>
      </div>
      <div className="space-y-2">{rows}</div>
      <div className="mt-3 pt-3 border-t-2 border-white/10">{slots}</div>
    </FitCard>
  )
}

/** ป้ายหัวรอบ (บนกลางจอ) */
export function Banner({ t, start, end, title, sub, color }: { t: number; start: number; end: number; title: string; sub: string; color: string }) {
  const s = span(t, start, end, 0.4, 0.35)
  if (!s.on) return null
  const e = easeOut(s.enter)
  return (
    <div className="absolute left-1/2 top-[26px]" style={{ opacity: s.alpha, transform: `translateX(-50%) translateY(${(1 - e) * -50}px)` }}>
      <div className={`px-10 py-3 rounded-3xl text-center whitespace-nowrap ${color} shadow-[0_14px_44px_-8px_rgba(0,0,0,0.85)]`}>
        <div className="text-[38px] font-black text-white leading-tight">{title}</div>
        <div className="text-[24px] text-white/90 font-bold tabular-nums">{sub}</div>
      </div>
    </div>
  )
}
export const BANNER_COLOR = {
  normalNoGear: 'bg-gradient-to-r from-slate-700 to-slate-600 border-2 border-white/15',
  skillNoGear: 'bg-gradient-to-r from-slate-700 to-fuchsia-900 border-2 border-white/15',
  normalGear: 'bg-gradient-to-r from-amber-600 to-orange-600 border-2 border-amber-200/40',
  skillGear: 'bg-gradient-to-r from-fuchsia-700 to-purple-700 border-2 border-fuchsia-200/40',
}

// ── ฉากเปิด: พื้นมืด + ชื่อหัวข้อ + การ์ดเกียร์ ───────────

export function Opening({ t, lang, T, title }: { t: number; lang: string; T: (th: string, en: string) => string; title: string }) {
  const dim = span(t, 0, 7.6, 0.01, 0.5)
  const s = span(t, 0.2, 2.4, 0.5, 0.4)
  return (
    <>
      {/* พื้นหลังมืดช่วงเปิด ให้การ์ดเด่น */}
      {dim.on && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(6,8,20,0.6),rgba(0,0,0,0.88))]" style={{ opacity: dim.alpha }} />}
      {s.on && (
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={popStyle(s, 40)}>
          <div className={`text-[30px] font-black text-amber-300/90 ${lang === 'en' || lang === 'id' ? 'tracking-[0.3em]' : 'tracking-normal'}`}>{T('ออพชั่นของอุปกรณ์', 'GEAR OPTION')}</div>
          {/* ชื่อยาว (เช่น อัตราความแม่นยำของทักษะ) ย่อให้อยู่บรรทัดเดียวในกรอบ 1160 px */}
          <Fit1 className="w-[1160px] text-center mt-3" min={0.45}>
            <span className="text-[112px] font-black text-white leading-tight whitespace-nowrap drop-shadow-[0_8px_30px_rgba(251,191,36,0.5)]">{title}</span>
          </Fit1>
          <div className="mt-5 h-[4px] bg-gradient-to-r from-transparent via-amber-300 to-transparent" style={{ width: 620 * easeOut(s.enter) }} />
        </div>
      )}
    </>
  )
}

/**
 * การ์ดเกียร์ (หน้าตาเดียวกับหน้าต่างเกียร์บนเว็บ) — ไฮไลท์ Basic ช่องแรก (ค่าที่ทดสอบ) ตอน 3.8 วิ
 *   แถวอื่นค่อยๆ มืด · แถวที่ทดสอบค่อยๆ ขยาย + เปลี่ยนสี (ไม่เด้งทีเดียว) · ลูกศร "ทดสอบค่านี้" ผูกกับแถวนั้น
 */
export function GearCard({ t, T, gear, icon, name, effName, switchable: switchableIn, kind = 'weapon', grade = 7, tested = [0], testSwitchable = false, level = GEAR_LEVEL }: {
  t: number; T: (th: string, en: string) => string; gear: GearEffects; icon: string; name: string
  /** ค่า Switchable ที่แสดง · null กับเกียร์ 7★+ = ใช้ค่าหลักของเกียร์ (แสดงจางๆ — วิดีโอทดสอบที่เลเวล 5 ไม่ได้ใช้ค่านี้) */
  effName: (e: GearEffect) => string; switchable: GearEffect | null
  kind?: GearKind; grade?: number
  /** ลำดับค่า Basic ที่วิดีโอนี้ทดสอบ (ไฮไลท์ทุกตัว · ลูกศรชี้กึ่งกลางกลุ่ม) */
  tested?: number[]
  /** ทดสอบค่า Switchable แทน Basic (เช่น อัพเกรดธาตุ ที่มีแต่ในช่อง Switchable) — ส่ง tested={[]} ด้วย */
  testSwitchable?: boolean
  /** เลเวลเกียร์ที่แสดง (ไม่ใส่ = GEAR_LEVEL) */
  level?: number
}) {
  const s = span(t, 2.1, 7.4, 0.55, 0.4)
  if (!s.on) return null
  const switchable = switchableIn ?? (grade >= 7 ? gear.switchable?.effect ?? null : null)
  const hl = t >= 3.8
  const hlK = easeInOut(prog(t, 3.8, 4.4))
  return (
    <FitCard className="left-[120px] top-[34px] w-[720px] p-6" style={popStyle(s, 40)}>
      <div className="flex items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={icon} alt="" className="w-[110px] h-[110px] shrink-0 object-contain drop-shadow-[0_8px_20px_rgba(56,189,248,0.45)]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={GEAR_KIND[kind].icon} alt="" className="h-9" />
            <span className="text-[24px] text-gray-300 font-bold">{trT(GEAR_KIND[kind])}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/gacha/images/${grade}star.png`} alt="" className="h-8" />
          </div>
          <Fit1><span className="text-[46px] font-black text-white leading-tight">{name}</span></Fit1>
        </div>
      </div>
      <div className="flex items-center justify-between mt-4 text-[22px]">
        <span className="text-gray-400 font-bold">{T('ค่าเกียร์ที่ระดับ', 'Gear level')}</span>
        <span className="text-amber-300 font-black">+{level}</span>
      </div>
      {/* หลอดเต็ม = เลเวลสูงสุดตามดาว (≤6★ = 5 · 7★ = 10 · 8★ = 15 · 9★ = 20) */}
      <div className="h-3 rounded-full bg-white/10 mt-2 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-amber-400 to-yellow-300" style={{ width: `${Math.min(1, level / gearMaxLevel(grade)) * 100 * easeOut(prog(t, 2.6, 3.4))}%` }} />
      </div>
      <div className="mt-4 rounded-2xl border-2 border-blue-400/30 bg-[#0f1d3a] p-3.5">
        <div className="text-[20px] font-black text-blue-200 tracking-wider mb-1.5 px-2">BASIC EFFECT</div>
        {gear.basic.map((e, i) => {
          const isTested = tested.includes(i)
          // ลูกศรอยู่ที่แถวแรกของกลุ่ม · ทดสอบหลายแถว → เลื่อนลงไปกึ่งกลางกลุ่ม (แถวละ ~44px)
          const arrowRow = i === tested[0]
          const arrowShift = (tested.length - 1) * 22
          return (
            <Highlight key={e.nameKey ?? e.name} t={t} at={isTested ? 3.8 : null} radius={12}>
              <div className="relative flex items-center justify-between px-3 py-1.5" style={isTested ? undefined : { opacity: 1 - 0.5 * hlK }}>
                <Fit1 className="flex-1"><span className="text-[28px] font-bold" style={{ color: isTested ? mix(C.blue100, C.amber100, hlK) : mix(C.blue100, C.blue100, 1) }}>{effName(e)}</span></Fit1>
                <span className="shrink-0 ml-4 whitespace-nowrap font-black tabular-nums"
                  style={isTested ? { color: mix(C.white, C.amber200, hlK), fontSize: 28 + 8 * hlK } : { color: 'white', fontSize: 28 }}>{e.value}</span>
                {arrowRow && hl && (
                  <div className="absolute left-full top-1/2 ml-6 flex items-center gap-2 whitespace-nowrap"
                    style={{ opacity: easeOut(prog(t, 4.6, 5.1)), transform: `translateY(calc(-50% + ${arrowShift}px)) translateX(${(1 - easeOut(prog(t, 4.6, 5.1))) * 40 + Math.sin(t * 5) * 6}px)` }}>
                    <span className="material-icons-round text-amber-300 text-[56px]">west</span>
                    <span className="px-4 py-2 rounded-xl bg-amber-400 text-[26px] font-black text-[#1a1200]">{tested.length > 1 ? T(`ทดสอบ ${tested.length} ค่านี้`, `Testing these ${tested.length}`) : T('ทดสอบค่านี้', 'Testing this')}</span>
                  </div>
                )}
              </div>
            </Highlight>
          )
        })}
      </div>
      {switchable && (
        <div className="mt-3 rounded-2xl border-2 border-orange-400/30 bg-[#2a1a10] p-3.5" style={testSwitchable ? undefined : { opacity: 1 - 0.5 * hlK }}>
          <div className="text-[20px] font-black text-orange-200 tracking-wider mb-1 px-2">SWITCHABLE EFFECT</div>
          <Highlight t={t} at={testSwitchable ? 3.8 : null} radius={12}>
            <div className="relative flex items-center justify-between gap-4 px-3 py-1">
              <Fit1 className="flex-1"><span className="text-[26px] font-bold" style={{ color: testSwitchable ? mix(C.amber100, C.amber100, 1) : undefined }}>{effName(switchable)}</span></Fit1>
              <span className="shrink-0 font-black text-white tabular-nums" style={{ fontSize: testSwitchable ? 28 + 8 * hlK : 28 }}>{switchable.value}</span>
              {testSwitchable && hl && (
                <div className="absolute left-full top-1/2 ml-6 flex items-center gap-2 whitespace-nowrap"
                  style={{ opacity: easeOut(prog(t, 4.6, 5.1)), transform: `translateY(-50%) translateX(${(1 - easeOut(prog(t, 4.6, 5.1))) * 40 + Math.sin(t * 5) * 6}px)` }}>
                  <span className="material-icons-round text-amber-300 text-[56px]">west</span>
                  <span className="px-4 py-2 rounded-xl bg-amber-400 text-[26px] font-black text-[#1a1200]">{T('ทดสอบค่านี้', 'Testing this')}</span>
                </div>
              )}
            </div>
          </Highlight>
        </div>
      )}
    </FitCard>
  )
}

// ── การ์ดสูตร ─────────────────────────────────────────

/** ป้าย DEF กายภาพ / เวท บนการ์ดเรนเจอร์ */
export const defParts = (r: RangerStats, T: (th: string, en: string) => string) => [
  { label: T('กายภาพ', 'PHY'), value: fmtInt(r.baseStats.phyDef) },
  { label: T('เวท', 'MAG'), value: fmtInt(r.baseStats.magDef) },
]

const PART_STYLE = {
  phy: { chip: 'bg-amber-500/20 text-amber-200 border-amber-400/50', bar: 'from-amber-500 to-yellow-300', text: 'text-amber-300' },
  mag: { chip: 'bg-sky-500/20 text-sky-200 border-sky-400/50', bar: 'from-indigo-500 to-sky-300', text: 'text-sky-300' },
} as const

/**
 * สูตรโจมตีปกติ 16.4–20.6 — แยกคิด กายภาพ / เวท คนละ DEF แล้วรวมกัน (แบบในเกม)
 *   แต่ละส่วน: ATK × K/(K + DEF) · หลอดแต่ละส่วนบอกว่าเหลือดาเมจกี่ % และ DEF ลดไปกี่ %
 */
export function NormalFormulaCard({ t, T, heading, defOwner, hit }: {
  t: number; T: (th: string, en: string) => string; heading: string
  /** "ของเป้าหมาย" / "ของเรา" — ต่อท้ายคำว่า DEF */
  defOwner: string
  hit: NormalHit
}) {
  const s = span(t, 16.4, 20.6, 0.5, 0.4)
  if (!s.on) return null
  const kindName = (k: HitPart['kind']) => (k === 'phy' ? T('กายภาพ', 'Physical') : T('เวท', 'Magical'))
  return (
    <FitCard className="left-1/2 top-[30px] w-[860px] -ml-[430px] px-7 py-6" style={popStyle(s, 36)}>
      <Fit1><span className="text-[24px] font-black text-sky-300">{heading}</span></Fit1>
      <div className="mt-2 flex items-center justify-center gap-4 text-white" style={step(t, 16.7)}>
        <span className="text-[34px] font-black">{T('ดาเมจ', 'Damage')} = ATK ×</span>
        <span className="inline-flex flex-col items-center text-[32px] font-black leading-tight">
          <span className="px-3">K</span>
          <span className="w-full h-[3px] bg-white" />
          <span className="px-3">K + DEF</span>
        </span>
        <span className="text-[22px] font-bold text-gray-400">K = {fmtInt(K)}</span>
      </div>
      <div className="mt-2 text-center text-[21px] font-bold text-gray-300" style={step(t, 17.0)}>
        {T('คิดแยก กายภาพ กับ เวท — แต่ละส่วนโดน DEF ชนิดเดียวกันลด แล้วค่อยรวมกัน', 'Physical and magical are reduced separately by their own DEF, then added')}
      </div>
      <div className="mt-3 space-y-3">
        {hit.parts.map((p, i) => {
          const st = PART_STYLE[p.kind]
          const a = 17.3 + i * 0.35
          return (
            <div key={p.kind} className="rounded-2xl bg-white/[0.04] px-4 py-2.5" style={step(t, a)}>
              <div className="flex items-center gap-4 text-[24px]">
                <Fit1 className="flex-1">
                  <span className="flex items-center gap-3">
                    <span className={`px-3 py-0.5 rounded-lg border-2 font-black ${st.chip}`}>{kindName(p.kind)}</span>
                    <span className="text-gray-300 font-bold">ATK</span><span className="font-black text-white tabular-nums">{fmtInt(p.atk)}</span>
                    <span className="text-gray-500">·</span>
                    <span className="text-gray-300 font-bold">DEF {defOwner}</span><span className="font-black text-rose-300 tabular-nums">{fmtInt(p.def)}</span>
                  </span>
                </Fit1>
                <span className="shrink-0 whitespace-nowrap text-[30px] font-black text-white tabular-nums" style={step(t, 18.7 + i * 0.2)}>= {fmtInt(p.dmg)}</span>
              </div>
              <div className="mt-1.5">
                <DamageBar t={t} at={17.8 + i * 0.2} keep={p.factor} keepCls={st.bar} keepText={st.text}
                  keepLabel={T('ดาเมจที่เหลือ', 'Damage left')} cutLabel={T('DEF ลดไป', 'Cut by DEF')} />
              </div>
            </div>
          )
        })}
        <div className="flex justify-between items-baseline pt-2 border-t-2 border-white/10" style={step(t, 19.2)}>
          <span className="text-[26px] text-gray-300 font-bold tabular-nums">
            {hit.parts.length > 1 ? hit.parts.map(p => fmtInt(p.dmg)).join(' + ') : `${fmtInt(hit.parts[0]?.atk ?? 0)} × ${pct(hit.parts[0]?.factor ?? 0, 2)}`}
          </span>
          <span className="text-[40px] font-black text-white tabular-nums">= {fmtInt(hit.total)}</span>
        </div>
      </div>
    </FitCard>
  )
}

/** สูตรสกิล (TL.skillCard): ดาเมจ = ATK × ความแรงสกิล × (1 − ต้านสกิล) — สกิลไม่โดนลดด้วย DEF */
export function SkillFormulaCard({ t, T, skill, skillName, mul, atkLabel, atk, resLabel, res, dmg }: {
  t: number; T: (th: string, en: string) => string; skill: Skill; skillName: string; mul: number
  atkLabel: string; atk: number; resLabel: string; res: number; dmg: number
}) {
  const s = span(t, TL.skillCard[0], TL.skillCard[1], 0.5, 0.4)
  if (!s.on) return null
  const sk = TL.skillCard[0]
  return (
    <FitCard className="left-1/2 top-[34px] w-[860px] -ml-[430px] p-7" style={popStyle(s, 36)}>
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {skill.iconUrl && <img src={lericoProxy(skill.iconUrl)} alt="" className="w-[76px] h-[76px] shrink-0 rounded-2xl" />}
        <div className="min-w-0 flex-1">
          <div className="text-[22px] font-black text-fuchsia-300">{T('สกิลโจมตี', 'Attack skill')}</div>
          <Fit1><span className="text-[40px] font-black text-white leading-tight">{skillName}</span></Fit1>
        </div>
        <span className="shrink-0 whitespace-nowrap px-4 py-1.5 rounded-xl bg-fuchsia-950 border-2 border-fuchsia-400/60 text-[30px] font-black text-fuchsia-100">ATK × {pct(mul)}</span>
      </div>
      <div className="mt-4 rounded-2xl bg-[#2a0f1a] border-2 border-rose-400/40 px-4 py-2.5 text-[24px] font-bold text-rose-100 text-balance" style={step(t, sk + 0.6)}>
        {T('สกิลไม่โดนลดด้วยพลังป้องกัน (DEF) — ใช้ "ต้านสกิล" ของฝั่งที่โดนลดแทน', "Skills ignore DEF — the defender's Skill Resistance reduces them instead")}
      </div>
      <div className="mt-4 text-center" style={step(t, sk + 1.2)}>
        <Fit1><span className="text-white text-[36px] font-black">{T('ดาเมจ', 'Damage')} = ATK × {pct(mul)} × (1 − {T('ต้านสกิล', 'Skill Res.')})</span></Fit1>
      </div>
      <div className="mt-4 space-y-2 text-[28px]">
        <div className="flex justify-between" style={step(t, sk + 1.8)}>
          <Fit1 className="flex-1"><span className="text-gray-300 font-bold">{atkLabel}</span></Fit1><span className="shrink-0 ml-4 font-black text-white tabular-nums">{fmtInt(atk)}</span>
        </div>
        <div className="flex justify-between" style={step(t, sk + 2.3)}>
          <Fit1 className="flex-1"><span className="text-gray-300 font-bold">{resLabel}</span></Fit1><span className="shrink-0 ml-4 font-black text-rose-300 tabular-nums">{pctAuto(res)}</span>
        </div>
        <div style={step(t, sk + 2.7)}>
          <DamageBar t={t} at={sk + 2.9} keep={1 - res} keepCls="from-fuchsia-600 to-pink-400" keepText="text-fuchsia-300"
            keepLabel={T('ดาเมจที่เหลือ', 'Damage left')} cutLabel={T('ต้านสกิลลดไป', 'Cut by Skill Res.')} />
        </div>
        <div className="flex justify-between items-baseline pt-3 border-t-2 border-white/10" style={step(t, sk + 3.6)}>
          <span className="text-gray-300 font-bold tabular-nums">{fmtInt(atk)} × {pct(mul)} × {pctAuto(1 - res)}</span>
          <span className="text-[40px] font-black text-fuchsia-200 tabular-nums">= {fmtInt(dmg)}</span>
        </div>
      </div>
    </FitCard>
  )
}

// ── ใส่เกียร์: การ์ดค่าก่อน→หลัง + ไอคอนบินลงช่องอาวุธ ─────────

const EQ_CARD = { x: 690, y: 70 }
/** ค่าพลัง 1 แถวบนการ์ดใส่เกียร์ (ก่อน → หลัง) */
export interface EquipStat {
  icon: string; label: string; before: number; after: number
  /** รูปแบบตัวเลข (ไม่ใส่ = จำนวนเต็ม) เช่น % สำหรับค่าอัตรา */
  format?: (v: number) => string
  /** บรรทัดสูตรใต้ตัวเลข (ไม่ใส่ = ก่อน × (1 + %)) เช่น ค่าที่บวกตรงแล้วติดเพดาน */
  formula?: string
}
/** ความสูงคงที่ของแต่ละแถวค่าพลัง (แถวไม่ยืดหดตามความยาวตัวเลข) */
const EQ_ROW_H = 84
const EQ_ROW_GAP = 10

export function EquipCard({ t, T, gearIcon, gearName, bonusPct, kind = 'weapon', grade, stats, level = GEAR_LEVEL }: {
  t: number; T: (th: string, en: string) => string; gearIcon: string; gearName: string; bonusPct: number
  kind?: GearKind
  /** ดาวของเกียร์ (ใต้ไอคอนในช่องเกียร์) */
  grade: number
  /** 1 แถว = ตัวเลขใหญ่ · หลายแถว (เช่น DEF กายภาพ / เวท) = เล็กลงนิดหน่อย */
  stats: EquipStat[]
  /** เลเวลเกียร์ (ไม่ใส่ = GEAR_LEVEL) */
  level?: number
}) {
  const at = TL.equip
  const s = span(t, at - 0.9, at + 2.7, 0.4, 0.35)
  if (!s.on) return null
  const big = stats.length === 1
  // เกียร์เด้งลงช่องเองตอน at (GearSlots) — ไม่มีไอคอนบินมาใส่
  return (
    <FitCard className="w-[560px] p-6" style={{ left: EQ_CARD.x, top: EQ_CARD.y, ...popStyle(s) }}>
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gearIcon} alt="" className="w-16 h-16 object-contain" />
          {/* ชื่อบรรทัดเดียวเสมอ (ยาวไป = ย่อตัวหนังสือ) */}
          <div className="min-w-0 flex-1">
            <div className="text-[20px] text-gray-400 font-bold">{t >= at ? T('ใส่เกียร์แล้ว', 'Equipped') : T('กำลังใส่เกียร์', 'Equipping')}</div>
            <Fit1><span className="text-[30px] font-black text-white leading-tight">{gearName} +{level}</span></Fit1>
          </div>
          <span className="shrink-0 px-3.5 py-1.5 rounded-xl bg-amber-400 text-[26px] font-black text-[#1a1200]">+{pctAuto(bonusPct)}</span>
        </div>
        {stats.map((st, i) => (
          <div key={st.label} className="flex flex-col justify-center" style={{ height: EQ_ROW_H, marginTop: i === 0 ? 16 : EQ_ROW_GAP }}>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={st.icon} alt="" className="w-11 h-11" />
              <Fit1 className="flex-1"><span className="text-[26px] text-gray-200 font-bold">{st.label}</span></Fit1>
              <span className="ml-auto shrink-0 whitespace-nowrap font-black text-amber-200 tabular-nums leading-none"
                style={{ fontSize: big ? 50 : 42, textShadow: `0 0 ${14 + 14 * pulse(t, 3) * (t > at + 0.55 && t < at + 1.85 ? 1 : 0)}px rgba(251,191,36,0.75)` }}>
                {(st.format ?? fmtInt)(countUp(t, at + 0.55 + i * 0.15, at + 1.85 + i * 0.15, st.before, st.after))}
              </span>
            </div>
            <div className="mt-1 text-right text-[22px] text-gray-400 tabular-nums" style={{ opacity: easeOut(prog(t, at + 1.75, at + 2.15)) }}>
              {st.formula ?? `${fmtInt(st.before)} × ${(1 + bonusPct).toFixed(2)}`}
            </div>
          </div>
        ))}
        <div className="mt-3 pt-3 border-t-2 border-white/10">
          <GearSlots t={t} equip={{ at, icon: gearIcon, kind, grade, level }} />
        </div>
    </FitCard>
  )
}

// ── หลอดเลือด / ฮิล / ตาย ───────────────────────────────

/** 1 รอบการตี: รีเลือดตอน refill · โดนตอน at · ดาเมจ dmg · เลือดเต็ม max (เปลี่ยนได้ เช่น ใส่เกียร์พลังชีวิตแล้ว) */
export type Round = { refill: number; at: number; dmg: number; max: number }
/** สร้าง 4 รอบจากคิวในฉาก (CUE_IDS) */
export const makeRounds = (c: Pick<OverlayCtx, 'hitsOf'>, dmg: number[], max: number[]): Round[] =>
  CUE_IDS.map((id, i) => ({ refill: TL.refill[i], at: c.hitsOf(id)[0] ?? TL.hitFallback[i], dmg: dmg[i], max: max[i] }))
const dies = (r: Round) => r.dmg >= r.max

/**
 * หลอดเลือดเหนือหัวของ actor
 *   ฮิล (TL.refill)   เฉพาะรอบที่แล้วโดนตีแต่ไม่ตาย: หลอดแดงวิ่งเต็ม + แสงเขียววาบ (+ <Heals> ที่ตัว)
 *                     รอบแรก / เพิ่งเกิดใหม่ = เลือดเต็มอยู่แล้ว หลอดเต็มโผล่มาเลย ไม่ฮิล
 *   โดนตี             หลอดขาวค้างที่ค่าเดิม · หลอดแดงไหลลง · ค้างสักพักหลอดขาวค่อยหดตาม · หลอดสั่น + แสงวาบ
 *   ตัวเลขดาเมจ       ป้ายแดงเด้งขึ้นบนหลอด ค้างไว้จนรีเลือดรอบถัดไป
 *   ตาย (ดาเมจ ≥ HP)  หลอดจางหายให้วิญญาณลอยผ่าน จนกว่าจะรีเลือดรอบถัดไป
 *   ซ่อนเมื่อ actor หลุดเฟรม หรือการ์ดสูตรสกิลบังอยู่
 */
export function HpBar({ c, t, actor, rounds }: { c: OverlayCtx; t: number; actor: string; rounds: Round[] }) {
  const s = span(t, rounds[0].refill - 0.1, TL.summary, 0.35, 0.4)
  if (!s.on) return null
  const pos = c.actorAt(actor)
  if (!pos) return null
  const sp = c.project({ x: pos.x, y: pos.y - 205 })
  // รอบปัจจุบัน = รีเลือดล่าสุดที่ผ่านมา · ตีที่อยู่หลังรีเลือดนั้น
  const round = rounds.reduce((r, x, i) => (t >= x.refill ? i : r), 0)
  const cur = rounds[round]
  const prev = rounds[round - 1]
  const max = cur.max
  const prevDead = !!prev && dies(prev)
  const dead = dies(cur) ? prog(t, cur.at + 0.85, cur.at + 1.15) : 0
  const back = prevDead ? prog(t, cur.refill - 0.05, cur.refill + 0.3) : 1
  const vis = s.alpha * clamp01((1330 - sp.x) / 120) * clamp01((sp.x + 50) / 120)
    * (1 - span(t, TL.skillCard[0] - 0.1, TL.skillCard[1] + 0.1, 0.3, 0.3).alpha) * (1 - dead) * back
  if (vis <= 0) return null

  // ฮิลเฉพาะรอบที่เลือดไม่เต็ม · เลือดที่เหลือคิดตามหลอดเต็มของรอบนี้ (ใส่เกียร์ HP แล้วหลอดยาวขึ้น)
  const heals = !!prev && !prevDead
  const prevLeft = heals ? Math.max(0, Math.min(max, prev.max - prev.dmg)) : max
  const refill = easeInOut(prog(t, cur.refill, cur.refill + 0.6))
  let red = prevLeft + (max - prevLeft) * refill
  let white = red
  let shake = 0, flash = 0
  if (t >= cur.at) {
    const after = Math.max(0, max - cur.dmg)
    red = max - (max - after) * easeOut(prog(t, cur.at, cur.at + 0.45))
    white = max - (max - after) * easeInOut(prog(t, cur.at + 0.75, cur.at + 1.15))
    const k = 1 - prog(t, cur.at, cur.at + 0.3)
    shake = Math.sin((t - cur.at) * 70) * 7 * k
    flash = k
  }
  const refillGlow = heals && t >= cur.refill ? 1 - prog(t, cur.refill + 0.35, cur.refill + 0.9) : 0
  const dmgOn = t >= cur.at
  const pop = dmgOn ? easeOutBack(prog(t, cur.at, cur.at + 0.3)) : 0
  const W = 360
  return (
    <div className="absolute" style={{ left: Math.min(Math.max(sp.x, 220), 1060), top: sp.y, transform: `translate(calc(-50% + ${shake}px),-100%)`, opacity: vis }}>
      {dmgOn && (
        <div className="absolute right-0 -top-[46px] px-3 py-1 rounded-xl bg-red-600 border-2 border-red-300/70 text-[26px] font-black text-white tabular-nums whitespace-nowrap shadow-[0_6px_18px_rgba(220,38,38,0.55)]"
          style={{ transform: `translateY(${(1 - pop) * 14}px) scale(${0.7 + 0.3 * pop})`, transformOrigin: 'right bottom', opacity: clamp01(pop * 1.5) }}>
          -{fmtInt(cur.dmg)}
        </div>
      )}
      <div className="rounded-2xl bg-[#0b1122] p-2.5 border-2 border-white/15 shadow-[0_10px_30px_rgba(0,0,0,0.7)]" style={{ width: W }}>
        <div className="relative h-6 rounded-lg bg-slate-800 overflow-hidden ring-1 ring-black/60">
          <div className="absolute inset-y-0 left-0 bg-white" style={{ width: `${(white / max) * 100}%` }} />
          <div className="absolute inset-y-0 left-0 bg-gradient-to-b from-rose-400 via-red-500 to-red-700" style={{ width: `${(red / max) * 100}%` }}>
            <div className="absolute inset-x-0 top-0 h-1/3 bg-white/25" />
          </div>
          {refillGlow > 0 && <div className="absolute inset-0 bg-emerald-300 mix-blend-screen" style={{ opacity: 0.45 * refillGlow }} />}
          {flash > 0 && <div className="absolute inset-0 bg-white" style={{ opacity: 0.55 * flash }} />}
        </div>
        <div className="flex items-center gap-2 mt-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ICON.hp} alt="" className="w-7 h-7" />
          <span className="text-[24px] font-black text-white tabular-nums">{fmtInt(red)}</span>
          <span className="text-[18px] text-gray-400 tabular-nums">/ {fmtInt(max)}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * เอฟเฟกต์ฮิลเลือดที่ตัว actor (~1.4 วิ)
 *   วงแสงรอบเท้า + เสาแสงเขียวที่ขอบล่างโค้งรับรอบตัว (ทรงกระบอก) · แสงเขียวอาบตัว · เครื่องหมาย + ลอยขึ้นรอบตัว
 *   (ตำแหน่ง/จังหวะสุ่มแบบคงที่ เลื่อนเวลากลับมาดูก็เหมือนเดิม)
 */
const HEAL_DUR = 1.4
const rand = (i: number) => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v) }
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  x: (rand(i) - 0.5) * 130, delay: rand(i + 50) * 0.55, rise: 70 + rand(i + 100) * 60, size: 20 + rand(i + 150) * 16, y0: rand(i + 200) * 40,
}))
function HealFx({ c, t, at, actor }: { c: OverlayCtx; t: number; at: number; actor: string }) {
  const u = t - at
  if (u < 0 || u > HEAL_DUR) return null
  const p = c.actorAt(actor)
  if (!p) return null
  const feet = c.project(p)
  if (feet.x < -150 || feet.x > 1430) return null
  const z = (c.project({ x: p.x + 100, y: p.y }).x - feet.x) / 100
  const glow = healGlow(u)
  // วงรีที่พื้น = healRingLayers (วาดลง canvas ของฉาก: ครึ่งหลังอยู่ใต้เรนเจอร์) · ตรงนี้วาดเสาแสง + แสงที่ตัว + ประกาย
  // เสาแสงกว้างเท่าวง ขอบล่างโค้งตามครึ่งหน้าของวง (เหมือนทรงกระบอกครอบตัว)
  const ringW = 2 * healRingRx(u) * z
  const ringH = ringW * 0.3
  const colH = 260 * z * easeOut(prog(u, 0, 0.3))
  const line = Math.max(2, 4 * z)
  const arc = `0 0 ${ringW / 2}px ${ringW / 2}px / 0 0 ${ringH / 2}px ${ringH / 2}px`
  return (
    <>
      <div className="absolute rounded-full pointer-events-none" style={{
        left: feet.x, top: feet.y - 85 * z, width: 230 * z, height: 260 * z, transform: 'translate(-50%,-50%)', opacity: glow,
        background: 'radial-gradient(ellipse, rgba(134,239,172,0.45), rgba(74,222,128,0.18) 45%, rgba(74,222,128,0) 70%)',
      }} />
      <div className="absolute pointer-events-none" style={{
        left: feet.x - ringW / 2, top: feet.y + ringH / 2 - colH, width: ringW, height: colH, opacity: glow * 0.6,
        borderRadius: arc, background: 'linear-gradient(to top, rgba(187,247,208,0.7), rgba(134,239,172,0.3) 50%, rgba(134,239,172,0))',
      }} />
      <div className="absolute pointer-events-none" style={{
        left: feet.x - ringW / 2, top: feet.y + ringH / 2 - colH, width: ringW, height: colH, opacity: glow,
        borderRadius: arc, borderBottom: `${line * 1.3}px solid rgba(220,252,231,0.95)`,
        filter: 'drop-shadow(0 0 6px #4ade80) drop-shadow(0 0 12px #22c55e)',
      }} />
      {SPARKS.map((k, i) => {
        const q = prog(u, k.delay, k.delay + 0.75)
        if (q <= 0 || q >= 1) return null
        const sp = c.project({ x: p.x + k.x, y: p.y + 5 - k.y0 - k.rise * easeOut(q) })
        return (
          <span key={i} className="absolute font-black leading-none pointer-events-none" style={{
            left: sp.x, top: sp.y, transform: `translate(-50%,-50%) scale(${0.6 + 0.6 * Math.sin(q * Math.PI)})`,
            fontSize: k.size * z, color: '#dcfce7', opacity: Math.min(1, q * 6) * (1 - prog(q, 0.6, 1)),
            textShadow: '0 0 6px #4ade80, 0 0 14px #22c55e',
          }}>+</span>
        )
      })}
    </>
  )
}
/** ฮิลเฉพาะรอบที่เลือดไม่เต็ม (รอบที่แล้วโดนตีแต่ไม่ตาย) — รอบแรกและหลังเกิดใหม่เลือดเต็มอยู่แล้ว */
const healAts = (rounds: Round[]) => rounds.filter((r, i) => i > 0 && !dies(rounds[i - 1])).map(r => r.refill)
export const Heals = ({ c, t, actor, rounds }: { c: OverlayCtx; t: number; actor: string; rounds: Round[] }) => (
  <>{healAts(rounds).map(at => <HealFx key={at} c={c} t={t} at={at} actor={actor} />)}</>
)
const healGlow = (u: number) => clamp01(u / 0.15) * (1 - prog(u, 0.55, 1.05))
/** รัศมีแนวนอนของวงแสงฮิล (หน่วยโลก) — ขยายออกในครึ่งวิแรก */
const healRingRx = (u: number) => 100 * (0.65 + 0.35 * easeOut(prog(u, 0, 0.5)))

/**
 * วงแสงฮิลที่พื้นรอบเรนเจอร์ — วาดลง canvas ของฉาก (ใส่ใน ScenePlayer canvasLayers) จะได้ซ้อนกับตัวละครแบบวงล้อมตัวจริง
 *   ครึ่งหลัง (ขอบบนของวงรี) + พื้นแสงในวง = ใต้เรนเจอร์ · ครึ่งหน้า (ขอบล่าง) = ทับเรนเจอร์
 *   roundsOf = ฟังก์ชันเดียวกับที่ชั้นซ้อนใช้สร้างรอบ (makeRounds) → ฮิลจังหวะเดียวกับ <Heals>
 */
export function healRingLayers(actor: string, roundsOf: (c: Pick<OverlayCtx, 'hitsOf'>) => Round[]): CanvasLayers {
  const draw = (half: 'back' | 'front') => (ctx: CanvasRenderingContext2D, c: CanvasFxCtx) => {
    const p = c.actorAt(actor)
    if (!p) return
    for (const at of healAts(roundsOf(c))) {
      const u = c.t - at
      if (u < 0 || u > HEAL_DUR) continue
      const rx = healRingRx(u), ry = rx * 0.3
      ctx.save()
      ctx.globalAlpha = healGlow(u)
      if (half === 'back') {
        // พื้นแสงในวง (ไล่จากกลางออกขอบ)
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.scale(1, ry / rx)
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
        g.addColorStop(0, 'rgba(74,222,128,0.4)')
        g.addColorStop(0.7, 'rgba(74,222,128,0)')
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
      }
      // ขอบวง: ครึ่งหลัง = มุม π→2π (ด้านบนของวงรี) · ครึ่งหน้า = 0→π (ด้านล่าง)
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, rx, ry, 0, half === 'back' ? Math.PI : 0, half === 'back' ? Math.PI * 2 : Math.PI)
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.strokeStyle = 'rgba(187,247,208,0.85)'
      ctx.shadowColor = 'rgba(74,222,128,0.9)'
      ctx.shadowBlur = 16
      ctx.stroke()
      ctx.restore()
    }
  }
  return { under: draw('back'), over: draw('front') }
}

/**
 * จุดที่วิญญาณออกจากร่าง = กลางร่างในเฟรมสุดท้ายของท่า knockback (ร่างล้มนอนอยู่ ไม่ใช่ท่ายืน)
 * คำนวณจากไฟล์ .sam จริง แปลงเป็นพิกัดเวทีแบบเดียวกับที่ฉากวาดตัวละคร (จุดยืน · สเกล · กลับด้าน)
 */
const fallenCache = new WeakMap<RangerRuntime, { x: number; y: number } | null>()
function fallenCenter(c: OverlayCtx, actor: string): { x: number; y: number; scale: number } | null {
  const a = c.scene.actors.find(x => x.id === actor)
  const rt = a && assets.get(a.assetId)
  const p = c.actorAt(actor)
  if (!a || !p || rt?.kind !== 'ranger') return null
  if (!fallenCache.has(rt)) {
    const n = rt.sam.animations['knockback']?.length ?? 0
    const box = n ? frameBBox(rt.sam, rt.sprites, 'knockback', n - 1) : null
    fallenCache.set(rt, box ? { x: (box.x0 + box.x1) / 2 - rt.stand.x, y: (box.y0 + box.y1) / 2 - rt.stand.y } : null)
  }
  const off = fallenCache.get(rt) ?? { x: 0, y: -60 }
  return { x: p.x + (a.flip ? -off.x : off.x) * a.scale, y: p.y + off.y * a.scale, scale: a.scale }
}

/** ไฟล์วิญญาณของเกม (hd/unit/effect/eff_die/) — ฝั่งเราตาย = eff_die · ศัตรูตาย = eff_die_enemy (ทั้งสองไฟล์มีท่า die) */
const SOUL_SAM = { ally: 'hd/unit/effect/eff_die/eff_die', enemy: 'hd/unit/effect/eff_die/eff_die_enemy' } as const

/** วิญญาณออกจากกลางร่างที่ล้มอยู่ ลอยขึ้นส่ายเบาๆ แล้วจางหาย (ทุกรอบที่ตาย) · side = ฝั่งของตัวที่ตาย */
export function Souls({ c, t, actor, side, rounds }: { c: OverlayCtx; t: number; actor: string; side: 'ally' | 'enemy'; rounds: Round[] }) {
  const fallen = fallenCenter(c, actor)
  if (!fallen) return null
  const zoom = (c.project({ x: 100, y: 0 }).x - c.project({ x: 0, y: 0 }).x) / 100
  return (
    <>
      {rounds.filter(dies).map(r => {
        const at = r.at + DEATH.soul
        const p = prog(t, at, at + DEATH.soulDur)
        if (t < at || p >= 1) return null
        const rise = easeOut(p) * 190 / zoom
        const sway = Math.sin(p * Math.PI * 3) * 12 * (0.3 + p) / zoom
        const sp = c.project({ x: fallen.x + sway, y: fallen.y - rise })
        const alpha = Math.min(easeOut(prog(t, at, at + 0.25)), 1 - easeInOut(prog(t, at + DEATH.soulDur * 0.5, at + DEATH.soulDur)))
        return (
          <SamSprite key={r.at} base={SOUL_SAM[side]} clip="die" frame={Math.floor((t - at) * FPS)} loop anchorFrame={0}
            x={sp.x} y={sp.y} scale={fallen.scale * zoom} alpha={alpha} />
        )
      })}
    </>
  )
}

/** กล่องสรุปท้ายคลิป (พื้นมืด + การ์ดกลางจอ) */
export function SummaryShell({ t, T, title, children, top = -335, start = TL.summary, end = TL.end }: {
  t: number; T: (th: string, en: string) => string; title: string; children: React.ReactNode; top?: number
  /** ช่วงเวลาที่แสดง (ไม่ใส่ = ช่วงสรุปของโครงเรื่องมาตรฐาน TL) */
  start?: number; end?: number
}) {
  const s = span(t, start, end, 0.55, 0.6)
  if (!s.on) return null
  return (
    <div className="absolute inset-0 bg-black/70" style={{ opacity: s.alpha }}>
      <FitCard className="left-1/2 top-1/2 w-[900px] -ml-[450px] p-8" style={{ marginTop: top, ...popStyle(s, 40) }}>
        <div className="text-[24px] font-black text-amber-300">{T('สรุป', 'Summary')}</div>
        <Fit1><span className="text-[40px] font-black text-white leading-tight">{title}</span></Fit1>
        {children}
      </FitCard>
    </div>
  )
}
