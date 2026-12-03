// GET /api/event-stage/[key] · รันเฉพาะตอน build
//   ev<เลข>  ศัตรูของด่านแบ่งตามช่วง (event_stage_ai → event_stage_productline)
//   s<เลข>   รางวัลของอีเว้นท์ครั้งนั้น (event_stage_reward_table: คะแนน · อันดับส่วนบุคคล · อันดับกิลด์)
import { NextResponse } from 'next/server'
import { eventSeasonRewards, eventStageDetail } from '@/lib/eventStage'
import { prisma } from '@/lib/db'
import { itemCodeFromIconUrl } from '@/lib/staticApi'

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const out = /^ev\d+$/.test(key ?? '') ? eventStageDetail(key)
    : /^s\d+$/.test(key ?? '') ? eventSeasonRewards(Number(key.slice(1)))
      : undefined
  if (out === undefined) return NextResponse.json({ error: 'Invalid key' }, { status: 400 })
  if (!out) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if ('items' in out) {
    // เรนเจอร์ / เกียร์ที่มีหน้ารายละเอียดบนเว็บ (อยู่ใน ranger-book / gear-book) → กดดู popup ได้
    // ไม่มี (เช่นเรนเจอร์ใหม่ที่ยังไม่ sync) = กดไม่ได้ — กัน popup ขึ้น "Not found"
    const [rangers, gears] = await Promise.all([prisma.rangerBook.findMany(), prisma.gearBook.findMany()])
    const rIds = new Set(rangers.map(r => String(r.id)))
    const gIds = new Set(gears.map(g => itemCodeFromIconUrl(String(g.iconUrl)) ?? String(g.id)))
    for (const it of Object.values(out.items)) {
      if (it.type === 'UNIT' ? rIds.has(it.code) : it.type === 'UNIT_EQUIP' && gIds.has(it.code)) it.detail = true
    }
  }
  return NextResponse.json(out)
}
