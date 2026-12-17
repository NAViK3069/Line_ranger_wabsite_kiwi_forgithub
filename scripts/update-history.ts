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
      for (const [code, msg] of Object.entries(codes)) if (msg) (m.get(code) ?? (m.set(code, {}), m.get(code)!))[k] = msg.replace(/\\n|\n/g, ' ').replace(/\s+/g, ' ').trim()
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

/** ข้อมูลด่านที่ผู้เล่นเห็น: ชื่อในเกม (ทุกภาษา) · ฉาก (res/<bg>/bg.png) · หน้าบอส/ผู้พิทักษ์ · ป้ายระดับ */
export interface StageInfo { names?: Record<string, string>; img?: string; planet?: string; tag?: string }
const STAGE_WORD: Record<string, Record<string, string>> = {
  labyrinth: { th: 'เขาวงกต', en: 'Labyrinth', ko: '미궁', zh: '迷宮', ja: '迷宮' },
  tutorial: { th: 'บทฝึกสอน', en: 'Tutorial', ko: '튜토리얼', zh: '教學', ja: 'チュートリアル' },
}
/** ตารางของโหมดด่าน → รหัสด่านจาก entity (ตาราง _ai / _productline / _reward ใช้รหัสด่านเดียวกัน) */
const STAGE_TABLE = /^(special_stage|special_area|stage|area|stage_ai|stage_productline|stage_structure|event_stage|event_stage_ai|event_stage_productline|event_stage_structure_area|advent_stage|advent_stage_\w+|advent_area|guild_raid_stage|guild_raid_stage_ai|guild_raid_stage_productline|labyrinth_battle_stage|labyrinth_artifact|special_stage_\w+)$/
function stageResolver(gamedata: string): (table: string, entity: string) => StageInfo | null {
  const rows = (t: string) => rowsOf(path.join(gamedata, 'db', `${t}.json`))
  const lp = path.join(gamedata, 'lang', 'lang_area.json')
  const lang = fs.existsSync(lp) ? readJson<Record<string, Record<string, Record<string, string>>>>(lp) : {}
  const clean = (s: string) => s.replace(/\\n|\n/g, ' ').replace(/\s+/g, ' ').trim()
  /** ข้อความเกมทุกภาษา: ลองรหัสตามลำดับ · ภาษาเกาหลีอย่างเดียว (ยังไม่แปล) ก็ยังใช้ได้ */
  const text = (mt: string, ...keys: string[]): Record<string, string> | undefined => {
    const out: Record<string, string> = {}
    for (const [lg, msgs] of Object.entries(lang[mt] ?? {})) {
      const k = LANG_KEY[lg]
      const v = k && keys.map(c => msgs[c]).find(Boolean)
      if (k && v) out[k] = clean(v)
    }
    return Object.keys(out).length ? out : undefined
  }
  const by = (t: string, k: string) => new Map(rows(t).map(r => [String(r[k]), r]))
  const sp = by('special_stage', 'stageCode'), main = by('stage', 'stageCode'), ev = by('event_stage', 'stageCode')
  const adv = by('advent_stage', 'stageCode'), advA = by('advent_area', 'advnt_area_cd'), gr = by('guild_raid_stage', 'stageCode')
  const lab = by('labyrinth_battle_stage', 'stageCode')
  const art = by('labyrinth_artifact', 'artifactId')
  // อีเวนต์เรด (ra99xx): ชื่อซีซั่น EVENT_GUILDRAID_<ปีเดือน> เรียงตามเวลา ↔ ด่านเรียงตามรหัส (แบบหน้า Guild Raid)
  const evRaid = new Map<string, string>()
  {
    const yms = Object.keys(lang.EVENT_GUILD_RAID?.en ?? {}).map(k => k.match(/^EVENT_GUILDRAID_(\d{4})$/)?.[1]).filter((x): x is string => !!x).sort()
    ;[...gr.keys()].filter(c => /^ra99/.test(c)).sort().slice(0, yms.length).forEach((c, i) => evRaid.set(c, `EVENT_GUILDRAID_${yms[i]}`))
  }
  // ด่านหลัก: ลำดับในพื้นที่ (1–12) ตามรหัสด่าน
  const mainNo = new Map<string, number>()
  const perArea = new Map<string, string[]>()
  for (const [c, r] of main) (perArea.get(String(r.areaCode)) ?? (perArea.set(String(r.areaCode), []), perArea.get(String(r.areaCode))!)).push(c)
  for (const list of perArea.values()) list.sort().forEach((c, i) => mainNo.set(c, i + 1))
  const MAIN_TAG: Record<string, string> = { st: 'normal', hs: 'hard', es: 'extreme', ar: 'normal', ha: 'hard', ea: 'extreme' }
  const join = (a?: Record<string, string>, suffix?: string) => (a && suffix ? Object.fromEntries(Object.entries(a).map(([k, v]) => [k, `${v} ${suffix}`])) : a)

  const thum = (u: unknown) => (typeof u === 'string' && u ? `${u}/${u}-thum.png` : undefined)
  /** ภาพหน้าปกแบบหน้า EXP Calculator: ดาวสเตจพิเศษ (planet) · แลนด์มาร์กพื้นที่ (new_arNN) · หน้าบอสจุติ/ผู้พิทักษ์/บอสเขาวงกต */
  const land = (area: string) => (/^(ar|ha|ea)\d+$/.test(area) ? `new_ar${area.slice(2)}/ar${area.slice(2)}-lm-body_ss.png` : undefined)
  return (table, e) => {
    if (!STAGE_TABLE.test(table)) return null
    if (/^sp\d/.test(e)) {
      const r = sp.get(e)
      const area = String(r?.areaCode ?? `sa${e.slice(2, 4)}`)
      return { names: text('SPECIAL_STAGE', `${e}_nm_nl`, `${e}_nm`) ?? join(text('SPECIAL_AREA', `${area}_nm`), r?.difficulty != null ? String(r.difficulty) : undefined), planet: area }
    }
    if (/^sa\d/.test(e)) return { names: text('SPECIAL_AREA', `${e}_nm`), planet: e }
    if (/^(st|hs|es)\d/.test(e)) {
      const r = main.get(e)
      const area = String(r?.areaCode ?? '')
      return { names: join(text('AREA', `${area}_nm`), mainNo.has(e) ? String(mainNo.get(e)) : undefined), img: land(area), tag: MAIN_TAG[e.slice(0, 2)] }
    }
    if (/^(ar|ha|ea)\d/.test(e)) return { names: text('AREA', `${e}_nm`), img: land(e), tag: MAIN_TAG[e.slice(0, 2)] }
    if (/^ev\d/.test(e)) {
      const r = ev.get(e)
      const m = String(r?.stageName ?? '').match(/^(\d{2})년(\d{1,2})월\s*(\w+)?/)
      const diff = m?.[3]?.toLowerCase() ?? ['', 'easy', 'normal', 'hard'][Number(r?.difficulty) || 0]
      const names = m ? text('STAGE', `EVENT_STAGE_${m[1]}${m[2].padStart(2, '0')}`) : e === 'ev001' ? STAGE_WORD.tutorial : undefined
      return { names, img: '/home-icons/mission-event-stage.webp', tag: diff || undefined }
    }
    if (/^as\d/.test(e)) {
      const r = adv.get(e)
      const area = String(r?.areaCode ?? '')
      const unit = (advA.get(area)?.advnt_unit_cd as string) || (r?.bossUnitCode as string)
      return { names: text('ADVENT_STAGE', `${e}_nm`) ?? text('ADVENT_AREA', `${e}_nm`) ?? text('ADVENT_AREA', `${area}_nm`), img: thum(unit) ?? '/home-icons/mission-advent-stage.webp' }
    }
    if (/^aa\d/.test(e)) return { names: text('ADVENT_AREA', `${e}_nm`), img: thum(advA.get(e)?.advnt_unit_cd) ?? '/home-icons/mission-advent-stage.webp' }
    if (/^ra\d/.test(e)) {
      const r = gr.get(e)
      return { names: text('GUILD_RAID_STAGE', `${e}_nm`) ?? (evRaid.has(e) ? text('EVENT_GUILD_RAID', evRaid.get(e)!) : undefined) ?? text('GUILD_RAID_AREA', `${String(r?.areaCode ?? e.slice(0, 4))}_nm`), img: thum(r?.guardianCode) ?? '/home-icons/mission-guildraid.webp' }
    }
    if (table === 'labyrinth_artifact') return { names: text('LABYRINTH', String(art.get(e)?.artifactNameCode ?? `${e}_nm`)) }
    if (/^la/.test(e) && table === 'labyrinth_battle_stage') {
      // ชนิดด่านจากรหัส (_bt1 ปกติ · _bt2 ป้อมคู่ · _bt3 แบ่งครึ่ง · la_bs บอส) — ตรงกับ battleType ในตาราง ใช้ได้กับด่านที่ถูกลบไปแล้ว
      const r = lab.get(e)
      const kind = r?.battleType ? String(r.battleType) : e.startsWith('la_bs') ? 'BOSS' : ({ bt1: 'NORMAL', bt2: 'DUAL', bt3: 'HALF' } as Record<string, string>)[e.match(/_(bt\d)/)?.[1] ?? ''] ?? ''
      return { names: STAGE_WORD.labyrinth, img: thum(r?.bossUnitCode) ?? '/home-icons/mission-labyrinth.webp', tag: kind.toLowerCase() || undefined }
    }
    return null
  }
}

/** เกียร์ที่ใช้ออปชัน/สกิลเกียร์นั้น + ชื่อและคำอธิบายในเกม (แทนค่าตัวเลขจากตารางปัจจุบัน) */
export interface GearInfo { gears: string[]; names?: Record<string, string>; desc?: Record<string, string>; unit?: 'pct' | 'sec'; spcNames?: Record<string, string> }
function gearResolver(gamedata: string): (table: string, entity: string, row: Record<string, unknown>) => GearInfo | null {
  const rows = (t: string) => rowsOf(path.join(gamedata, 'db', `${t}.json`))
  const lp = path.join(gamedata, 'lang', 'lang_equip.json')
  const EQ = fs.existsSync(lp) ? (readJson<Record<string, Record<string, Record<string, string>>>>(lp).EQUIP ?? {}) : {}
  const tx = (key: string) => {
    const o: Record<string, string> = {}
    for (const [lg, msgs] of Object.entries(EQ)) { const k = LANG_KEY[lg]; if (k && msgs[key]) o[k] = msgs[key] }
    return Object.keys(o).length ? o : undefined
  }
  const equips = rows('game_item_equip').filter(e => !/test|_9999/i.test(String(e.itemCode)))
  const add = (m: Map<string, string[]>, k: unknown, v: string) => { if (k == null || k === '') return; const key = String(k); (m.get(key) ?? (m.set(key, []), m.get(key)!)).push(v) }
  const byAttr = new Map<string, string[]>(), bySpc = new Map<string, string[]>()
  for (const e of equips) {
    const c = String(e.itemCode)
    for (let i = 1; i <= 5; i++) add(byAttr, e[`attr${i}`], c)
    add(bySpc, e.specialOptionCode, c)
  }
  const spc = new Map(rows('eqip_spcl_opt').map(r => [String(r.specialOptionCode), r]))
  const spcByTalent = new Map([...spc.values()].map(r => [String(r.equipTalentCode), r]))
  for (const r of spc.values()) for (const c of bySpc.get(String(r.specialOptionCode)) ?? []) add(byAttr, r.normalAttrNo, c)
  const attrs = new Map(rows('unit_eqip_attr').map(r => [String(r.attrNo), r]))
  const tal = rows('eqip_tlnt_attr')
  const pct = (v: number) => `${+(v * 100).toFixed(2)}%`
  const range = (a: number, b: number, f: (v: number) => string) => (a === b ? f(b) : `${f(a)}~${f(b)}`)
  /** คำอธิบายทางการ: %s = ค่าพื้นฐาน · {$Np} = ค่าผล (%) · {$Nf} = ค่าผล (วินาที/ตัวเลข) — ใช้ค่าต่ำสุด~สูงสุดจากตาราง */
  const describe = (so: Record<string, unknown>) => {
    const a = attrs.get(String(so.normalAttrNo))
    const base = a ? (/_MUL$/.test(String(a.reinforceType)) ? range(Number(a.minValue), Number(a.maxValue), pct) : range(Number(a.minValue), Number(a.maxValue), v => String(+v.toFixed(2)))) : '?'
    const effs = tal.filter(t => t.equipTalentCode === so.equipTalentCode && t.targetAbilityCode !== t.rootAbilityCode)
    const eff = effs.find(t => Number(t.buffFactorMax) !== 0) ?? effs[0]
    const bf = eff ? [Number(eff.buffFactorMin), Number(eff.buffFactorMax)] : null
    const out: Record<string, string> = {}
    let unit: 'pct' | 'sec' | undefined
    for (const key of [so.normalDescLangCode, so.specialDescLangCode]) {
      const t = tx(String(key))
      if (!t) continue
      for (const [lg, v] of Object.entries(t)) {
        if (/\{\$\d+p\}/.test(v)) unit = 'pct'
        else if (/\{\$\d+f\}/.test(v)) unit ??= 'sec'
        const filled = v.replace(/%s/g, base)
          .replace(/\{\$\d+p\}/g, bf ? range(bf[0], bf[1], pct) : '?')
          .replace(/\{\$\d+f\}/g, bf ? range(bf[0], bf[1], x => String(+x.toFixed(2))) : '?')
          .replace(/<#[0-9a-fA-F]{6}>|<->/g, '').replace(/\\n/g, '\n')
        out[lg] = out[lg] ? `${out[lg]}\n${filled}` : filled
      }
    }
    return { desc: Object.keys(out).length ? out : undefined, unit }
  }
  // ความสามารถของสกิลเกียร์ (eq_tlt_*) → แถว eqip_tlnt_attr ที่ใช้ (target/root) → ออปชันพิเศษ
  const spcByAbility = new Map<string, Record<string, unknown>>()
  for (const t of tal) for (const c of [t.targetAbilityCode, t.rootAbilityCode]) { const so = spcByTalent.get(String(t.equipTalentCode)); if (so && c) spcByAbility.set(String(c), so) }
  return (table, e, row) => {
    if (table === 'ability' && spcByAbility.has(e)) {
      const so = spcByAbility.get(e)!
      return { gears: bySpc.get(String(so.specialOptionCode)) ?? [], spcNames: tx(String(so.titleLangCode)), ...describe(so) }
    }
    if (table === 'eqip_spcl_opt' || table === 'eqip_tlnt_attr') {
      const so = table === 'eqip_spcl_opt' ? spc.get(e) : spcByTalent.get(e)
      if (!so) return null
      const d = describe(so)
      return { gears: bySpc.get(String(so.specialOptionCode)) ?? [], names: tx(String(so.titleLangCode)), ...d }
    }
    if (/^unit_eqip_(skl_plus_)?attr$/.test(table)) return { gears: byAttr.get(e) ?? [] }
    if (table === 'game_item_equip') {
      const so = spc.get(String(row.specialOptionCode ?? equips.find(x => x.itemCode === e)?.specialOptionCode ?? ''))
      return so ? { gears: [], spcNames: tx(String(so.titleLangCode)), ...describe(so) } : null
    }
    return null
  }
}

/** พรสวรรค์: tlnt (MAJOR = ความสามารถ ab_tlt_N · ENHANCE = ค่าพลัง +x) ↔ tlnt_grp (ขั้น 1–4) ↔ unit.talentGroup */
export interface TalentInfo { owners: string[]; ab?: string; step?: number; names?: Record<string, string> }
function talentResolver(gamedata: string): (table: string, entity: string, parent?: string) => TalentInfo | null {
  const rows = (t: string) => rowsOf(path.join(gamedata, 'db', `${t}.json`))
  const lp = path.join(gamedata, 'lang', 'lang_equip.json')
  const EQ = fs.existsSync(lp) ? (readJson<Record<string, Record<string, Record<string, string>>>>(lp).EQUIP ?? {}) : {}
  const unitsOf = new Map<string, string[]>()
  for (const u of rows('unit')) if (u.talentGroup) (unitsOf.get(String(u.talentGroup)) ?? (unitsOf.set(String(u.talentGroup), []), unitsOf.get(String(u.talentGroup))!)).push(String(u.unitCode))
  const tl = new Map(rows('tlnt').map(t => [String(t.keyCode), t]))
  const grpOf = new Map<string, { id: string; step: number }[]>()
  for (const g of rows('tlnt_grp')) for (let i = 1; i <= 4; i++) { const c = String(g[`talentCodeStep${i}`] ?? ''); if (c) (grpOf.get(c) ?? (grpOf.set(c, []), grpOf.get(c)!)).push({ id: String(g.id), step: i }) }
  const abToTalent = new Map([...tl.values()].filter(t => t.majorTalentAbilityCode).map(t => [String(t.majorTalentAbilityCode), String(t.keyCode)]))
  const owners = (talent: string) => [...new Set((grpOf.get(talent) ?? []).flatMap(g => unitsOf.get(g.id) ?? []))]
  return (table, e, parent) => {
    if (table === 'tlnt') {
      const t = tl.get(e)
      if (!t) return null
      const step = grpOf.get(e)?.[0]?.step
      if (t.talentType === 'MAJOR') return { owners: owners(e), ab: String(t.majorTalentAbilityCode || '') || undefined, step }
      // ENHANCE: ชื่อค่าพลังในเกม (GEAR_ATTR_<ชนิด>_nm) + ค่า — ใช้ร่วมกันหลายเรนเจอร์ จึงไม่ใส่เจ้าของ
      const type = String(t.enhanceType ?? ''), v = Number(t.enhanceVal)
      const val = /MUL|PROB|RATE/.test(type) ? `+${+(v * 100).toFixed(2)}%` : `+${v}`
      const names: Record<string, string> = {}
      for (const [lg, msgs] of Object.entries(EQ)) { const k = LANG_KEY[lg]; const n = msgs[`GEAR_ATTR_${type}_nm`]; if (k && n) names[k] = `${n.replace(/\\n|\n/g, ' ')} ${val}` }
      return { owners: [], step, names: Object.keys(names).length ? names : undefined }
    }
    if (table === 'ability') {
      const root = abToTalent.has(e) ? e : parent && abToTalent.has(parent) ? parent : undefined
      return root ? { owners: owners(abToTalent.get(root)!), ab: root } : null
    }
    return null
  }
}

export function emitUpdateHistory(opts: { gamedata?: string; out?: string } = {}): { updates: number; records: number; overrides: number } | null {
  const src = path.join(opts.gamedata ?? (process.env.GAMEDATA_DIR || path.join(ROOT, '.gamedata')), 'history')
  const out = opts.out ?? path.join(ROOT, 'public', 'data', 'update-history')
  if (!fs.existsSync(path.join(src, 'manifest.json'))) { console.log('  · update-history: ไม่มี .gamedata/history — ข้าม'); return null }

  const names = itemNames(path.dirname(src))
  const attrs = gearAttrs(path.dirname(src))
  const stageOf = stageResolver(path.dirname(src))
  const gearOf = gearResolver(path.dirname(src))
  const gearGrade = new Map(rowsOf(path.join(path.dirname(src), 'db', 'game_item_equip.json')).map(e => [String(e.itemCode), Number(e.equipGrade) || 0]))
  const talentOf = talentResolver(path.dirname(src))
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
        // เกียร์: ออปชัน/สกิลเกียร์ → เกียร์ที่ใช้ + ชื่อ/คำอธิบายในเกม · ระยะเวลา ≤ 0 = "ไม่มีระยะเวลา" ทั้งคู่ → ไม่ใช่บัฟ/เนิร์ฟ
        const gi = gearOf(r.table, r.entity, (r.row ?? {}) as Record<string, unknown>)
        if (gi) {
          const cx = (r.ctx ?? {}) as Record<string, unknown>
          if (gi.gears.length) cx.gears = gi.gears.slice(0, 12)
          if (gi.gears.length) cx.gearGrades = gi.gears.slice(0, 12).map(c => gearGrade.get(c) ?? 0)
          if (gi.desc) cx.gearDesc = gi.desc
          if (gi.unit) cx.gearUnit = gi.unit
          if (gi.spcNames) cx.spcNames = gi.spcNames
          r.ctx = cx
          if (gi.names && !r.names) { r.names = gi.names; named++ }
          if (r.table === 'eqip_tlnt_attr' && r.op === 'mod' && /^subBuffFactor(Min|Max)$/.test(r.field ?? '') && Number(r.before) <= 0 && Number(r.after) <= 0) r.kind = 'technical'
        }
        // พรสวรรค์: เจ้าของ (เรนเจอร์ที่มีกลุ่มพรสวรรค์นี้) + ขั้น + ความสามารถหลัก (ชื่อ/คำอธิบายในเกม)
        const ti = talentOf(r.table, r.entity, ((r.ctx ?? {}) as Record<string, unknown>).parent as string | undefined)
        if (ti) {
          const cx = (r.ctx ?? {}) as Record<string, unknown>
          cx.talent = true
          if (ti.ab) { cx.talAb = ti.ab; textCodes.add(ti.ab) }
          if (ti.step) cx.talStep = ti.step
          r.ctx = cx
          if (ti.owners.length && !r.rangers.length && !r.owners?.length) r.owners = ti.owners.slice(0, 12)
          if (ti.names && !r.names) { r.names = ti.names; named++ }
        }
        // ด่าน (ทุกโหมด): ชื่อในเกม + ฉาก + หน้าบอส — ใช้รหัสด่านจากตารางเกม ไม่ต้องแก้ทีละด่าน
        const st = stageOf(r.table, r.entity)
        if (st) {
          if (st.names && !r.names) { r.names = st.names; named++ }
          const cx = (r.ctx ?? {}) as Record<string, unknown>
          if (st.img) cx.stgImg = st.img
          if (st.planet) cx.stgPlanet = st.planet
          if (st.tag) cx.stgTag = st.tag
          r.ctx = cx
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
