// GET /api/event-stage — อีเว้นท์ทุกครั้ง (ด่าน 3 ระดับ + ป้อม) + กติกาจาก game_factor · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: event_stage + event_stage_structure_area + event_structure (src/lib/eventStage.ts)
// ตาราง event_* ยังไม่อยู่ใน branch gamedata → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { eventStageIndex } from '@/lib/eventStage'

export async function GET() {
  try {
    return NextResponse.json(eventStageIndex())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
