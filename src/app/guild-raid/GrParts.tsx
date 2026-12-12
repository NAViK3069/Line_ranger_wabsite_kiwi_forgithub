'use client'

// ====================================================
// ชิ้นส่วนที่ใช้ร่วมกันของหน้า /guild-raid — ไอคอนเกม · รอบพื้นที่ประจำสัปดาห์ · ค่าพลังตามเลเวล · แลนด์มาร์กของพื้นที่
// ====================================================

import { useEffect, useState } from 'react'
import type { AtlasKey, TIcon } from '@/lib/infinityTower'
import type { GrGrade, GrGuardian, GuildRaidIndex } from '@/lib/guildRaid'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import { GameIcon } from '../infinity-tower/atlas'
import type { L, Tfn } from '../main-stage/StageParts'
import { IMG_LANG } from '@/i18n/langs'

// ── ไอคอนของเกม ──
export const IC = {
  portalNormal: { atlas: 'grmain', frame: 'guild_raid_main_portal_normal.png' } as TIcon,
  portalEvent: { atlas: 'grmain', frame: 'guild_raid_main_portal_event.png' } as TIcon,
  stairs: { atlas: 'grmain', frame: 'guild_raid_main_portal.png' } as TIcon,
  timer: { atlas: 'grmain', frame: 'guild_raid_main_timer.png' } as TIcon,
  day: { atlas: 'grmain', frame: 'guild_raid_main_day_icon.png' } as TIcon,
  lock: { atlas: 'grmain', frame: 'guild_raid_map_randmark_lock.png' } as TIcon,
  first: { atlas: 'grenter', frame: 'guild_raid_start_first_attack_icon.png' } as TIcon,
  last: { atlas: 'grenter', frame: 'guild_raid_start_last_attack_icon.png' } as TIcon,
  trophy: { atlas: 'grenter', frame: 'guild_raid_start_icon_trophy.png' } as TIcon,
  star: { atlas: 'grenter', frame: 'guild_guardians_star.png' } as TIcon,
  info: { atlas: 'grenter', frame: 'guild_raid_start_info_icon.png' } as TIcon,
  refresh: { atlas: 'grenter', frame: 'guild_raid_main_refresh_icon.png' } as TIcon,
  ruby: { atlas: 'popup', frame: 'pop_gift_icon_00.png' } as TIcon,
  gem: { atlas: 'commonui', frame: 'pop_gift_icon_gem_coin.png' } as TIcon,
}
/** ภาพภารกิจของเกม (event_mission_icon) — ตัดเก็บไว้ใน public/guild-raid (atlas เต็มหนัก 1.7 MB) */
export const MISSION_IMG = {
  play: '/guild-raid/raid-play.webp',
  first: '/guild-raid/first-attack.webp',
  last: '/guild-raid/last-attack.webp',
  maxDamage: '/guild-raid/max-damage.webp',
  event: '/guild-raid/event-raid.webp',
}
export const titleIcon = (lang: L): TIcon => ({ atlas: 'grmain', frame: `ml_guild_raid_main_title_${IMG_LANG[lang]}.png` })
export const eventTitleIcon = (lang: L): TIcon => ({ atlas: 'grmain', frame: `ml_guild_raid_main_event_${IMG_LANG[lang]}.png` })
/** ชื่อพื้นที่แบบตัวหนังสือของเกม (ml_gr0N-text_<ภาษา>) */
export const areaTextIcon = (area: string, lang: L): TIcon => ({ atlas: `gra${area.slice(2)}` as AtlasKey, frame: `ml_gr${area.slice(2)}-text_${IMG_LANG[lang]}.png` })
/** รูปบอสอีเวนต์เรด (g1NN → battle_img_guardian1NN) */
export const eventBossIcon = (guardian: string): TIcon | null => {
  const m = guardian.match(/^g(1\d\d)-/)
  return m ? { atlas: 'grcollabo', frame: `battle_img_guardian${m[1]}.png` } : null
}
/**
 * ภาพผู้พิทักษ์ตามดาว — ไฟล์ของเกมแยกโฟลเดอร์ต่อดาว (g001-ssonya2 / g129-guardian4 …)
 *   เช็คจาก res/_raw: ทุกดาวมีภาพของตัวเอง ยกเว้นผู้พิทักษ์ 8 ดาว (g013–g016) ที่มีแค่ภาพดาว 1
 */
export const gradeSprite = (g: GrGuardian, grade: number) =>
  g.grades.length > 4 ? g.code : g.grades[Math.min(grade, g.grades.length) - 1]?.unit ?? g.code
export const thumb = (code: string): TIcon => ({ url: `${LERICO_ORIGIN}/res/${code}/${code}-thum.png` })

// ── ธาตุ / ประเภท ──
export const elIcon = (el: string) => `/tierlist/el-${el === 'tree' ? 'wood' : el}.png`
export const elName = (el: string, T: Tfn) => ({
  fire: T('ไฟ', 'Fire'), water: T('น้ำ', 'Water'), tree: T('ไม้', 'Wood'), light: T('แสง', 'Light'), dark: T('มืด', 'Dark'), none: T('ไม่มีธาตุ', 'No element'),
} as Record<string, string>)[el] ?? el
/** ธาตุที่ชนะทาง (ตาราง unit_elmt_cntrry: ไฟ > ไม้ > น้ำ > ไฟ · แสง ↔ มืด) → ธาตุที่ควรใช้ตีบอสธาตุนี้ */
export const COUNTER_OF: Record<string, string> = { tree: 'fire', water: 'tree', fire: 'water', light: 'dark', dark: 'light' }
export const EL_RING: Record<string, string> = {
  fire: 'ring-rose-400/70', water: 'ring-sky-400/70', tree: 'ring-lime-400/70', light: 'ring-amber-300/70', dark: 'ring-fuchsia-400/70', none: 'ring-slate-300/50',
}
export function ElIcon({ el, className = 'w-4 h-4' }: { el: string; className?: string }) {
  if (!el || el === 'none') return <span className={`inline-block rounded-full bg-slate-400/60 ${className}`} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={elIcon(el)} alt={el} className={`inline-block ${className}`} draggable={false} />
}

// ── รอบพื้นที่ประจำสัปดาห์ ──
//   game_factor GUILD_RAID_AREA_START_POINT_DATETIME = เวลาเกาหลี (GMT+9) · ทุก GUILD_RAID_AREA_REFRESH_PERIOD_MINUTES เปลี่ยนพื้นที่
//   ลำดับจริงมาจากเซิร์ฟเวอร์ (ไม่มีในไฟล์เกม) — เทียบกับเกมจริง: หน้า "ผู้พิทักษ์กิลด์" มีแค่ 12 ตัว (ra01–ra06)
//   เรียง H.B/Thunder → Pico/Condor → Tutangki/Poppins → Phoenix/C.Legendary → Sonya/Wilson → Vlad/Bluebell
//   สัปดาห์ 23 พ.ย. 2026 (w=218) = ra04 · 30 พ.ย. (w=219) = ra03 → ใช้ลำดับนี้วนต่อ · ra07–ra08 ปลดออกจากรอบแล้ว
export const ROTATION = ['ra04', 'ra03', 'ra02', 'ra05', 'ra01', 'ra06']
const ROTATION_ANCHOR = 218
export function rotationStart(r: GuildRaidIndex['rotation']): number {
  const m = r.start.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/)
  if (!m) return Date.UTC(2022, 8, 18, 15)
  // เกมเปลี่ยนพื้นที่ตอนเที่ยงคืนญี่ปุ่น (GMT+9 = 22:00 ไทย) ไม่ใช่ตามชั่วโมงในค่านี้ — เทียบตัวนับเวลาในเกมแล้ว
  //   (game_factor GUILD_RAID_INITIAL_START_HOUR = 0) → ใช้แค่วันที่ เวลาเริ่ม 00:00 GMT+9
  return Date.UTC(+m[1], +m[2] - 1, +m[3], 0 - 9)
}
export interface Week { index: number; area: string; next: string; start: number; end: number }
export function weekAt(r: GuildRaidIndex['rotation'], at: number): Week {
  const t0 = rotationStart(r), period = r.periodMin * 60_000
  const w = Math.floor((at - t0) / period), n = ROTATION.length
  const k = (((w - ROTATION_ANCHOR) % n) + n) % n
  return { index: w, area: ROTATION[k], next: ROTATION[(k + 1) % n], start: t0 + w * period, end: t0 + (w + 1) * period }
}

/** เวลาปัจจุบัน (อัปเดตทุก step ms) */
export function useNow(step = 1000) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), step)
    return () => clearInterval(id)
  }, [step])
  return now
}

export function countdown(ms: number, T: Tfn) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const two = (n: number) => String(n).padStart(2, '0')
  return d > 0 ? T(`${d} วัน ${two(h)}:${two(m)}:${two(sec)}`, `${d}d ${two(h)}:${two(m)}:${two(sec)}`) : `${two(h)}:${two(m)}:${two(sec)}`
}

// ── ค่าพลังตามเลเวล (สูตรเดียวกับยูนิตทั้งเกม — ยืนยันจาก libgame) ──
export function statsAt(g: GrGrade, level: number) {
  const L = Math.max(1, Math.min(level, g.maxLevel))
  const at = (k: keyof GrGrade['base']) => Math.floor(g.base[k] + g.per[k] * (L - 1))
  return { hp: at('hp'), atk: at('atk'), satk: at('satk'), def: at('def'), sdef: at('sdef') }
}

/** ดาวผู้พิทักษ์ (ดาวของเกม guild_guardians_star) */
export function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex items-center -space-x-0.5" aria-label={`★${n}`}>
      {Array.from({ length: n }, (_, i) => <GameIcon key={i} icon={IC.star} size={size} />)}
    </span>
  )
}
