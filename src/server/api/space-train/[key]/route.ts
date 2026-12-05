// GET /api/space-train/[key] — รางของสเตจเดียว (ทุกระดับ ทุกเลน) · key = <แผนที่ YYMM>-<สเตจ> เช่น 2512-3 · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { spaceTrainStageLines } from '@/lib/spaceTrain'

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!/^\d{4}-\d{1,2}$/.test(key ?? '')) return NextResponse.json({ error: 'Invalid key' }, { status: 400 })
  try {
    const d = spaceTrainStageLines(key)
    return d ? NextResponse.json(d) : NextResponse.json({ error: 'Not found' }, { status: 404 })
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
