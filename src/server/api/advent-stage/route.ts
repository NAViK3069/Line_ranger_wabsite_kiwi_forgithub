// GET /api/advent-stage — พื้นที่และด่านทั้งหมดของ Advent Stage (สเตจจุติ) · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: advent_stage + advent_stage_reward + advent_stage_boss_detail + advent_stage_gimmick (src/lib/adventStage.ts)
// ตาราง advent_* ยังไม่อยู่ใน branch gamedata → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { adventStageIndex } from '@/lib/adventStage'

export async function GET() {
  try {
    return NextResponse.json(adventStageIndex())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
