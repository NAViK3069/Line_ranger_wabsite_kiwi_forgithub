// GET /api/exp-calculator — ตาราง EXP ต่อเลเวลผู้เล่น + ขนนก/EXP ของด่านหลักทุกโหมด · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: level_figure_info / game_factor / area / stage (src/lib/expCalc.ts)
// ไม่มีตาราง → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { expCalcData } from '@/lib/expCalc'

export async function GET() {
  try {
    return NextResponse.json(expCalcData())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
