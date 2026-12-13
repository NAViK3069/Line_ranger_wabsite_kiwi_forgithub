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
/** ช่องที่ค่าเป็นรหัสความสามารถ (abilityCode2 / iconAbilityCode / awakeAbilityCategoryCode4 / ability_cd …) */
const ABILITY_REF = /[aA]bility(Category)?(Code|Icon)\d*$|^ability_cd$/
/** ช่องที่ค่าเป็นรายการรหัสย่อยคั่นด้วยจุลภาค */
const SUB_LIST = /^sub(Skills|Abilities)$/
const rowsOf = (f: string): Record<string, unknown>[] => {
  if (!fs.existsSync(f)) return []
  const raw = readJson<unknown>(f)
  return (Array.isArray(raw) ? raw : ((raw as { rows?: unknown[] }).rows ?? [])) as Record<string, unknown>[]
}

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
  const abilityRefs = new Set<string>()
  const groupRefs = new Set<string>()
  const db = (t: string) => rowsOf(path.join(path.dirname(src), 'db', `${t}.json`))
  const abIcon = new Map<string, string>()
  for (const r of db('ability')) if (typeof r.iconResourcePath === 'string' && r.iconResourcePath) abIcon.set(String(r.code), r.iconResourcePath)
  const skillRow = new Map<string, Record<string, unknown>>(), abRow = new Map<string, Record<string, unknown>>()
  const skillParent = new Map<string, string>(), abParent = new Map<string, string>()
  for (const r of db('skill')) {
    skillRow.set(String(r.skillCode), r)
    for (const c of String(r.subSkills ?? '').split(',')) if (c.trim()) skillParent.set(c.trim(), String(r.skillCode))
  }
  for (const r of db('ability')) {
    abRow.set(String(r.code), r)
    for (const c of String(r.subAbilities ?? '').split(',')) if (c.trim()) abParent.set(c.trim(), String(r.code))
  }
  const groupRows = new Map<string, Record<string, unknown>>()
  for (const r of db('group_buff')) groupRows.set(`group_buff|${r.grp_id}`, r)
  for (const r of db('awake_ability_group')) groupRows.set(`awake_ability_group|${r.id}`, r)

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
      // แถวเต็มของสกิล/ความสามารถที่เพิ่ม/ลบในอัปเดตนี้ (ใช้บอกรายละเอียดของรหัสในรายการ subSkills/subAbilities)
      const rowInPatch = new Map<string, Record<string, unknown>>()
      for (const r of patch.records) if ((r.table === 'skill' || r.table === 'ability') && r.row) rowInPatch.set(`${r.table}|${r.entity}`, r.row as Record<string, unknown>)
      for (const r of patch.records) {
        if (r.table === 'ability' && prevOf.has(r.entity)) r.prev = prevOf.get(r.entity)
        // ช่องรายการรหัสย่อย → แนบรายละเอียดของทุกรหัส (ในแพตช์ก่อน · ไม่มีก็ใช้ตารางปัจจุบัน)
        if (r.op === 'mod' && r.field && SUB_LIST.test(r.field) && (r.table === 'skill' || r.table === 'ability')) {
          const codes = [r.before, r.after].flatMap(v => (typeof v === 'string' ? v.split(',') : [])).map(x => x.trim()).filter(Boolean)
          const rows: Record<string, Record<string, unknown>> = {}
          for (const c of new Set(codes)) {
            const row = rowInPatch.get(`${r.table}|${c}`) ?? (r.table === 'skill' ? skillRow : abRow).get(c)
            if (row) rows[c] = Object.fromEntries(Object.entries(row).filter(([k, v]) => v !== null && v !== '' && !/^(regDate|modDate|registered|modified|attackedEffect.*)$/.test(k)))
            textCodes.add(c)
          }
          r.refRows = rows
        }
        if (r.table === 'ability' || r.table === 'skill') {
          textCodes.add(r.entity.replace(/_X$/, '').replace(/_[a-z]$/, ''))
          textCodes.add(r.entity)
          const cx = (r.ctx ?? {}) as Record<string, unknown>
          const rw = (r.row ?? {}) as Record<string, unknown>
          // ผลย่อย (_a/_b/…) ไม่มีชื่อ/คำอธิบาย/ไอคอนของตัวเอง → ใช้ของสกิล/ความสามารถหลัก (จาก subSkills / subAbilities ในตารางเกม)
          const own = (r.table === 'skill' ? skillRow : abRow).get(r.entity)
          const guess = r.entity.replace(/_X$/, '').replace(/_[a-z]$/, '')
          const parent = (typeof cx.parent === 'string' && cx.parent) || (typeof rw.parent === 'string' && rw.parent) || (r.table === 'skill' ? skillParent : abParent).get(r.entity)
            || (guess !== r.entity && (r.table === 'skill' ? skillRow : abRow).has(guess) ? guess : undefined)
          const root = parent ? (r.table === 'skill' ? skillRow : abRow).get(parent) : undefined
          if (parent && !cx.parent) cx.parent = parent
          const pick = (k: string) => [own?.[k], root?.[k]].find(v => typeof v === 'string' && v) as string | undefined
          if (!cx.iconResourcePath) { const i = (typeof rw.iconResourcePath === 'string' && rw.iconResourcePath) || pick('iconResourcePath'); if (i) cx.iconResourcePath = i }
          const nc = pick('nameCode'), dc = pick('descriptionCode')
          if (nc && !cx.nameCode) cx.nameCode = nc
          if (dc) cx.descCode = dc.replace(/_desc$/, '')
          r.ctx = cx
          for (const v of [cx.parent, cx.nameCode, cx.descCode]) if (typeof v === 'string' && v) textCodes.add(v.replace(/_nm$/, ''))
        }
        // ช่องที่อ้างถึงสกิล (skillCode / iconSkillCode / activeSkillCode …) → ต้องมีชื่อ + ไอคอนของสกิลนั้น
        if (r.field && SKILL_REF.test(r.field)) for (const v of [r.before, r.after]) if (typeof v === 'string' && v) skillRefs.add(v)
        if (r.field && ABILITY_REF.test(r.field)) for (const v of [r.before, r.after]) if (typeof v === 'string' && v) abilityRefs.add(v)
        if (r.field && /^awakeAbilityGroup$|^grp_id$/.test(r.field)) for (const v of [r.before, r.after]) if (typeof v === 'string' && v) groupRefs.add(v)
        // กลุ่มบัฟทีม / ชุดความสามารถปลุกพลัง → ชื่อ + ไอคอนจากความสามารถที่ผูกอยู่
        if (r.table === 'group_buff' || r.table === 'awake_ability_group') {
          const g = groupRows.get(`${r.table}|${r.entity}`)
          if (g) {
            const cx = (r.ctx ?? {}) as Record<string, unknown>
            const codes = r.table === 'group_buff' ? [String(g.ability_cd ?? '')] : [1, 2, 3, 4, 5].map(i => String(g[`awakeAbilityCode${i}`] ?? '')).filter(Boolean)
            cx.abCodes = codes.filter(Boolean)
            const icon = abIcon.get(codes[0] ?? '') ?? abIcon.get(String(g.awakeAbilityIcon1 ?? ''))
            if (icon) cx.iconResourcePath = icon
            r.ctx = cx
            for (const c of codes) if (c) abilityRefs.add(c)
          }
        }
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
  // ชุดความสามารถปลุกพลัง (aabgrp…) → ใช้ชื่อ/ไอคอนของความสามารถแรกในชุด: text/alias.json { กลุ่ม: รหัสความสามารถ }
  const alias: Record<string, string> = {}
  for (const g of groupRefs) {
    const row = groupRows.get(`awake_ability_group|${g}`) ?? groupRows.get(`group_buff|${g}`)
    const c = row ? String(row.awakeAbilityCode1 ?? row.ability_cd ?? '') : ''
    if (c) { alias[g] = c; abilityRefs.add(c) }
  }
  writeJson(path.join(tmp, 'text', 'alias.json'), alias)
  for (const c of abilityRefs) textCodes.add(c)
  let texts = 0
  // ไอคอนของสกิล/ความสามารถที่ถูกอ้างถึง → text/icons.json { code: "skill_icon/…png" | "ability_icon/…png" }
  const icons: Record<string, string> = {}
  for (const r of skillRefs.size ? db('skill') : []) {
    const c = String(r.skillCode ?? '')
    if (skillRefs.has(c) && typeof r.iconResourcePath === 'string' && r.iconResourcePath) icons[c] = `skill_icon/${r.iconResourcePath}`
  }
  for (const c of abilityRefs) { const i = abIcon.get(c) ?? abIcon.get(c.replace(/^a(ab)/, '$1')); if (i) icons[c] = `ability_icon/${i}` }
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
