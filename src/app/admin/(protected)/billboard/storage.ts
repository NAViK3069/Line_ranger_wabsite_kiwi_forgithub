// ====================================================
// เก็บป้ายที่กำลังทำไว้ในเครื่อง (IndexedDB — รูปเป็น data URL ใหญ่เกิน localStorage)
//   + ย่อรูปที่อัปโหลดให้ไม่ใหญ่เกินจำเป็น (ป้ายกว้าง 1920 · การ์ดกว้าง ~200)
// ====================================================

import { defaultFor, newProduct, type Billboard, type BillboardMode } from './types'

const DB = 'billboard', STORE = 'state'
/** ป้าย iOS ใช้คีย์เดิม ('current') — ของที่ทำไว้ก่อนแยกโหมดยังอยู่ครบ */
const keyOf = (mode: BillboardMode) => (mode === 'ios' ? 'current' : mode)

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

export async function loadBillboard(mode: BillboardMode): Promise<Billboard | null> {
  try {
    const db = await open()
    return await new Promise(res => {
      const g = db.transaction(STORE).objectStore(STORE).get(keyOf(mode))
      g.onsuccess = () => res(g.result ? normalize(g.result, mode) : null)
      g.onerror = () => res(null)
    })
  } catch { return null }
}

export async function saveBillboard(b: Billboard) {
  try {
    const db = await open()
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(b, keyOf(b.mode ?? 'ios'))
  } catch { /* เต็ม/ปิดไว้ — ยังเซฟไฟล์ JSON ได้ */ }
}

/** เติมช่องที่ขาด (ไฟล์เก่า/ไฟล์ที่แก้มือ) ด้วยค่าเริ่มต้น */
export function normalize(raw: unknown, fallbackMode: BillboardMode = 'ios'): Billboard {
  const b = (raw ?? {}) as Partial<Billboard>
  const mode: BillboardMode = b.mode ?? fallbackMode
  const d = defaultFor(mode)
  return {
    ...d, ...b, version: 1, mode,
    // ป้ายที่เซฟไว้ก่อนมีโลโก้เริ่มต้น (ไม่มี assetsV) → เติมโลโก้/สตรีมเมอร์ให้
    header: { ...d.header, ...b.header, ...(!b.assetsV ? { logo: b.header?.logo ?? d.header.logo, streamer: b.header?.streamer ?? d.header.streamer } : {}) },
    assetsV: 2,
    event: { ...d.event, ...b.event },
    mascot: { ...d.mascot, ...b.mascot },
    // ป้าย Ruby ที่เซฟไว้ตอนชื่อกลุ่มซ้ายยังมีคำว่า "ธรรมดา" → ใช้ชื่อใหม่
    ...(d.ruby ? { ruby: { ...d.ruby, ...b.ruby, sections: (b.ruby?.sections ?? d.ruby.sections).map(t => (t === 'แพ็ครูบี้ RUBY ธรรมดา' ? 'แพ็ครูบี้ RUBY' : t)) as [string, string] } } : {}),
    products: Array.isArray(b.products) ? b.products.map(p => ({ ...newProduct(), ...p, id: p.id || Math.random().toString(36).slice(2, 10) })) : d.products,
  }
}

/** อ่านไฟล์รูป → data URL · ย่อให้ด้านยาวไม่เกิน maxSide (คงความโปร่งใสของ PNG) */
export function fileToDataUrl(file: File, maxSide: number): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file)
    const im = new Image()
    im.onload = () => {
      const s = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight))
      const cv = document.createElement('canvas')
      cv.width = Math.max(1, Math.round(im.naturalWidth * s))
      cv.height = Math.max(1, Math.round(im.naturalHeight * s))
      const ctx = cv.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(im, 0, 0, cv.width, cv.height)
      URL.revokeObjectURL(url)
      // รูปพื้นหลัง (ไม่โปร่งใส) เก็บเป็น JPEG ให้ไฟล์เล็ก · อื่นๆ PNG
      res(file.type === 'image/jpeg' ? cv.toDataURL('image/jpeg', 0.92) : cv.toDataURL('image/png'))
    }
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('อ่านรูปไม่ได้')) }
    im.src = url
  })
}

/** "ขนนก_ฟีนิก.png" → "ขนนก ฟีนิก" */
export const nameFromFile = (f: File) => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'สินค้า'
