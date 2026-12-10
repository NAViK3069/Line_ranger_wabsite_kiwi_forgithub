// ====================================================
// ประเภทด่านของเครื่องคิด EXP — ป้ายชื่อ ไอคอน สี ระดับความยาก (ใช้ร่วมกันระหว่างหน้า + ตัวเลือกด่าน)
// ====================================================

import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { TIcon } from '@/lib/infinityTower'
import type { ExpCalcData, ExpCat, ExpGroup, ExpStage } from '@/lib/expCalc'
import { statusOf, type Status } from '../special-stage/schedule'

/** ไอคอนของเกม (atlas popup = ไฟล์บนเว็บเราเอง ไม่ผ่าน Worker) */
export const IC: Record<'heart' | 'exp' | 'can' | 'medal' | 'ruby' | 'coin', TIcon> = {
  heart: { atlas: 'popup', frame: 'pop_gift_icon_03.png' },
  exp: { atlas: 'popup', frame: 'pop_gift_icon_09.png' },
  /** กระป๋องบูสเตอร์ EXP */
  can: { atlas: 'popup', frame: 'pop_gift_icon_08.png' },
  /** เหรียญอันดับ (หัวข้อ เลเวลตอนนี้) */
  medal: { atlas: 'popup', frame: 'pop_gift_icon_medal_rank100.png' },
  ruby: { atlas: 'popup', frame: 'pop_gift_icon_00.png' },
  coin: { atlas: 'popup', frame: 'pop_gift_icon_02.png' },
}

export type Tfn = (th: string, en: string) => string

export interface CatMeta {
  /** แท็บใหญ่ในตัวเลือกด่าน */
  family: 'main' | 'special' | 'advent'
  icon: string
  title: [string, string]
  /** ชิปโหมด (ด่านหลัก) */
  mode?: [string, string]
  tone: string
  /** สีพื้นการ์ด (ไล่สี) */
  card: string
}

export const CAT: Record<ExpCat, CatMeta> = {
  normal: { family: 'main', icon: '/home-icons/mission-main-stage.webp', title: ['สเตจหลัก', 'Main Stage'], mode: ['ปกติ', 'Normal'],
    tone: 'bg-emerald-400/20 text-emerald-100 ring-emerald-300/50', card: 'from-emerald-500/15' },
  hard: { family: 'main', icon: '/home-icons/mission-main-stage.webp', title: ['สเตจหลัก', 'Main Stage'], mode: ['Hard', 'Hard'],
    tone: 'bg-amber-400/20 text-amber-100 ring-amber-300/50', card: 'from-amber-500/15' },
  extreme: { family: 'main', icon: '/home-icons/mission-main-stage.webp', title: ['สเตจหลัก', 'Main Stage'], mode: ['Extreme', 'Extreme'],
    tone: 'bg-rose-500/25 text-rose-100 ring-rose-300/50', card: 'from-rose-500/15' },
  special: { family: 'special', icon: '/home-icons/mission-special-stage.webp', title: ['สเตจพิเศษ', 'Special Stage'],
    tone: 'bg-sky-400/20 text-sky-100 ring-sky-300/50', card: 'from-sky-500/15' },
  advent: { family: 'advent', icon: '/home-icons/mission-advent-stage.webp', title: ['สเตจจุติ', 'Advent Stage'],
    tone: 'bg-orange-400/20 text-orange-100 ring-orange-300/50', card: 'from-orange-500/15' },
}

// ระดับความยาก: สเตจพิเศษ 1–4 · สเตจจุติ very_easy..very_hard
const DIFF: Record<string, { th: string; en: string; tone: string }> = {
  '1': { th: 'ง่าย', en: 'Easy', tone: 'text-emerald-300' },
  '2': { th: 'ปกติ', en: 'Normal', tone: 'text-sky-300' },
  '3': { th: 'ยาก', en: 'Hard', tone: 'text-amber-300' },
  '4': { th: 'นรก', en: 'Hell', tone: 'text-rose-300' },
  very_easy: { th: 'ง่ายมาก', en: 'Very easy', tone: 'text-teal-300' },
  easy: { th: 'ง่าย', en: 'Easy', tone: 'text-emerald-300' },
  normal: { th: 'ปกติ', en: 'Normal', tone: 'text-sky-300' },
  hard: { th: 'ยาก', en: 'Hard', tone: 'text-amber-300' },
  very_hard: { th: 'ยากมาก', en: 'Very hard', tone: 'text-rose-300' },
}
export const diffOf = (d: ExpStage['d']) => (d == null ? null : DIFF[String(d)] ?? null)

export const imgUrl = (g: ExpGroup) => `${LERICO_ORIGIN}/res/${g.img}`

/** ป้ายด่านแบบสั้น: ด่านหลัก "37-12" · พิเศษ/จุติ "ด่าน 3" */
export const stageLabel = (cat: ExpCat, s: ExpStage, T: Tfn) =>
  CAT[cat].family === 'main' ? s.l : `${T('ด่าน', 'Stage')} ${s.l}`

/** หาด่านจากรหัส (ข้อมูลอาจเปลี่ยนหลังอัปเดตเกม → ไม่เจอ = null) */
export function findStage(data: ExpCalcData, cat: ExpCat, stage: string): { group: ExpGroup; stage: ExpStage } | null {
  for (const g of data.cats[cat] ?? []) {
    const s = g.stages.find(x => x.c === stage)
    if (s) return { group: g, stage: s }
  }
  return null
}

/**
 * สถานะดาวของสเตจพิเศษ ณ ตอนนี้ — statusOf ตัวเดียวกับ /special-stage (ปิดในเกม · ช่วงวันที่ · วันในสัปดาห์ · ประกาศอีเวนต์)
 * ไม่มีตารางเปิด (ข้อมูลเก่า) = ถือว่าเปิด
 */
export function spStatus(g: ExpGroup, now: number): Status {
  if (!g.sch) return g.off ? 'closed' : 'open'
  return statusOf({ code: g.code, name: g.name, useable: !g.off, open: g.sch.open, days: g.sch.days, period: g.sch.period } as Parameters<typeof statusOf>[0], now)
}
/** ดาวที่เลือกได้ในเครื่องคิด = เปิดอยู่จริงวันนี้ หรือเปิดวันอื่นในสัปดาห์ (แบบแท็บ "เปิดวันนี้" + "รายสัปดาห์" ของ /special-stage) */
export const SP_PICKABLE: Status[] = ['open', 'today-off']
export const SP_STATUS_LABEL: Partial<Record<Status, { th: string; en: string; tone: string }>> = {
  open: { th: 'เปิดอยู่', en: 'Open', tone: 'bg-emerald-500/20 text-emerald-100 ring-emerald-400/40' },
  'today-off': { th: 'วันนี้ไม่เปิด', en: 'Not today', tone: 'bg-white/10 text-gray-300 ring-white/15' },
  upcoming: { th: 'ยังไม่เปิด', en: 'Upcoming', tone: 'bg-sky-500/20 text-sky-200 ring-sky-400/30' },
  maintenance: { th: 'ปิดเมื่อเริ่มปรับปรุง', en: 'Ends at maintenance', tone: 'bg-amber-500/20 text-amber-200 ring-amber-400/30' },
  ended: { th: 'จบแล้ว', en: 'Ended', tone: 'bg-white/10 text-gray-400 ring-white/15' },
  closed: { th: 'ปิดในเกม', en: 'Closed in game', tone: 'bg-rose-500/15 text-rose-200 ring-rose-400/25' },
}
