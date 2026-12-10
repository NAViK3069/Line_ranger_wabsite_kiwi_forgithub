// GET /api/materials-book/[code] — รายละเอียดวัตถุดิบ 1 ชิ้น (แปรรูป · ผลิตในแล็บ · ได้จากไหน · ใช้อัพเกรดใคร) · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { materialDetail } from '@/lib/materialsBook'

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!/^[a-z]{2}-[a-z0-9-]+$/.test(code ?? '')) return NextResponse.json({ error: 'Invalid code' }, { status: 400 })
  let detail = null
  try { detail = materialDetail(code) } catch { /* ไม่มีตาราง */ }
  if (!detail) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(detail)
}
