// GET /api/guild-raid/[stage] — ลูกน้องของผู้พิทักษ์แบ่งตามช่วง (guild_raid_stage_ai → guild_raid_stage_productline) · รันเฉพาะตอน build
import { NextResponse } from 'next/server'
import { guildRaidStageDetail } from '@/lib/guildRaid'

export async function GET(_req: Request, { params }: { params: Promise<{ stage: string }> }) {
  const { stage } = await params
  if (!/^ra\d{4}$/.test(stage ?? '')) return NextResponse.json({ error: 'Invalid stage' }, { status: 400 })
  try {
    const detail = guildRaidStageDetail(stage)
    return detail ? NextResponse.json(detail) : NextResponse.json({ error: 'Not found' }, { status: 404 })
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
