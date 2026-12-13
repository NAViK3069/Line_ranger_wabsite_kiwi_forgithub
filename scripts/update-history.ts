/**
 * update-history.ts — .gamedata/history → public/data/update-history (เรียกจาก emit-data.ts หรือรันเดี่ยว)
 *
 *   npx tsx scripts/update-history.ts
 *
 * - คัดลอกไฟล์ประวัติที่สคริปต์ส่วนตัวสร้าง (manifest / indexes / patches / metadata)
 * - ใส่การแก้ด้วยมือจาก content/update-history/overrides.json (แยกจากข้อมูลที่สร้างอัตโนมัติ)
 *   แล้วนับจำนวนต่อหมวด/ชนิด + ชนิดรวมต่อเรนเจอร์ใหม่ ให้ตัวเลขบนหน้าเว็บตรงกับที่แก้
 * - ไม่มีโฟลเดอร์ history = ข้ามเงียบๆ (หน้าเว็บแสดง "ยังไม่มีข้อมูล")
 */
import fs from 'fs'
import path from 'path'
import type { UhKind, UhManifest, UhRangerIndex, UhRangerKind, UhRecord, UhUpdate } from '../src/lib/updateHistoryTypes'

const ROOT = process.cwd()

interface Override { kind?: UhKind; conf?: UhRecord['conf']; note?: string; by?: string }

function combine(kinds: string[]): UhRangerKind {
  const s = new Set(kinds.filter(k => k !== 'technical'))
  if (s.has('buff') && s.has('nerf')) return 'mixed'
  for (const k of ['new', 'removed', 'buff', 'nerf', 'adjust', 'resource'] as const) if (s.has(k)) return k
  return 'technical'
}

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T
function writeJson(f: string, v: unknown) {
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify(v))
}

/** ชื่อไอเทม/เกียร์ในเกม (msgType ITEM / EQUIP ของ .gamedata/lang) — code_nm → { ภาษา: ข้อความ } */
const LANG_KEY: Record<string, string> = { th: 'th', en: 'en', ko: 'ko', 'zh-Hant': 'zh', ja: 'ja' }
function itemNames(gamedata: string): Map<string, Record<string, string>> {
  const m = new Map<string, Record<string, string>>()
  for (const f of ['lang_etc.json', 'lang_equip.json']) {
    const p = path.join(gamedata, 'lang', f)
    if (!fs.existsSync(p)) continue
    const d = readJson<Record<string, Record<string, Record<string, string>>>>(p)
    for (const mt of ['ITEM', 'EQUIP']) for (const [lg, codes] of Object.entries(d[mt] ?? {})) {
      const k = LANG_KEY[lg]
      if (!k) continue
      for (const [code, msg] of Object.entries(codes)) if (msg) (m.get(code) ?? (m.set(code, {}), m.get(code)!))[k] = msg
    }
  }
  return m
}

/** ชื่อ + คำอธิบายในเกมของความสามารถ/สกิลที่อยู่ในประวัติ → text/<ภาษา>.json { code: { n, d } }
 *  (เว็บมีข้อความเกมไทย/เกาหลี/จีน/ญี่ปุ่นอยู่แล้ว แต่อังกฤษไม่มี + ใช้ร่วมกันทุกภาษาให้ครบชุดเดียว) */
function gameTexts(gamedata: string, codes: Set<string>): Record<string, Record<string, { n?: string; d?: string }>> {
  const out: Record<string, Record<string, { n?: string; d?: string }>> = {}
  const p = path.join(gamedata, 'lang', 'lang_unit.json')
  if (!fs.existsSync(p)) return out
  const d = readJson<Record<string, Record<string, Record<string, string>>>>(p)
  for (const mt of ['ABILITY', 'SKILL']) for (const [lg, msgs] of Object.entries(d[mt] ?? {})) {
    const k = LANG_KEY[lg]
    if (!k) continue
    const o = (out[k] ??= {})
    for (const c of codes) {
      const n = msgs[`${c}_nm`], ds = msgs[`${c}_desc`]
      if (!n && !ds) continue
      const e = (o[c] ??= {})
      if (n && !e.n) e.n = n.replace(/\\n/g, ' ').trim()
      if (ds && !e.d) e.d = ds
    }
  }
  return out
}

/** ออปชันเกียร์ (unit_eqip_attr / unit_eqip_skl_plus_attr): attrNo → ชนิดค่า (reinforceType) + ชื่อในเกม GEAR_ATTR_<ชนิด>_nm */
function gearAttrs(gamedata: string): Map<string, { type: string; names: Record<string, string> }> {
  const m = new Map<string, { type: string; names: Record<string, string> }>()
  const lp = path.join(gamedata, 'lang', 'lang_equip.json')
  const eq = fs.existsSync(lp) ? (readJson<Record<string, Record<string, Record<string, string>>>>(lp).EQUIP ?? {}) : {}
  for (const t of ['unit_eqip_attr', 'unit_eqip_skl_plus_attr']) {
    const f = path.join(gamedata, 'db', `${t}.json`)
    if (!fs.existsSync(f)) continue
    const raw = readJson<unknown>(f)
    const rows = (Array.isArray(raw) ? raw : ((raw as { rows?: unknown[] }).rows ?? [])) as Record<string, unknown>[]
    for (const r of rows) {
      const type = String(r.reinforceType ?? r.skillFactorApplyType ?? '')
      if (!type || r.attrNo == null) continue
      const names: Record<string, string> = {}
      for (const [lg, msgs] of Object.entries(eq)) { const k = LANG_KEY[lg]; const n = msgs[`GEAR_ATTR_${type}_nm`]; if (k && n) names[k] = n }
      m.set(`${t}|${r.attrNo}`, { type, names })
    }
  }
  return m
}

const SKILL_REF = /[sS]kill(Code)?\d*$|[sS]killCode\d*$/

export function emitUpdateHistory(opts: { gamedata?: string; out?: string } = {}): { updates: number; records: number; overrides: number } | null {
  const src = path.join(opts.gamedata ?? (process.env.GAMEDATA_DIR || path.join(ROOT, '.gamedata')), 'history')
  const out = opts.out ?? path.join(ROOT, 'public', 'data', 'update-history')
  if (!fs.existsSync(path.join(src, 'manifest.json'))) { console.log('  · update-history: ไม่มี .gamedata/history — ข้าม'); return null }

  const names = itemNames(path.dirname(src))
  const attrs = gearAttrs(path.dirname(src))
  // ความสามารถ: เติมชนิดผล (aptitudeType ฯลฯ) จากตาราง ability ปัจจุบัน — เว็บใช้ตีความว่าค่าแต่ละช่องหมายถึงอะไร
  const abRows = new Map<string, Record<string, unknown>>()
  const abFile = path.join(path.dirname(src), 'db', 'ability.json')
  if (fs.existsSync(abFile)) {
    const raw = readJson<unknown>(abFile)
    for (const r of (Array.isArray(raw) ? raw : ((raw as { rows?: unknown[] }).rows ?? [])) as Record<string, unknown>[]) abRows.set(String(r.code), r)
  }
  const AB_FILL = ['aptitudeType', 'actionType', 'searchType', 'activeOnType', 'activeWhenType', 'factorType', 'factorApplyType', 'buffFactorType'] as const
  let named = 0
  const ovFile = path.join(ROOT, 'content', 'update-history', 'overrides.json')
  const overrides: Record<string, Override> = fs.existsSync(ovFile) ? (readJson<{ records?: Record<string, Override> }>(ovFile).records ?? {}) : {}
  let applied = 0

  const tmp = out + '.tmp'
  fs.rmSync(tmp, { recursive: true, force: true })
  const manifest = readJson<UhManifest>(path.join(src, 'manifest.json'))
  const rangerIdx: UhRangerIndex = readJson<UhRangerIndex>(path.join(src, 'indexes', 'rangers.json'))
  for (const g of Object.values(rangerIdx)) g.u = []
  const totals: Partial<Record<UhKind, number>> = {}
  let records = 0, updates = 0
  const textCodes = new Set<string>()
  const skillRefs = new Set<string>()

  const idxDir = path.join(src, 'indexes')
  for (const f of fs.readdirSync(idxDir).filter(n => /^updates-\d{4}\.json$/.test(n)).sort()) {
    const year = f.slice(8, 12)
    const list = readJson<UhUpdate[]>(path.join(idxDir, f))
    for (const u of list) {
      const pf = path.join(src, 'patches', year, `${u.id}.json`)
      const patch = readJson<{ id: string; records: UhRecord[] }>(pf)
      const c: UhUpdate['c'] = {}
      const per: Record<string, string[]> = {}
      // ค่าก่อนของทุกช่องที่เปลี่ยนในอัปเดตเดียวกัน (ต่อความสามารถ) — เว็บใช้สรุป "ผลในเกม ก่อน → หลัง" ให้ตรง
      const prevOf = new Map<string, Record<string, unknown>>()
      for (const r of patch.records) if (r.table === 'ability' && r.op === 'mod' && r.field) (prevOf.get(r.entity) ?? (prevOf.set(r.entity, {}), prevOf.get(r.entity)!))[r.field] = r.before
      for (const r of patch.records) {
        if (r.table === 'ability' && prevOf.has(r.entity)) r.prev = prevOf.get(r.entity)
        if (r.table === 'ability' || r.table === 'skill') {
          textCodes.add(r.entity.replace(/_X$/, '').replace(/_[a-z]$/, ''))
          textCodes.add(r.entity)
          const cx = (r.ctx ?? r.row ?? {}) as Record<string, unknown>
          for (const v of [cx.parent, cx.nameCode]) if (typeof v === 'string' && v) textCodes.add(v.replace(/_nm$/, ''))
        }
        // ช่องที่อ้างถึงสกิล (skillCode / iconSkillCode / activeSkillCode …) → ต้องมีชื่อ + ไอคอนของสกิลนั้น
        if (r.field && SKILL_REF.test(r.field)) for (const v of [r.before, r.after]) if (typeof v === 'string' && v) skillRefs.add(v)
        const o = overrides[r.id]
        if (o) {
          r.override = { note: o.note, by: o.by, was: { kind: r.kind, conf: r.conf } }
          if (o.kind) r.kind = o.kind
          if (o.conf) r.conf = o.conf
          applied++
        }
        if (r.table === 'ability') {
          const ar = abRows.get(r.entity)
          if (ar) {
            const cx = (r.ctx ?? {}) as Record<string, unknown>
            for (const k of AB_FILL) if (cx[k] === undefined && ar[k] != null) cx[k] = ar[k]
            r.ctx = cx
          }
        }
        const ga = attrs.get(`${r.table}|${r.entity}`)
        if (ga) {
          r.ctx = { ...(r.ctx ?? {}), reinforceType: ga.type }
          if (Object.keys(ga.names).length) { r.names = ga.names; named++ }
        }
        const nc = (r.row as Record<string, unknown> | undefined)?.itemNameCode ?? (r.ctx as Record<string, unknown> | undefined)?.itemNameCode
        const nm = typeof nc === 'string' ? names.get(nc) : undefined
        if (nm) { r.names = nm; named++ }
        const cc = (c[r.cat] ??= {})
        cc[r.kind] = (cc[r.kind] ?? 0) + 1
        totals[r.kind] = (totals[r.kind] ?? 0) + 1
        for (const g of r.rangers) (per[g] ??= []).push(r.kind)
      }
      u.c = c
      u.r = Object.fromEntries(Object.entries(per).map(([g, ks]) => [g, combine(ks)]))
      for (const [g, k] of Object.entries(u.r)) (rangerIdx[g] ??= { u: [], first: null }).u.push([u.id, k, per[g].length])
      records += patch.records.length
      updates++
      writeJson(path.join(tmp, 'patches', year, `${u.id}.json`), patch)
    }
    writeJson(path.join(tmp, 'indexes', f), list)
  }
  for (const g of Object.values(rangerIdx)) g.u.sort((a, b) => (a[0] < b[0] ? 1 : -1))
  writeJson(path.join(tmp, 'indexes', 'rangers.json'), rangerIdx)
  for (const extra of ['indexes/entities.json', 'metadata/coverage.json']) {
    const f = path.join(src, extra)
    if (fs.existsSync(f)) { fs.mkdirSync(path.dirname(path.join(tmp, extra)), { recursive: true }); fs.copyFileSync(f, path.join(tmp, extra)) }
  }
  for (const c of skillRefs) textCodes.add(c)
  let texts = 0
  // ไอคอนสกิลที่ถูกอ้างถึง (ตาราง skill ปัจจุบัน) → text/icons.json { code: ไฟล์ไอคอน }
  const icons: Record<string, string> = {}
  const skFile = path.join(path.dirname(src), 'db', 'skill.json')
  if (fs.existsSync(skFile) && skillRefs.size) {
    const raw = readJson<unknown>(skFile)
    for (const r of (Array.isArray(raw) ? raw : ((raw as { rows?: unknown[] }).rows ?? [])) as Record<string, unknown>[]) {
      const c = String(r.skillCode ?? '')
      if (skillRefs.has(c) && typeof r.iconResourcePath === 'string' && r.iconResourcePath) icons[c] = r.iconResourcePath
    }
  }
  writeJson(path.join(tmp, 'text', 'icons.json'), icons)
  for (const [lg, m] of Object.entries(gameTexts(path.dirname(src), textCodes))) { writeJson(path.join(tmp, 'text', `${lg}.json`), m); texts = Math.max(texts, Object.keys(m).length) }
  manifest.totals = totals
  manifest.overrides = applied
  writeJson(path.join(tmp, 'manifest.json'), manifest)
  fs.rmSync(out, { recursive: true, force: true })
  fs.renameSync(tmp, out)
  console.log(`  ✓ update-history: ${updates} อัปเดต · ${records} รายการ · ชื่อไอเทม ${named} · ข้อความเกม ${texts} · แก้ด้วยมือ ${applied}`)
  return { updates, records, overrides: applied }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) emitUpdateHistory()
