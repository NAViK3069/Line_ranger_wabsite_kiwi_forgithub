// ====================================================
// ตัวแปลข้อความของเว็บ (ฝั่ง browser)
//   tr('ไทย', 'English') → ไทย / อังกฤษ ตรงๆ · ภาษาอื่น = หาคำแปลจากข้อความอังกฤษ
//   คำแปลโหลดทีละหน้า: /i18n/<ภาษา>/common.json + /i18n/<ภาษา>/<หน้า>.json (scripts/i18n.ts สร้าง)
//   ข้อความที่มีตัวแปร: คีย์ "Season {0}" จับกับ "Season 12" ได้ → "시즌 12" (src/i18n/match.ts)
//   ไม่มีคำแปล = อังกฤษ
// ====================================================

import type { Lang } from './langs'
import { addEntries, lookup, newDict, type Dict } from './match'
import { UI_CHUNKS } from './manifest.gen'

const dicts = new Map<Lang, Dict & { chunks: Set<string> }>()
const inflight = new Map<string, Promise<boolean>>()
let current: Lang = 'en'

/** ภาษาปัจจุบันของตัวแปล (LanguageContext ตั้ง) */
export function setUiLang(l: Lang) { current = l }
export function uiLang(): Lang { return current }

function dictOf(lang: Lang) {
  let d = dicts.get(lang)
  if (!d) dicts.set(lang, d = { ...newDict(), chunks: new Set() })
  return d
}

/** หน้าที่ใช้ข้อความ — ส่วนแรกของ path (/main-stage/… → main-stage · / → home) */
export function routeChunk(pathname: string | null | undefined): string {
  const seg = (pathname ?? '/').split('/').filter(Boolean)[0]
  return seg ? decodeURIComponent(seg) : 'home'
}

/** โหลดคำแปลของหน้า (common + หน้า) — คืน true เมื่อมีคำแปลใหม่เข้ามา */
export function loadUi(lang: Lang, chunks: string[]): Promise<boolean> {
  if (lang === 'en' || lang === 'th') return Promise.resolve(false)
  const files = UI_CHUNKS[lang] ?? {}
  const d = dictOf(lang)
  const jobs = chunks.filter(c => files[c] && !d.chunks.has(c)).map(c => {
    const key = `${lang}/${c}`
    let p = inflight.get(key)
    if (!p) {
      p = fetch(`/i18n/${lang}/${c}.json?v=${files[c]}`)
        .then(r => (r.ok ? r.json() as Promise<Record<string, string>> : null))
        .then(j => {
          if (!j) return false
          addEntries(d, j)
          d.chunks.add(c)
          return true
        })
        .catch(() => false)
        .finally(() => inflight.delete(key))
      inflight.set(key, p)
    }
    return p
  })
  return jobs.length ? Promise.all(jobs).then(r => r.some(Boolean)) : Promise.resolve(false)
}

/** แปลข้อความอังกฤษเป็นภาษา lang (ไม่มี = คืนตัวเดิม) */
export function trEn(en: string, lang: Lang = current): string {
  if (lang === 'en' || lang === 'th' || !en) return en
  const d = dicts.get(lang)
  return d ? lookup(d, en) : en
}

/** ข้อความคู่ไทย/อังกฤษ → ภาษาปัจจุบัน */
export function tr(th: string, en: string): string {
  if (current === 'th') return th
  if (current === 'en') return en
  return trEn(en)
}

/** คู่ข้อความแบบออบเจกต์ — ข้อมูลเกมที่มีภาษานั้นอยู่แล้ว ({ en, th, ko?, zh?, ja?, id? }) ใช้ค่านั้นตรง ๆ
 *  ไม่มี (เช่นป้ายของเว็บ { th, en }) = แปลจากอังกฤษผ่านพจนานุกรมเหมือน tr() */
export function trT(o: { th: string; en: string } & Partial<Record<Lang, string>>): string {
  if (current !== 'th' && current !== 'en') { const v = o[current]; if (v) return v }
  return tr(o.th, o.en)
}
