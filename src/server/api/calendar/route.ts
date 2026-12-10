// GET /api/calendar — ปฏิทินอีเว้นท์รายเดือน (เรนเจอร์/เกียร์ใหม่ · สเตจอีเว้นท์ · คอลแลบ · รถไฟอวกาศ …) · รันเฉพาะตอน build
// ข้อมูลเกมของเรา + วันที่โฟลเดอร์ไฟล์บน lerico (src/lib/calendar.ts) · ไม่มีตาราง → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { buildCalendar } from '@/lib/calendar'

export async function GET() {
  try {
    return NextResponse.json(buildCalendar())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
