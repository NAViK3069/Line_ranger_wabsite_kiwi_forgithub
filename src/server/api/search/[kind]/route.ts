// ====================================================
// GET /api/search/[kind] — ดัชนีค้นหาหลายภาษา (รันเฉพาะตอน build · scripts/emit-data.ts)
//   rangers = ชื่อยูนิต (UNIT) · gears = ชื่อเกียร์ (EQUIP) · items = ชื่อไอเทม (ITEM)
//   { "<รหัส>": "<ชื่อทุกภาษาของเกม (en th ko zh-Hant ja) ที่ normalize แล้ว ไม่ซ้ำ คั่นด้วย \u0001>" }
//   ช่องค้นหาโหลดตอนเริ่มพิมพ์ครั้งแรก (src/lib/searchIndex.ts) → พิมพ์ชื่อภาษาไหนก็เจอ ไม่ว่าเว็บอยู่ภาษาอะไร
// ====================================================

import { NextResponse } from 'next/server'
import { gameText } from '@/lib/gameData'
import { GAME_LANGS } from '@/i18n/langs'
import { normalizeSearch, SEARCH_SEP } from '@/lib/searchNorm'

const KINDS: Record<string, string> = { rangers: 'UNIT', gears: 'EQUIP', items: 'ITEM' }
/** UNIT มีชื่อสกิลปนมา (sk…/hsk…) — เก็บเฉพาะรหัสยูนิต u…/g… */
const KEEP: Record<string, RegExp> = { rangers: /^[ug]\d/ }

export function buildSearchIndex(kind: string): Record<string, string> | null {
  const msg = KINDS[kind]
  if (!msg) return null
  const byCode = new Map<string, Set<string>>()
  for (const l of GAME_LANGS) {
    for (const [k, v] of Object.entries(gameText(l, msg))) {
      if (!k.endsWith('_nm') || typeof v !== 'string') continue
      const n = normalizeSearch(v)
      if (!n) continue
      const code = k.slice(0, -3)
      if (KEEP[kind] && !KEEP[kind].test(code)) continue
      let s = byCode.get(code)
      if (!s) byCode.set(code, s = new Set())
      s.add(n)
    }
  }
  const out: Record<string, string> = {}
  for (const [code, set] of [...byCode].sort(([a], [b]) => a.localeCompare(b))) out[code] = [...set].join(SEARCH_SEP)
  return out
}

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  const idx = buildSearchIndex(kind)
  if (!idx) return NextResponse.json({ error: 'Unknown kind' }, { status: 400 })
  if (!Object.keys(idx).length) return NextResponse.json({}, { status: 503 })
  return NextResponse.json(idx)
}
