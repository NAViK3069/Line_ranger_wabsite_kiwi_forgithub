import type { SpArea } from '@/lib/specialStage'

type AreaSchedule = Pick<SpArea, 'code' | 'name' | 'period' | 'open' | 'useable' | 'days'>

const notices = [
  // LINE Rangers event 100030347 and maintenance 100029997 (13:00 JST).
  { code: 'sa11', name: 'My Hero Academia', rawStart: 1795654800000, rawEnd: 1795791599000,
    start: Date.parse('2026-11-30T13:00:00+09:00'), maintenanceDay: Date.parse('2026-12-28T00:00:00+09:00') },
  // LY Corporation, https://prtimes.jp/main/html/rd/p/000001355.000129774.html
  { code: 'sa09', name: '11.5th Anniversary', rawStart: 1577409000000, rawEnd: 1641337199000,
    start: Date.parse('2025-08-29T00:00:00+09:00'), maintenanceDay: Date.parse('2025-09-30T00:00:00+09:00') },
]

export function eventNotice(a: AreaSchedule) {
  // Area codes are reused. Apply a notice only to the conflicting record it documents.
  return a.open === 'PERIOD' && notices.find(n => n.code === a.code && n.name === a.name.en
    && n.rawStart === a.period?.[0] && n.rawEnd === a.period?.[1]) || undefined
}

/** เกมขึ้นวันใหม่ตอนเที่ยงคืนญี่ปุ่น (GMT+9 = 22:00 เวลาไทย) — วันในสัปดาห์ของเกม 0 = จันทร์ … 6 = อาทิตย์ */
export const GAME_TZ_OFFSET = 9 * 3_600_000
export function gameWeekday(now: number): number {
  return (new Date(now + GAME_TZ_OFFSET).getUTCDay() + 6) % 7
}

export type Status = 'open' | 'today-off' | 'upcoming' | 'ended' | 'closed' | 'maintenance'
export function statusOf(a: AreaSchedule, now: number): Status {
  if (!a.useable) return 'closed'
  const notice = eventNotice(a)
  if (notice) {
    if (now < notice.start) return 'upcoming'
    if (now < notice.maintenanceDay) return 'open'
    // The announcement gives the maintenance date but no hour.
    if (now < notice.maintenanceDay + 86_400_000) return 'maintenance'
    return 'ended'
  }
  if (a.open === 'PERIOD' && a.period) {
    if (now < a.period[0]) return 'upcoming'
    if (now > a.period[1]) return 'ended'
  }
  if (a.open === 'DAY_WEEK' && a.days) return a.days[gameWeekday(now)] ? 'open' : 'today-off'
  return 'open'
}

export type Filter = 'today' | 'DAY_WEEK' | 'PERIOD' | 'all'

/** ลำดับกลุ่มในรายการ: เปิดอยู่ → เปิดวันอื่น/กำลังจะเปิด → จบแล้ว → ปิดในเกม (ในกลุ่มเรียงตามลำดับเกม) */
const RANK: Record<Status, number> = { open: 0, maintenance: 1, upcoming: 1, 'today-off': 1, ended: 2, closed: 3 }

export function visibleAreas(areas: SpArea[], filter: Filter, now: number): SpArea[] {
  const groups: SpArea[][] = [[], [], [], []]
  for (const area of areas) {
    const status = statusOf(area, now)
    if (filter !== 'all') {
      if (status === 'ended' || status === 'closed') continue
      if (filter === 'today' ? status !== 'open' : area.open !== filter) continue
    }
    groups[RANK[status]].push(area)
  }
  return groups.flat()
}
