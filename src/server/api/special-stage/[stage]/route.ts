// GET /api/special-stage/[stage] — ศัตรูของด่านพิเศษแบ่งตามช่วง (special_stage_ai → special_stage_productline) · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { specialStageDetail } from '@/lib/specialStage'

export async function GET(_req: Request, { params }: { params: Promise<{ stage: string }> }) {
  const { stage } = await params
  if (!/^sp\d+$/.test(stage ?? '')) return NextResponse.json({ error: 'Invalid stage' }, { status: 400 })
  const detail = specialStageDetail(stage)
  if (!detail) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(detail)
}
