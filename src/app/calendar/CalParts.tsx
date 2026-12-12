'use client'

// ====================================================
// ชิ้นส่วนของหน้า /calendar — ป้ายความมั่นใจ · ไอคอน · การ์ดเรนเจอร์/เกียร์ · ชื่อเดือน
// ====================================================

import { trT } from '@/i18n/ui'
import { useState } from 'react'
import type { CalConf, CalGear, CalTag, CalUnit } from '@/lib/calendar'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { Lang } from '@/i18n/langs'
import { LOCALE } from '@/i18n/langs'

export type L = Lang
export type Tfn = (th: string, en: string) => string

export const MONTH_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']
export const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** ชื่อเดือนตามภาษา (ไทย/อังกฤษใช้ตารางเดิม · ภาษาอื่นใช้ Intl) */
export const monthName = (m: number, lang: L) => lang === 'th' ? MONTH_TH[m - 1] : lang === 'en' ? MONTH_EN[m - 1]
  : new Intl.DateTimeFormat(LOCALE[lang], { month: 'long' }).format(new Date(2000, m - 1, 1))
export const ymKey = (y: number, m: number) => `${y}${String(m).padStart(2, '0')}`
/** ปีที่แสดง — ไทยใช้ พ.ศ. ทั้งหน้า (แถบปี · หัวปี · การ์ดเดือน · หน้าต่างรายละเอียด) */
export const yearLabel = (y: number, lang: L) => (lang === 'th' ? y + 543 : y)
export const MONTH_SHORT_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
export const monthShort = (m: number, lang: L) => lang === 'th' ? MONTH_SHORT_TH[m - 1] : lang === 'en' ? MONTH_EN[m - 1].slice(0, 3)
  : new Intl.DateTimeFormat(LOCALE[lang], { month: 'short' }).format(new Date(2000, m - 1, 1))

export const unitThumb = (id: string) => `${LERICO_ORIGIN}/res/${id}/${id}-thum.png`
export const gearIcon = (id: string) => `${LERICO_ORIGIN}/res/gear_icon/${id}_icon.png`

// ── ความมั่นใจของข้อมูล ──
export const CONF: Record<CalConf, { th: string; en: string; icon: string; cls: string; dot: string }> = {
  a: { th: 'เกมประกาศแล้ว', en: 'Announced', icon: 'campaign', cls: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/40', dot: 'bg-emerald-400' },
  d: { th: 'พบในข้อมูลเดือนนี้', en: 'Found in game data', icon: 'dataset', cls: 'bg-sky-500/15 text-sky-200 ring-sky-400/40', dot: 'bg-sky-400' },
  p: { th: 'คาดจากรอบเดิม', en: 'Predicted from past cycles', icon: 'auto_graph', cls: 'bg-amber-500/10 text-amber-200 ring-amber-400/50', dot: 'bg-amber-400' },
}

export function ConfBadge({ c, T }: { c: CalConf; T: Tfn }) {
  const x = CONF[c]
  return (
    <span title={trT(x)}
      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ring-1 whitespace-nowrap ${x.cls} ${c === 'p' ? 'border border-dashed border-amber-400/60 ring-0' : ''}`}>
      {trT(x)}
    </span>
  )
}

// ── ธีมของเดือน ──
export const TAG: Record<CalTag, { th: string; en: string; cls: string; icon: string }> = {
  collab: { th: 'คอลแลบ', en: 'Collab', cls: 'from-emerald-400/30 to-teal-500/20 text-emerald-100 ring-emerald-300/40', icon: 'handshake' },
  anniv: { th: 'ครบรอบ', en: 'Anniv', cls: 'from-amber-300/35 to-orange-500/20 text-amber-100 ring-amber-300/50', icon: 'cake' },
  newyear: { th: 'ปีใหม่', en: 'New Year', cls: 'from-rose-400/30 to-pink-500/20 text-rose-100 ring-rose-300/40', icon: 'celebration' },
  summer: { th: 'ซัมเมอร์', en: 'Summer', cls: 'from-orange-300/30 to-yellow-400/20 text-orange-100 ring-orange-300/40', icon: 'wb_sunny' },
  moon: { th: 'เทศกาลพระจันทร์', en: 'Moon', cls: 'from-sky-300/30 to-indigo-500/20 text-sky-100 ring-sky-300/40', icon: 'dark_mode' },
  halloween: { th: 'ฮาโลวีน', en: 'Halloween', cls: 'from-orange-500/30 to-purple-600/25 text-orange-100 ring-orange-400/40', icon: 'nightlight' },
  xmas: { th: 'คริสต์มาส', en: 'Christmas', cls: 'from-red-400/30 to-green-500/20 text-red-100 ring-red-300/40', icon: 'park' },
}

export function TagChip({ k, c, T }: { k: CalTag; c: CalConf; T: Tfn }) {
  const x = TAG[k]
  return (
    <span title={`${trT(x)} · ${trT(CONF[c])}`}
      className={`inline-flex items-center rounded-md bg-gradient-to-br px-1.5 py-0.5 text-[10px] font-bold leading-none ring-1 ${x.cls} ${c === 'p' ? 'opacity-70 border border-dashed border-amber-300/60 ring-0' : ''}`}>
{trT(x)}{c === 'p' ? '?' : ''}
    </span>
  )
}

// ── ธาตุ ──
export const EL_LABEL: Record<string, [string, string]> = {
  fire: ['ไฟ', 'Fire'], water: ['น้ำ', 'Water'], wood: ['ไม้', 'Wood'], light: ['แสง', 'Light'], dark: ['มืด', 'Dark'],
}
export const EL_TEXT: Record<string, string> = {
  fire: 'text-red-300', water: 'text-sky-300', wood: 'text-lime-300', light: 'text-yellow-200', dark: 'text-fuchsia-300',
}
export const EL_STRIP: Record<string, string> = {
  fire: 'from-red-500/70 via-orange-400/40', water: 'from-sky-500/70 via-cyan-400/40', wood: 'from-lime-500/70 via-emerald-400/40',
  light: 'from-yellow-300/70 via-amber-200/40', dark: 'from-fuchsia-500/70 via-purple-400/40',
}
export const TYPE_IMG: Record<string, string> = { STR: '/gacha/images/Str.png', AGI: '/gacha/images/Agi.png', INT: '/gacha/images/Int.png' }
export const SLOT_IMG: Record<string, string> = { WPN: '/gacha/images/gear_weapon.png', AMR: '/gacha/images/gear_armor.png', ACC: '/gacha/images/gear_accessory.png' }
/** รูปสกินป้อม — ตรงจาก lerico (<img> ธรรมดา ไม่ผ่าน Worker) · ผืน 432×228 ป้อมอยู่กลาง → ใช้ object-cover ตัดขอบใสสองข้าง */
export const towerThumb = (id: string) => `https://rangers.lerico.net/res/${id}/${id}-thum.png`
/** หน้าดูไฟล์ป้อม (/res?p=twrNN) */
export const towerHref = (id: string) => `/res?p=${id}`

/**
 * รูปป้อม (ไม่มีกรอบ) — รูป thum เป็นผืน 432×228 ที่ตัวป้อมอยู่กลาง (กว้าง ~62%) → ตัดขอบใสสองข้าง เหลือกล่อง ~1.25:1
 * h = ความสูง (px) · ทุกป้อมขนาดเท่ากัน ยืนชิดพื้นกล่องแบบป้อมในฉาก /main-stage
 */
export function TowerTile({ id, h }: { id: string; h: number }) {
  return (
    <span className="relative flex shrink-0 items-end justify-center overflow-hidden" style={{ width: Math.round(h * 1.25), height: h }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={towerThumb(id)} alt="" loading="lazy" draggable={false}
        className="pointer-events-none max-w-none drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]" style={{ height: h, width: Math.round(h * 432 / 228) }} />
    </span>
  )
}

/** รูปค่า Switchable ของเกียร์ (ชุดเดียวกับคอลัมน์ Switchable ใน /gear-book) */
export const SWITCH_IMG: Record<string, string> = {
  STR: '/gacha/images/Str.png', AGI: '/gacha/images/Agi.png', INT: '/gacha/images/Int.png',
  FIRE: '/gacha/images/Fire.png', TREE: '/gacha/images/Tree.png', WATER: '/gacha/images/Water.png', LIGHT: '/gacha/images/Light.png', DARK: '/gacha/images/Dark.png',
}
export const SLOT_LABEL: Record<string, [string, string]> = { WPN: ['อาวุธ', 'Weapon'], AMR: ['เกราะ', 'Armor'], ACC: ['เครื่องประดับ', 'Accessory'] }

/* eslint-disable @next/next/no-img-element */

// ── การ์ดเรนเจอร์แบบเดียวกับ /custom-tierlist (TierListStudio.tsx CardFace) ──
//   กรอบตามดาว (9★ ทอง · 8★ ม่วงเข้ม · ≤4★ น้ำตาล) → พื้นหลังธาตุมืดลง 20% → รูปซูมเข้าหาหน้า
//   วงกลมธาตุมุมซ้ายล่าง · ชนิด STR/AGI/INT มุมขวาล่าง · รูปดาวของเกมบนขอบบน
//   ค่าซูมหน้า (FACE_WINDOW / THUM_HI_RATIO / FACE_AT_*) ต้องตรงกับ TierListStudio.tsx
const thumbHi = (id: string) => `${LERICO_ORIGIN}/res/${id}/${id}-thum-140.png`
const FACE_WINDOW = 150, THUM_HI_RATIO = 1.39, FACE_AT_X = 0.5, FACE_AT_Y = 0.55
function faceBox(face: [number, number], w: number, h: number, hi: boolean) {
  const k = 1 / (hi ? FACE_WINDOW : FACE_WINDOW / THUM_HI_RATIO)
  return { w: w * k, h: h * k, x: FACE_AT_X - face[0] * w * k, y: FACE_AT_Y - (1 - face[1]) * h * k }
}
type FrameKind = 'gold' | 'purple' | 'brown'
const FRAME: Record<FrameKind, { frame: string; dark: string }> = {
  gold: { frame: 'linear-gradient(135deg, #ffe36e 0%, #ffb300 25%, #f39800 50%, #ffd84d 75%, #e48a00 100%)', dark: 'linear-gradient(180deg, #3b3b3e, #141416)' },
  purple: { frame: 'linear-gradient(135deg, #c99bff 0%, #7a2fd6 25%, #4b148f 50%, #a467f0 75%, #3a0c73 100%)', dark: 'linear-gradient(180deg, #33204f, #120a1f)' },
  brown: { frame: 'linear-gradient(135deg, #8b5529, #8b5529)', dark: 'linear-gradient(180deg, #5f3a1b, #2f1b0b)' },
}
const SHEEN = 'linear-gradient(115deg, rgba(255,255,255,0) 40%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0) 64%)'
const frameOf = (g: number): FrameKind => (g && g <= 4 ? 'brown' : g === 8 ? 'purple' : 'gold')

function FaceImg({ u }: { u: CalUnit }) {
  const [hiFailed, setHiFailed] = useState(false)
  const [size, setSize] = useState<{ w: number; h: number; hi: boolean } | null>(null)
  const face = u.fc
  const hi = !!face && !hiFailed
  const shadow = 'drop-shadow(0 1px 2px rgba(0,0,0,0.55))'
  if (!face) {
    return <img src={unitThumb(u.id)} alt="" loading="lazy" decoding="async" draggable={false}
      className="relative block w-full h-full object-contain pointer-events-none" style={{ filter: shadow }} />
  }
  const measure = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth && (!size || size.hi !== hi)) setSize({ w: img.naturalWidth, h: img.naturalHeight, hi })
  }
  const box = size && size.hi === hi ? faceBox(face, size.w, size.h, hi) : null
  return (
    <img key={hi ? 'hi' : 'lo'} ref={measure} src={hi ? thumbHi(u.id) : unitThumb(u.id)} alt="" loading="lazy" decoding="async" draggable={false}
      onLoad={e => measure(e.currentTarget)} onError={() => { if (hi) setHiFailed(true) }}
      className="absolute max-w-none pointer-events-none transition-opacity duration-150"
      style={box
        ? { width: `${box.w * 100}%`, height: `${box.h * 100}%`, left: `${box.x * 100}%`, top: `${box.y * 100}%`, filter: shadow }
        : { opacity: 0 }} />
  )
}

/** การ์ดเรนเจอร์แบบเทียร์ลิสต์ — size = ความกว้างการ์ด (ดาวยื่นขึ้นเหนือขอบบน ~6%) */
export function UnitTile({ u, size = 44, onClick, T }: { u: CalUnit; size?: number; onClick?: () => void; T: Tfn }) {
  // ไม่มี onClick = อยู่ในปุ่ม/การ์ดที่กดได้อยู่แล้ว → span (ห้ามปุ่มซ้อนปุ่ม)
  const Tag = onClick ? 'button' : 'span'
  const fk = frameOf(u.g)
  const el = u.el && EL_LABEL[u.el] ? u.el : ''
  const f = size * 0.07, r = size * 0.14
  const stars = u.g ? `/gacha/images/${u.g >= 9 ? 9 : u.g}star.png` : null
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} title={`${u.n.en}${u.n.th && u.n.th !== u.n.en ? ` · ${u.n.th}` : ''} · ${u.g}★`}
      aria-label={trT(u.n)}
      className="relative block shrink-0 transition-transform hover:-translate-y-0.5 hover:z-10 active:scale-95"
      style={{ width: size, height: size, padding: f, borderRadius: r, background: FRAME[fk].frame, marginTop: size * 0.06,
        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.45), 0 2px 5px rgba(0,0,0,0.45)' }}>
      <span className="relative block w-full h-full overflow-hidden"
        style={{ borderRadius: r - f, background: el ? `url(/tierlist/bg-${el}.png) center / 108% 108% no-repeat` : `${SHEEN}, ${FRAME[fk].dark}`,
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.35)' }}>
        {el && <span aria-hidden className="absolute inset-0 bg-black/20 pointer-events-none" />}
        <FaceImg key={u.id} u={u} />
      </span>
      {el && <img src={`/tierlist/el-${el}.png`} alt="" className="absolute left-0 bottom-0 w-[31%] h-[31%] pointer-events-none" style={{ filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.6))' }} />}
      {TYPE_IMG[u.t] && <img src={TYPE_IMG[u.t]} alt="" className="absolute right-0 bottom-0 w-[27%] h-[27%] pointer-events-none" style={{ filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.6))' }} />}
      {stars && <img src={stars} alt="" className="absolute left-[8%] w-[84%] h-auto pointer-events-none" style={{ top: size * -0.06, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))' }} />}
    </Tag>
  )
}

// ── การ์ดเกียร์ (ชุดเดียวกับการ์ดเรนเจอร์) ──
//   กรอบทองทุกดาว → พื้นเทาเข้ม → ไอคอนเกียร์ · รูปดาวของเกมบนขอบบน
//   ป้ายช่อง gear_weapon/armor/accessory (แผ่นไม้ 93×39) ห้อยที่ขอบล่าง
const GEAR_GOLD = 'linear-gradient(135deg, #ffe36e 0%, #ffb300 25%, #f39800 50%, #ffd84d 75%, #e48a00 100%)'
const GEAR_BG = 'radial-gradient(circle at 50% 42%, #4a4652 0%, #2a2730 75%), #2a2730'

/** การ์ดเกียร์ — size = ความกว้างการ์ด (ดาวยื่นเหนือขอบบน ~6% · ป้ายช่องยื่นใต้ขอบล่าง ~10%) */
export function GearTile({ g, size = 36, onClick, T }: { g: CalGear; size?: number; onClick?: () => void; T: Tfn }) {
  const Tag = onClick ? 'button' : 'span'
  const f = size * 0.07, r = size * 0.14
  const stars = g.g ? `/gacha/images/${Math.min(9, g.g)}star.png` : null
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} title={`${g.n.en} · ${g.g}★`} aria-label={trT(g.n)}
      className="relative block shrink-0 transition-transform hover:-translate-y-0.5 hover:z-10 active:scale-95"
      style={{ width: size, height: size, padding: f, borderRadius: r, background: GEAR_GOLD, marginTop: size * 0.06, marginBottom: size * 0.1,
        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.45), 0 2px 5px rgba(0,0,0,0.45)' }}>
      <span className="relative block w-full h-full overflow-hidden"
        style={{ borderRadius: r - f, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.4)',
          background: `${SHEEN}, ${GEAR_BG}` }}>
        <img src={gearIcon(g.id)} alt="" loading="lazy" decoding="async" draggable={false}
          className="absolute inset-[8%] w-[84%] h-[84%] object-contain pointer-events-none"
          style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))' }}
          onError={e => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden' }} />
      </span>
      {stars && <img src={stars} alt="" className="absolute left-[8%] w-[84%] h-auto pointer-events-none" style={{ top: size * -0.06, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))' }} />}
      {SLOT_IMG[g.s] && <img src={SLOT_IMG[g.s]} alt="" className="absolute left-1/2 -translate-x-1/2 w-[62%] h-auto pointer-events-none"
        style={{ bottom: size * -0.12, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))' }} />}
    </Tag>
  )
}

/** สรุปเกียร์ใหม่ตามแบบรูปอ้างอิง: "อาวุธ 8★ ×3" */
export function gearSummary(gears: CalGear[]): { s: CalGear['s']; g: number; n: number }[] {
  const m = new Map<string, { s: CalGear['s']; g: number; n: number }>()
  for (const x of gears) {
    const k = `${x.s}${x.g}`
    if (!m.has(k)) m.set(k, { s: x.s, g: x.g, n: 0 })
    m.get(k)!.n++
  }
  return [...m.values()].sort((a, b) => b.g - a.g || a.s.localeCompare(b.s))
}
