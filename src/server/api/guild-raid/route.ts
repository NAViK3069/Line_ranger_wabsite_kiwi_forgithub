// GET /api/guild-raid — พื้นที่ ผู้พิทักษ์ สกิล รางวัล กติกาของกิลด์เรด + อีเวนต์เรด · รันเฉพาะตอน build
// ข้อมูลเกมของเรา: guild_raid_* + event_guild_raid_reward + unit/skill + game_factor (src/lib/guildRaid.ts)
// ตาราง guild_raid_* ยังไม่อยู่ใน branch gamedata → 404 (emit ข้ามไป ไม่นับว่าล้ม)
import { NextResponse } from 'next/server'
import { guildRaidIndex } from '@/lib/guildRaid'

export async function GET() {
  try {
    return NextResponse.json(guildRaidIndex())
  } catch {
    return NextResponse.json({ error: 'no game data' }, { status: 404 })
  }
}
