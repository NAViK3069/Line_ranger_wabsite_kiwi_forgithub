// ====================================================
// i18n.ts — สลับภาษา ไทย / English
// ใช้แบบ L('ข้อความไทย', 'English text') ตรงจุดที่แสดงผล — อ่านง่าย ไม่ต้องตามหา key
// เปลี่ยนภาษาผ่าน setLang() ใน store.ts · เว็บเป็นภาษาอื่น (id/ko/zh/ja) = สตูดิโออยู่โหมด en แล้วแปลข้อความอังกฤษผ่าน trEn
// (import เฉพาะตัวแปลของเว็บ ซึ่งไม่ import อะไรกลับมา — ไม่วน)
// ====================================================
import { trEn } from '@/i18n/ui'

export type Lang = 'th' | 'en'

let current: Lang = (() => { try { return localStorage.getItem('anme.lang') === 'en' ? 'en' : 'th' } catch { return 'th' } })()

export const getLang = (): Lang => current
export const L = (th: string, en: string): string => (current === 'en' ? trEn(en) : th)

export function applyLang(lang: Lang) {
  current = lang
  try { localStorage.setItem('anme.lang', lang) } catch { /* */ }
}
