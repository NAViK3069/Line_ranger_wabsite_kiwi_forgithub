// ====================================================
// ตัวหาคำแปลจากข้อความอังกฤษ (ใช้ทั้ง browser — src/i18n/ui.ts และตอน build — src/i18n/server.ts)
//   คีย์ตรงตัว: "Rare box" → "레어 상자"
//   คีย์มีตัวแปร: "Season {0}" จับกับ "Season 12" → "시즌 12" (ตัวแปรเรียงตามลำดับในข้อความอังกฤษ)
// ====================================================

interface Pattern { re: RegExp; out: string; idx: number[]; fixed: number }
export interface Dict { exact: Map<string, string>; patterns: Pattern[]; cache: Map<string, string> }

export const newDict = (): Dict => ({ exact: new Map(), patterns: [], cache: new Map() })

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function addEntries(d: Dict, entries: Record<string, string>) {
  for (const [k, v] of Object.entries(entries)) {
    if (/\{\d\}/.test(k)) {
      const idx: number[] = []
      const src = k.split(/(\{\d\})/).map(part => {
        const m = /^\{(\d)\}$/.exec(part)
        if (m) { idx.push(Number(m[1])); return '([\\s\\S]*?)' }
        return esc(part)
      }).join('')
      // ส่วนตายตัวสั้นเกิน ("{0}s") จับข้อความอื่นมั่ว — ไม่ใช้เป็นแบบ
      const fixedText = k.replace(/\{\d\}/g, '')
      if (fixedText.replace(/[^\p{L}]/gu, '').length >= 3 && !d.patterns.some(p => p.re.source === `^${src}$`)) {
        d.patterns.push({ re: new RegExp(`^${src}$`), out: v, idx, fixed: fixedText.length })
      }
    }
    d.exact.set(k, v)
  }
  // แบบที่มีข้อความตายตัวยาวกว่า (ตรงกว่า) ได้ลองก่อน — "Season {0} · Now" ก่อน "Season {0}"
  d.patterns.sort((a, b) => b.fixed - a.fixed)
  d.cache.clear()
}

/** คำแปลของข้อความอังกฤษ (ไม่มี = คืนตัวเดิม) */
export function lookup(d: Dict, en: string): string {
  const hit = d.exact.get(en)
  if (hit !== undefined) return hit
  const c = d.cache.get(en)
  if (c !== undefined) return c
  let out = en
  for (const p of d.patterns) {
    const m = p.re.exec(en)
    if (!m) continue
    const vals: string[] = []
    // ค่าที่แทนลงไปเป็นคำที่มีคำแปลตรงตัว → แปลด้วย ("{0} Artifacts" + Fire → "불 유물")
    p.idx.forEach((n, i) => { const v = m[i + 1]; vals[n] = d.exact.get(v) ?? v })
    out = p.out.replace(/\{(\d)\}/g, (_, n) => vals[Number(n)] ?? '')
    break
  }
  if (d.cache.size > 5000) d.cache.clear()
  d.cache.set(en, out)
  return out
}
