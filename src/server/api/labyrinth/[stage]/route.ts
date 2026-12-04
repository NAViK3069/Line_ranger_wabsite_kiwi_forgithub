// GET /api/labyrinth/[stage] — ศัตรูของด่านเขาวงกตแบ่งตามช่วง (labyrinth_ai → labyrinth_prdn_line) · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { labyrinthStageDetail } from '@/lib/labyrinth'

export async function GET(_req: Request, { params }: { params: Promise<{ stage: string }> }) {
  const { stage } = await params
  if (!/^la[\w-]+$/.test(stage ?? '')) return NextResponse.json({ error: 'Invalid stage' }, { status: 400 })
  try {
    const d = labyrinthStageDetail(stage)
    return d ? NextResponse.json(d) : NextResponse.json({ error: 'Not found' }, { status: 404 })
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
