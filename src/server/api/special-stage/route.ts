// GET /api/special-stage — ดาวและด่านทั้งหมดของ Special Stage (สเตจพิเศษ) · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: special_area + special_stage + special_stage_reward (src/lib/specialStage.ts)
// ตาราง special_* ยังไม่อยู่ใน branch gamedata → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { specialStageIndex } from '@/lib/specialStage'

export async function GET() {
  try {
    return NextResponse.json(specialStageIndex())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
