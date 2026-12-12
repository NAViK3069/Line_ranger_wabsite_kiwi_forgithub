// ====================================================
// ดัชนีค้นหาหลายภาษา (ฝั่ง browser) — /data/search/<kind>.json (src/server/api/search/[kind]/route.ts)
//   โหลดครั้งเดียวต่อ session ตอนเริ่มพิมพ์ค้นหาครั้งแรก · ไฟล์ยังไม่มี (ก่อน Daily Data) = null → ค้นจากชื่อที่หน้ามีอยู่แล้ว
// ====================================================

import { useEffect, useState } from 'react'
import { apiFetch } from './staticApi'
import { normalizeSearch } from './searchNorm'

export type SearchKind = 'rangers' | 'gears' | 'items'
export type SearchIndex = Record<string, string>

const cache = new Map<SearchKind, SearchIndex>()
const inflight = new Map<SearchKind, Promise<SearchIndex | null>>()

export function loadSearchIndex(kind: SearchKind): Promise<SearchIndex | null> {
  const hit = cache.get(kind)
  if (hit) return Promise.resolve(hit)
  let p = inflight.get(kind)
  if (!p) {
    p = apiFetch(`/api/search/${kind}`)
      .then(r => (r.ok ? r.json() as Promise<SearchIndex> : null))
      .then(j => {
        inflight.delete(kind)
        if (!j || !Object.keys(j).length) return null
        cache.set(kind, j)
        return j
      })
      .catch(() => { inflight.delete(kind); return null })
    inflight.set(kind, p)
  }
  return p
}

/** ดัชนี — เริ่มโหลดเมื่อ active (ช่องค้นหามีข้อความ) */
export function useSearchIndex(kind: SearchKind, active: boolean): SearchIndex | null {
  const [idx, setIdx] = useState<SearchIndex | null>(() => cache.get(kind) ?? null)
  useEffect(() => {
    if (!active || idx) return
    let alive = true
    loadSearchIndex(kind).then(j => { if (alive && j) setIdx(j) })
    return () => { alive = false }
  }, [kind, active, idx])
  return idx
}

/**
 * ตัวกรองข้อความ: ทุกคำในคำค้นต้องเจอในชื่อใดชื่อหนึ่ง (ทุกภาษาในดัชนี + ข้อความที่ส่งมาเพิ่ม เช่น ชื่อบนหน้า/รหัส)
 * คืน null ถ้าคำค้นว่าง
 */
export function makeTextMatcher(query: string, idx: SearchIndex | null) {
  const tokens = query.split(/\s+/).map(normalizeSearch).filter(Boolean)
  if (!tokens.length) return null
  return (code: string, ...extra: (string | null | undefined)[]): boolean => {
    const hay = [idx?.[code] ?? '', ...extra.map(e => (e ? normalizeSearch(e) : ''))].join('\u0001')
    return tokens.every(t => hay.includes(t))
  }
}
