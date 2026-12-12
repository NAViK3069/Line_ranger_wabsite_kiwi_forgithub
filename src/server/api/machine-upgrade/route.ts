// GET /api/machine-upgrade — อัพเกรดปราสาท: ค่าสถานะ + ค่าใช้จ่ายรายเลเวลของทั้ง 17 หมวด · รันเฉพาะตอน build
// ข้อมูลเกมของเรา (src/lib/machineUpgrade.ts) · ไม่มีตาราง machine_upgrade → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { machineUpgradeData } from '@/lib/machineUpgrade'

export async function GET() {
  try {
    return NextResponse.json(machineUpgradeData())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
