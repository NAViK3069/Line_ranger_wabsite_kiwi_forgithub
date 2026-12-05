// GET /api/space-train — ซีซั่น แผนที่ สเตจ รางวัล กติกาของ Space Train (รถไฟอวกาศ) · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: space_train_* + game_factor + lang_prop (src/lib/spaceTrain.ts)
// ตาราง space_train_* ยังไม่อยู่ใน branch gamedata → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { spaceTrainIndex } from '@/lib/spaceTrain'

export async function GET() {
  try {
    return NextResponse.json(spaceTrainIndex())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
