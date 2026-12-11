// GET /api/rangers-pass — Rangers Pass: รางวัลรายเลเวล FREE/PAID ทุกซีซั่นที่กู้ได้ + ของในกล่อง + ป้อมพาส · รันเฉพาะตอน build
// ข้อมูลเกมของเรา (src/lib/rangersPass.ts) · ไม่มีตาราง → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { rangersPassData } from '@/lib/rangersPass'

export async function GET() {
  try {
    return NextResponse.json(rangersPassData())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
