// GET /api/labyrinth — แผนที่เขาวงกตทั้งหมด + ด่าน + โบราณวัตถุ + โทษปรับ + รางวัล · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: labyrinth_* (src/lib/labyrinth.ts)
// ตาราง labyrinth_* ยังไม่อยู่ใน branch gamedata → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { labyrinthIndex } from '@/lib/labyrinth'

export async function GET() {
  try {
    return NextResponse.json(labyrinthIndex())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
