/**
 * i18n.ts — คำแปลข้อความของเว็บเอง (ปุ่ม/ป้าย/คำอธิบาย) สำหรับภาษาที่ไม่ใช่ไทย/อังกฤษ
 *
 * ข้อความในโค้ดเขียนเป็นคู่ไทย/อังกฤษ: T('ไทย', 'English') · { th: '…', en: '…' } · lang === 'th' ? 'ไทย' : 'English'
 * ภาษาอื่น (id ko zh ja) แปลจากข้อความอังกฤษ — ไฟล์คำแปลหลัก src/i18n/ui/<ภาษา>.json = { "English": "คำแปล" }
 * ข้อความที่มีตัวแปร (template) เก็บเป็นแบบ {0} {1} ตามลำดับ ${…} ในข้อความอังกฤษ เช่น "Season {0}" → "시즌 {0}"
 *
 * npx tsx scripts/i18n.ts            ← สร้างไฟล์คำแปลแยกหน้า public/i18n/<ภาษา>/<หน้า>.json + src/i18n/manifest.gen.ts
 * npx tsx scripts/i18n.ts --report   ← + บอกข้อความที่ยังไม่มีคำแปล (เขียน src/i18n/missing-<ภาษา>.json)
 *
 * แยกไฟล์ตามหน้า: ไล่ import จาก page/layout ของแต่ละหน้า → ข้อความที่หน้านั้นใช้
 *   common = ข้อความใน root layout (ทุกหน้าโหลด) · หน้าอื่นโหลด common + ไฟล์ของหน้าตัวเอง
 */

import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import ts from 'typescript'

const ROOT = process.cwd()
const SRC = path.join(ROOT, 'src')
const OUT = path.join(ROOT, 'public', 'i18n')
const UI_DIR = path.join(SRC, 'i18n', 'ui')
export const UI_LANGS = ['id', 'ko', 'zh', 'ja'] as const
const REPORT = process.argv.includes('--report')

// ไม่แปล: หน้าแอดมิน (ไทยล้วน) · หน้าทดลองที่ยังไม่ commit · ฝั่ง build (route handler)
const SKIP = [/[\\/]app[\\/]admin[\\/]/, /[\\/]app[\\/]billboard-dev[\\/]/, /[\\/]server[\\/]/, /AdminSettingsMenu/, /[\\/]i18n[\\/]/]
const CALLEES = new Set(['T', 'L', 'tr', 'trUi', 'uiText'])
const THAI = /[฀-๿]/

// ── ไฟล์ทั้งหมด ──
function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (/\.(tsx?|jsx?)$/.test(e.name) && !e.name.endsWith('.d.ts')) out.push(p)
  }
  return out
}
const FILES = walk(SRC).filter(f => !SKIP.some(r => r.test(f)))

// ── template → แบบ {0} ──
/** ข้อความของ node: string / template (${…} → {n}) · อย่างอื่น = null */
function textOf(n: ts.Node | undefined): string | null {
  if (!n) return null
  while (ts.isParenthesizedExpression(n)) n = n.expression
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text
  if (ts.isTemplateExpression(n)) {
    let s = n.head.text
    n.templateSpans.forEach((sp, i) => { s += `{${i}}` + sp.literal.text })
    return s
  }
  return null
}

interface Entry { th: string; files: Set<string> }
const catalog = new Map<string, Entry>()        // en → { th, files }
const fileKeys = new Map<string, Set<string>>() // file → en keys

function add(file: string, th: string | null, en: string | null) {
  if (en == null) return
  en = en.trim() ? en : en
  if (!en.trim() || !/[A-Za-z]/.test(en)) return          // ไม่มีตัวอักษร (เลข/สัญลักษณ์ล้วน) ไม่ต้องแปล
  if (th != null && th === en && !THAI.test(th)) return     // T('Boss', 'Boss') → ชื่อเฉพาะ ไม่แปล
  const e = catalog.get(en) ?? { th: th ?? '', files: new Set<string>() }
  if (!e.th && th) e.th = th
  e.files.add(file)
  catalog.set(en, e)
  let s = fileKeys.get(file)
  if (!s) fileKeys.set(file, s = new Set())
  s.add(en)
}

const isLangTh = (n: ts.Expression): 'th' | 'en' | null => {
  // lang === 'th' / lang !== 'en' (และแบบ x.lang)
  if (!ts.isBinaryExpression(n)) return null
  const op = n.operatorToken.kind
  const l = n.left.getText(), r = n.right
  if (!/(^|\.)lang$|^L$|^current$/.test(l) || !ts.isStringLiteral(r)) return null
  if (op === ts.SyntaxKind.EqualsEqualsEqualsToken) return r.text === 'th' ? 'th' : r.text === 'en' ? 'en' : null
  if (op === ts.SyntaxKind.ExclamationEqualsEqualsToken) return r.text === 'th' ? 'en' : r.text === 'en' ? 'th' : null
  return null
}

for (const file of FILES) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const rel = path.relative(ROOT, file).replace(/\\/g, '/')
  const visit = (n: ts.Node) => {
    // T('ไทย', 'English')
    if (ts.isCallExpression(n) && n.arguments.length === 2) {
      const c = n.expression
      const name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : ''
      if (CALLEES.has(name)) add(rel, textOf(n.arguments[0]), textOf(n.arguments[1]))
    }
    // tStat('Label') → ป้ายอังกฤษ
    if (ts.isCallExpression(n) && n.arguments.length === 1 && ts.isIdentifier(n.expression) && n.expression.text === 'tStat') {
      const en = textOf(n.arguments[0])
      if (en) add(rel, null, en)
    }
    // { th: '…', en: '…' } · คู่ที่มีคำนำหน้าเดียวกัน เช่น { sth: '…', sen: '…' }
    if (ts.isObjectLiteralExpression(n)) {
      const th = new Map<string, string>(), en = new Map<string, string>()
      for (const p of n.properties) {
        if (!ts.isPropertyAssignment(p)) continue
        const k = p.name.getText().replace(/['"]/g, '')
        const m = /^(.*)(th|en)$/.exec(k)
        if (!m) continue
        const v = textOf(p.initializer)
        if (v != null) (m[2] === 'th' ? th : en).set(m[1], v)
      }
      for (const [pre, e] of en) { const t = th.get(pre); if (t != null) add(rel, t, e) }
    }
    // ['ไทย', 'English'] (ตารางคู่ข้อความ เช่น TYPE_LABEL / GROUP_TAG)
    if (ts.isArrayLiteralExpression(n) && n.elements.length === 2) {
      const a = textOf(n.elements[0]), b = textOf(n.elements[1])
      if (a != null && b != null && THAI.test(a) && !THAI.test(b)) add(rel, a, b)
    }
    // lang === 'th' ? 'ไทย' : 'English'
    if (ts.isConditionalExpression(n)) {
      const w = isLangTh(n.condition)
      if (w) {
        const a = textOf(n.whenTrue), b = textOf(n.whenFalse)
        if (a != null && b != null) w === 'th' ? add(rel, a, b) : add(rel, b, a)
      }
    }
    // ตาราง { 'English': 'ไทย' } ของ LanguageContext (STAT_LABELS_TH)
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && /_TH$/.test(n.name.text) && n.initializer && ts.isObjectLiteralExpression(n.initializer)) {
      for (const p of n.initializer.properties) {
        if (!ts.isPropertyAssignment(p)) continue
        const en = ts.isStringLiteral(p.name) ? p.name.text : ts.isIdentifier(p.name) ? p.name.text : null
        add(rel, textOf(p.initializer), en)
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(src)
}

// ── import graph ──
const RESOLVE_EXT = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx']
function resolve(from: string, spec: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec)
  else return null
  for (const e of RESOLVE_EXT) {
    const p = base + e
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p
  }
  return null
}
const importCache = new Map<string, string[]>()
function importsOf(file: string): string[] {
  let r = importCache.get(file)
  if (r) return r
  const text = fs.readFileSync(file, 'utf8')
  r = []
  for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
    const p = resolve(file, m[1])
    if (p) r.push(p)
  }
  importCache.set(file, r)
  return r
}
function closure(entries: string[]): Set<string> {
  const seen = new Set<string>()
  const stack = [...entries]
  while (stack.length) {
    const f = stack.pop()!
    if (seen.has(f)) continue
    seen.add(f)
    stack.push(...importsOf(f))
  }
  return seen
}
const keysOf = (files: Set<string>): Set<string> => {
  const out = new Set<string>()
  for (const f of files) for (const k of fileKeys.get(path.relative(ROOT, f).replace(/\\/g, '/')) ?? []) out.add(k)
  return out
}

// ── หน้า (route) → ไฟล์ที่ใช้ ──
const APP = path.join(SRC, 'app')
const rootLayout = path.join(APP, 'layout.tsx')
const common = keysOf(closure([rootLayout]))
const routes = new Map<string, string[]>()   // route key → page/layout files
for (const f of walk(APP)) {
  if (!/[\\/](page|layout)\.tsx$/.test(f) || f === rootLayout || SKIP.some(r => r.test(f))) continue
  const segs = path.relative(APP, path.dirname(f)).split(path.sep).filter(s => s && !/^\(.*\)$/.test(s))
  const key = segs[0] ?? 'home'
  routes.set(key, [...(routes.get(key) ?? []), f])
}
const chunks = new Map<string, string[]>([['common', [...common].sort()]])
for (const [key, entries] of routes) {
  const ks = [...keysOf(closure(entries))].filter(k => !common.has(k)).sort()
  if (ks.length) chunks.set(key, ks)
}

// ── เขียนไฟล์ ──
const sortObj = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
const catalogOut = sortObj(Object.fromEntries([...catalog].map(([en, e]) => [en, e.th])))
fs.mkdirSync(path.join(SRC, 'i18n'), { recursive: true })
fs.writeFileSync(path.join(SRC, 'i18n', 'catalog.json'), JSON.stringify(catalogOut, null, 1) + '\n')

const manifest: Record<string, Record<string, string>> = {}
fs.rmSync(OUT, { recursive: true, force: true })
let totalMissing = 0
for (const lang of UI_LANGS) {
  const fileUi = path.join(UI_DIR, `${lang}.json`)
  const dict: Record<string, string> = fs.existsSync(fileUi) ? JSON.parse(fs.readFileSync(fileUi, 'utf8')) : {}
  manifest[lang] = {}
  const missing: Record<string, string> = {}
  for (const [chunk, keys] of chunks) {
    const out: Record<string, string> = {}
    for (const k of keys) {
      const v = dict[k]
      if (v != null && v !== '' && v !== k) out[k] = v
    }
    if (!Object.keys(out).length) continue
    const body = JSON.stringify(out)
    const dir = path.join(OUT, lang)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, `${chunk}.json`), body)
    manifest[lang][chunk] = crypto.createHash('sha1').update(body).digest('hex').slice(0, 8)
  }
  // ขาด = ทุกข้อความในโค้ด (รวมข้อความที่ตัวสร้างข้อมูลใช้ตอน build — uiText — ซึ่งไม่อยู่ในไฟล์ของหน้าไหน)
  for (const [k, e] of catalog) if (dict[k] == null || dict[k] === '') missing[k] = e.th
  const n = Object.keys(missing).length
  totalMissing += n
  const mf = path.join(SRC, 'i18n', `missing-${lang}.json`)
  if (REPORT && n) fs.writeFileSync(mf, JSON.stringify(sortObj(missing), null, 1) + '\n')
  else fs.rmSync(mf, { force: true })
  console.log(`${lang}: ${Object.keys(dict).length} คำแปล · ขาด ${n}`)
}

const gen = `// สร้างโดย scripts/i18n.ts — ห้ามแก้เอง
// ไฟล์คำแปลข้อความของเว็บ: /i18n/<ภาษา>/<หน้า>.json?v=<hash> (ไม่มีชื่อหน้า = ไม่มีข้อความให้แปล)
export const UI_CHUNKS: Record<string, Record<string, string>> = ${JSON.stringify(manifest)}
`
fs.writeFileSync(path.join(SRC, 'i18n', 'manifest.gen.ts'), gen)
const sizes = [...chunks].map(([k, v]) => `${k}:${v.length}`).join(' ')
console.log(`ข้อความ ${catalog.size} · หน้า ${chunks.size} (${sizes})`)
if (REPORT && totalMissing) console.log('ดูข้อความที่ขาดที่ src/i18n/missing-<ภาษา>.json')
