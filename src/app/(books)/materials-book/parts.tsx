'use client'

// ====================================================
// ชิ้นส่วนของหน้า /materials-book ที่ใช้ร่วมกัน (รายการ + หน้าต่างรายละเอียด)
// ====================================================

import type { EvoKind, MatCat, SrcMode } from '@/lib/materialsBook'
import { Stars } from '@/app/special-stage/DropCards'
import type { Lang } from '@/i18n/langs'

export type L = Lang
export type Tfn = (th: string, en: string) => string

const LERICO = 'https://rangers.lerico.net/res'
/** รูปวัตถุดิบ — lerico ตรงๆ (plain <img> ไม่ผ่าน Worker) */
export const matIcon = (code: string) => `${LERICO}/evolve_items/evolve_material_${code}.png`
export const unitThumb = (code: string) => `${LERICO}/${code}/${code}-thum.png`
export const FALLBACK = '/gacha/images/No_image_SkillorAbility.png'

/** ลำดับหมวด (ชุดเดียวกับ MAT_CATS ใน lib — ไฟล์ lib ใช้ fs จึง import ค่าเข้าฝั่ง browser ไม่ได้) */
export const MAT_CATS: MatCat[] = ['potion', 'rune', 'gem', 'special', 'potential', 'event', 'legacy']

/** img = วัตถุดิบตัวอย่างของหมวด ใช้เป็นไอคอนปุ่มกรอง */
export const CAT_LABEL: Record<MatCat, { th: string; en: string; sth: string; sen: string; icon: string; tone: string; img: string }> = {
  potion: { th: 'น้ำยาอัพเกรด', en: 'Evolution Potions', sth: 'น้ำยา', sen: 'Potions', icon: 'science', tone: 'text-emerald-300', img: 'ev-104' },
  rune: { th: 'รูน & อัญมณีอัลตร้า', en: 'Ultra Runes & Jewels', sth: 'รูนอัลตร้า', sen: 'Ultra', icon: 'diamond', tone: 'text-sky-300', img: 'uv-035' },
  gem: { th: 'อัญมณีธาตุ', en: 'Element Gems', sth: 'อัญมณีธาตุ', sen: 'Element', icon: 'local_fire_department', tone: 'text-rose-300', img: 'uv-901' },
  special: { th: 'วัสดุพิเศษ', en: 'Special Materials', sth: 'วัสดุพิเศษ', sen: 'Special', icon: 'auto_awesome', tone: 'text-amber-300', img: 'hv-001' },
  potential: { th: 'ศักยภาพ', en: 'Potential', sth: 'ศักยภาพ', sen: 'Potential', icon: 'trending_up', tone: 'text-fuchsia-300', img: 'pt-001' },
  event: { th: 'ของอีเว้นท์', en: 'Event Items', sth: 'อีเว้นท์', sen: 'Event', icon: 'celebration', tone: 'text-pink-300', img: 'uv-150' },
  legacy: { th: 'วัตถุดิบรุ่นแรก', en: 'Classic Materials', sth: 'รุ่นแรก', sen: 'Classic', icon: 'history', tone: 'text-gray-300', img: 'ev-01' },
}

/** แบบอัพเกรด — คำเดียวกับส่วน [แล็บ] ในหน้ารายละเอียดเรนเจอร์ (LabSection) */
export const KIND_LABEL: Record<EvoKind, { th: string; en: string; tone: string }> = {
  EVOLUTION: { th: 'อัพเกรด', en: 'Evolution', tone: 'from-emerald-400 to-teal-600' },
  TRANSCEND: { th: 'อัพเกรดอัลตร้า', en: 'Ultra Evolution', tone: 'from-sky-400 to-indigo-600' },
  HYPER: { th: 'อัพเกรดไฮเปอร์', en: 'Hyper Evolution', tone: 'from-pink-400 to-fuchsia-600' },
  ELEMENT: { th: 'ปลดล็อกธาตุ', en: 'Element Unlock', tone: 'from-amber-300 to-orange-600' },
  SWITCH_TRANSCEND: { th: 'สลับเป็นอัลตร้า', en: 'Switch to Ultra', tone: 'from-violet-400 to-purple-600' },
  SWITCH_HYPER: { th: 'สลับเป็นไฮเปอร์', en: 'Switch to Hyper', tone: 'from-rose-400 to-pink-600' },
}

export const MODE_LABEL: Record<SrcMode, { th: string; en: string; icon: string }> = {
  'main-normal': { th: 'สเตจหลัก · ปกติ', en: 'Main Stage · Normal', icon: '/home-icons/mission-main-stage.webp' },
  'main-hard': { th: 'สเตจหลัก · Hard', en: 'Main Stage · Hard', icon: '/home-icons/mission-main-stage.webp' },
  'main-extreme': { th: 'สเตจหลัก · Extreme', en: 'Main Stage · Extreme', icon: '/home-icons/mission-main-stage.webp' },
  special: { th: 'สเตจพิเศษ', en: 'Special Stage', icon: '/home-icons/mission-special-stage.webp' },
  advent: { th: 'สเตจจุติ', en: 'Advent Stage', icon: '/home-icons/mission-advent-stage.webp' },
  tower: { th: 'หอคอยอนันต์', en: 'Infinity Tower', icon: '/home-icons/mission-infinity-tower.webp' },
  event: { th: 'สเตจอีเว้นท์', en: 'Event Stage', icon: '/home-icons/mission-event-stage.webp' },
  train: { th: 'รถไฟอวกาศ', en: 'Space Train', icon: '/home-icons/mission-spacetrain.webp' },
}

export const SRC_KIND_LABEL: Record<string, { th: string; en: string }> = {
  drop: { th: 'ของที่อาจได้รับ', en: 'Possible drop' },
  first: { th: 'เคลียร์ครั้งแรก', en: 'First clear' },
  clear: { th: 'รางวัลผ่านชั้น', en: 'Floor clear' },
  mission: { th: 'รางวัลภารกิจ', en: 'Mission reward' },
  point: { th: 'รางวัลคะแนนสะสม', en: 'Point reward' },
  rank: { th: 'รางวัลอันดับ', en: 'Rank reward' },
  box: { th: 'กล่องดาว', en: 'Star box' },
}

/** ลิงก์ไปหน้าโหมด เปิดด่าน/ชั้น/ครั้งนั้นไว้ (พารามิเตอร์ที่หน้านั้นอ่านตอนโหลด) */
export function spotHref(m: SrcMode, c: string): string {
  switch (m) {
    case 'main-normal': case 'main-hard': case 'main-extreme': return `/main-stage?s=${encodeURIComponent(c)}`
    case 'special': return `/special-stage?s=${encodeURIComponent(c)}`
    case 'advent': return `/advent-stage?s=${encodeURIComponent(c)}`
    case 'tower': return `/infinity-tower?f=${encodeURIComponent(c)}`
    case 'event': return `/event-stage?s=${encodeURIComponent(c)}`
    case 'train': return '/spacetrain'
  }
}

/** นาที → "10 นาที" / "4 ชม." / "1 ชม. 30 นาที" */
export function fmtMinutes(min: number, T: Tfn): string {
  const h = Math.floor(min / 60), m = min % 60
  if (!h) return T(`${m} นาที`, `${m} min`)
  if (!m) return T(`${h} ชม.`, `${h} h`)
  return T(`${h} ชม. ${m} นาที`, `${h} h ${m} min`)
}

export const fmt = (n: number) => n.toLocaleString('en-US')

/** รูปวัตถุดิบขนาดตายตัว (รูปโหลดช้าไม่ดันเลย์เอาต์) — รูปหาย = รูปสำรอง */
export function MatImg({ code, size, className = '' }: { code: string; size: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={matIcon(code)} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false}
      className={`object-contain shrink-0 ${className}`} style={{ width: size, height: size }}
      onError={e => { const i = e.currentTarget; i.onerror = null; i.src = FALLBACK }} />
  )
}

/** กรอบไอคอนตามเกรด (★1 เทา → ★5 ทอง) */
export const GRADE_FRAME: Record<number, string> = {
  1: 'from-slate-400/30 to-slate-700/30 ring-slate-300/25',
  2: 'from-emerald-400/30 to-emerald-800/30 ring-emerald-300/30',
  3: 'from-sky-400/30 to-indigo-800/30 ring-sky-300/35',
  4: 'from-violet-400/35 to-purple-900/30 ring-violet-300/40',
  5: 'from-amber-300/40 to-orange-800/30 ring-amber-300/50',
}

/** ดาวเกรดตามหมวด — รูน/อัญมณีอัลตร้า + ของอีเว้นท์ = ดาวอัลตร้า (ชุด 2) · วัสดุพิเศษ = ดาวไฮเปอร์ (ชุด 4) · ที่เหลือ = ดาวทอง */
const CAT_STARS: Partial<Record<MatCat, 1 | 2 | 4>> = { rune: 2, event: 2, special: 4 }
export function MatStars({ cat, n }: { cat: MatCat; n: number }) {
  return <Stars s={{ set: CAT_STARS[cat] ?? 1, n }} />
}

/** ไอคอน "ผลิตในแล็บ" ของเกม (event_mission_icon · pop_mission_frame_production_material.png) */
export const LAB_ICON = '/home-icons/lab-production.webp'
export function LabIcon({ size, className = '' }: { size: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={LAB_ICON} alt="" width={size} height={size} draggable={false} className={`shrink-0 rounded-full ${className}`} style={{ width: size, height: size }} />
}
