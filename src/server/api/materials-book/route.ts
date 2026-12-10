// GET /api/materials-book — รายการวัตถุดิบวิวัฒนาการทั้งหมด (game_item EV_MTRL) แบบย่อ · รันเฉพาะตอน build
// ข้อมูลเกมของเรา (src/lib/materialsBook.ts) · ไม่มีตาราง → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { materialsBookList } from '@/lib/materialsBook'

export async function GET() {
  try {
    return NextResponse.json(materialsBookList())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
