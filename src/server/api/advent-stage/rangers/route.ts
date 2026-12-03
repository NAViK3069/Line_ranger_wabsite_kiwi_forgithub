// GET /api/advent-stage/rangers — เรนเจอร์ที่มีความสามารถต้านทาน + เรนเจอร์ที่ใช้เรนเจอร์จุติอัพเกรดไฮเปอร์ · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { adventRangers } from '@/lib/adventStage'

export async function GET() {
  try {
    return NextResponse.json(adventRangers())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
