// ====================================================
// ภาษาของเว็บ (ใช้ได้ทั้งฝั่ง build และ browser)
//   en / th = ข้อความในโค้ดเขียนเป็นคู่ไทย-อังกฤษอยู่แล้ว
//   id / ko / zh / ja = ข้อความของเว็บแปลจากอังกฤษ (src/i18n/ui/<ภาษา>.json)
//   ข้อความของเกม (ชื่อเรนเจอร์/เกียร์/สกิล/ไอเทม/ด่าน) มาจากไฟล์ภาษาของเกม: en th zh-Hant ja ko
//   เกมไม่มีภาษาอินโดนีเซีย → id ใช้ข้อความเกมภาษาอังกฤษ
// ====================================================

export const LANGS = ['en', 'th', 'id', 'ko', 'zh', 'ja'] as const
export type Lang = typeof LANGS[number]

/** ชื่อภาษาในภาษานั้นเอง (ปุ่มเลือกภาษา) */
export const LANG_LABELS: Record<Lang, string> = {
  en: 'English',
  th: 'ไทย',
  id: 'Bahasa Indonesia',
  ko: '한국어',
  zh: '繁體中文',
  ja: '日本語',
}

/** ป้ายสั้นบนปุ่ม */
export const LANG_SHORT: Record<Lang, string> = { en: 'EN', th: 'TH', id: 'ID', ko: 'KO', zh: '繁中', ja: 'JA' }

/** ค่า <html lang> / Intl locale */
export const HTML_LANG: Record<Lang, string> = { en: 'en', th: 'th', id: 'id', ko: 'ko', zh: 'zh-TW', ja: 'ja' }
export const LOCALE: Record<Lang, string> = { en: 'en-US', th: 'th-TH', id: 'id-ID', ko: 'ko-KR', zh: 'zh-TW', ja: 'ja-JP' }

/** ภาษาที่เกมมีข้อความ (คีย์ใน TText) · zh = zh-Hant ของเกม */
export const GAME_LANGS = ['en', 'th', 'ko', 'zh', 'ja'] as const
export type GameLang = typeof GAME_LANGS[number]
export const GAME_LANG_CODE: Record<GameLang, string> = { en: 'en', th: 'th', ko: 'ko', zh: 'zh-Hant', ja: 'ja' }

/** ภาษาที่ข้อความเกมมีจริง (id → en) */
export const gameLangOf = (l: Lang): GameLang => (l === 'id' ? 'en' : l)

/**
 * ข้อความเกมหลายภาษา — en/th มีเสมอ · ko/zh/ja ใส่เฉพาะที่ต่างจาก en (ไม่มี = ใช้ en)
 * id ใส่ได้เฉพาะข้อความที่เว็บเขียนเอง (uiText ตอน build) — ข้อความเกมไม่มีอินโดฯ
 * (ข้อมูลรุ่นเก่าใน /data มีแค่ en/th — ฝั่ง browser ใช้ en แทนได้เลย)
 */
export interface TText { en: string; th: string; ko?: string; zh?: string; ja?: string; id?: string }

/** เลือกข้อความเกมตามภาษา · ไม่มีภาษานั้น = อังกฤษ */
export function pickText(t: Partial<TText> | null | undefined, lang: Lang): string {
  if (!t) return ''
  if (lang === 'id') return t.id || t.en || t.th || ''
  return (lang !== 'en' ? t[lang] : undefined) || t.en || t.th || ''
}

/** ภาษาเริ่มต้นจาก navigator.languages (ครั้งแรกที่เข้าเว็บ) */
export function detectLang(list: readonly string[] | undefined): Lang {
  for (const raw of list ?? []) {
    const l = raw.toLowerCase()
    if (l.startsWith('th')) return 'th'
    if (l.startsWith('id') || l.startsWith('in') || l.startsWith('ms')) return 'id'
    if (l.startsWith('ko')) return 'ko'
    if (l.startsWith('ja')) return 'ja'
    if (l.startsWith('zh')) return 'zh'   // zh-CN ก็ให้ใช้จีนตัวเต็ม (เกมมีแค่ zh-Hant) อ่านได้มากกว่าอังกฤษ
    if (l.startsWith('en')) return 'en'
  }
  return 'en'
}

export const isLang = (s: unknown): s is Lang => typeof s === 'string' && (LANGS as readonly string[]).includes(s)

/**
 * รหัสภาษาในชื่อไฟล์รูปของเกม (ml_*_<รหัส>.png) — จีนตัวเต็มใช้ tw · id ไม่มี → en
 * รูปที่ภาษานั้นไม่มี: GameIcon ถอยไปใช้ _en เอง (src/app/infinity-tower/atlas.tsx)
 */
export const IMG_LANG: Record<Lang, 'en' | 'th' | 'ja' | 'tw' | 'ko'> = { en: 'en', th: 'th', id: 'en', ko: 'ko', zh: 'tw', ja: 'ja' }

/** คีย์ localStorage ของภาษาที่เลือก */
export const LANG_STORAGE_KEY = 'lr:lang'
