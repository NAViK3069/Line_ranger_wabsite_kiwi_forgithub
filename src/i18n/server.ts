// ====================================================
// ตัวแปลข้อความของเว็บ (ตอน build — ตัวสร้างข้อมูลใน src/lib/*)
//   uiText('กล่องหายาก', 'Rare box') → { en, th, id?, ko?, zh?, ja? } จากพจนานุกรม src/i18n/ui/<ภาษา>.json
//   tcat(...) ต่อข้อความหลายภาษา (ข้อความเกม TText + ข้อความเว็บ) ทีละภาษา
//   ใช้เฉพาะฝั่ง build/server (อ่านไฟล์) — ฝั่ง browser ใช้ src/i18n/ui.ts
// ====================================================

import fs from 'node:fs'
import path from 'node:path'
import { LANGS, pickText, type Lang, type TText } from './langs'
import { addEntries, lookup, newDict, type Dict } from './match'

const UI_LANGS = ['id', 'ko', 'zh', 'ja'] as const
type UiLang = typeof UI_LANGS[number]

let dicts: Map<UiLang, Dict> | null = null

function load(): Map<UiLang, Dict> {
  if (dicts) return dicts
  dicts = new Map()
  for (const l of UI_LANGS) {
    const d = newDict()
    try {
      const file = path.join(process.cwd(), 'src', 'i18n', 'ui', `${l}.json`)
      addEntries(d, JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, string>)
    } catch { /* ยังไม่มีคำแปล = อังกฤษ */ }
    dicts.set(l, d)
  }
  return dicts
}

/** คำแปลข้อความอังกฤษเป็นภาษา l (ไม่มี = อังกฤษ) */
export function uiEn(en: string, l: Lang): string {
  if (l === 'en' || l === 'th') return en
  const d = load().get(l)
  return d ? lookup(d, en) : en
}

/** ตัด ko/zh/ja/id ที่เหมือนอังกฤษทิ้ง (ไฟล์เล็กลง · ฝั่ง browser ไม่มี = อังกฤษอยู่แล้ว) */
function slim(t: Record<Lang, string>): TText {
  const out: TText = { en: t.en, th: t.th }
  for (const l of UI_LANGS) if (t[l] && t[l] !== t.en) out[l] = t[l]
  return out
}

/** ข้อความของเว็บ (คู่ไทย/อังกฤษ) → ทุกภาษา */
export function uiText(th: string, en: string): TText {
  const t = { en, th } as Record<Lang, string>
  for (const l of UI_LANGS) t[l] = uiEn(en, l)
  return slim(t)
}

type Part = TText | string | number | null | undefined | false

/** ต่อข้อความหลายภาษา — สตริง/ตัวเลขใช้เหมือนกันทุกภาษา · TText เลือกตามภาษา (ไม่มี = อังกฤษ) */
export function tcat(...parts: Part[]): TText {
  const t = {} as Record<Lang, string>
  for (const l of LANGS) {
    t[l] = parts.map(p => (p == null || p === false ? '' : typeof p === 'object' ? pickText(p, l) : String(p))).join('')
  }
  return slim(t)
}

/** แปลงข้อความทีละภาษา */
export function tmapAll(t: TText, f: (s: string, l: Lang) => string): TText {
  const o = {} as Record<Lang, string>
  for (const l of LANGS) o[l] = f(pickText(t, l), l)
  return slim(o)
}
