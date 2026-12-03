// GET /api/advent-stage/[stage] — ศัตรูของด่านจุติแบ่งตามช่วง (advent_stage_ai → advent_stage_productline) · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { adventStageDetail } from '@/lib/adventStage'

export async function GET(_req: Request, { params }: { params: Promise<{ stage: string }> }) {
  const { stage } = await params
  if (!/^as\d+$/.test(stage ?? '')) return NextResponse.json({ error: 'Invalid stage' }, { status: 400 })
  const detail = adventStageDetail(stage)
  if (!detail) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(detail)
}
