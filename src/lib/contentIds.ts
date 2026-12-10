// อ่าน id ของตู้กาชาจาก content/*.json ตอน build — ใช้ทำ generateStaticParams ของหน้า /gacha-*/[id]
// (static export ต้องรู้ล่วงหน้าว่ามีหน้าไหนบ้าง — แอดมินเพิ่มตู้ใหม่ → commit → build ใหม่ → ได้หน้าใหม่)
import fs from 'fs'
import path from 'path'

type PoolRow = { id: string; name?: string; imageUrl?: string; isTest?: boolean }

function readPools(kind: 'ranger' | 'gear'): PoolRow[] {
  const file = kind === 'ranger' ? 'gacha-pools.json' : 'gacha-gear-pools.json'
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content', file), 'utf8')) as PoolRow[]
  } catch { return [] /* ไม่มีไฟล์ */ }
}

export function poolIds(kind: 'ranger' | 'gear'): { id: string }[] {
  const rows = readPools(kind)
  if (rows.length) return rows.map(r => ({ id: r.id }))
  // static export ห้ามคืนอาเรย์ว่าง — ใส่ id หลอกไว้ 1 หน้า (จะขึ้นว่าไม่พบตู้)
  return [{ id: 'none' }]
}

/** ชื่อ / รูปของตู้ — ใช้ทำ metadata ของหน้า /gacha-*\/[id] */
export function poolInfo(kind: 'ranger' | 'gear', id: string): PoolRow | undefined {
  return readPools(kind).find(r => r.id === id)
}
