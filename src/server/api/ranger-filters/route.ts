// ====================================================
// API: GET /api/ranger-filters — ข้อมูลตัวกรองของ Ranger Book (โหลดตอนเปิดหน้าต่างตัวกรองครั้งแรก)
//
// ทุกหมวดมาจากโค้ด/ฟิลด์ของเกมเท่านั้น ไม่แกะข้อความ lang และไม่เดา (ป้ายแปลทำฝั่ง client):
//   • ประเภทยูนิต        unit.unitIdentityType (RANGERS / GUARDIAN / ENEMY / SUMN_UNIT / LBRT_BOSS)
//   • ชนิดพิเศษ          unit.unitSpecialAbilityType (FLIGHT / COLOSSUS)
//   • ความเร็วโจมตี/เดิน  unit.attackSpeedType / unit.moveSpeedType
//   • การโจมตีปกติ       unit.attackType → จัดกลุ่มตาม libgame (ดู attackClass)
//   • มีระบบ             awakeYn · maxTalentGrade > 0 · isAdventUnit
//   • Ability            unit.abilityCode / abilityCode2 (จัดกลุ่มตาม nameCode ของเกม) + ตื่นพลัง aab* (awake_ability_group)
//   • เอฟเฟกต์สกิล       ไล่ skillCode / skillCode2 / skillCode3 / passiveSkillCode → subSkills ทั้งต้น
//                         โค้ดของเอฟเฟกต์ = skill.skillType (+ buffFactorType เมื่อเป็น BUFF/DEBUFF)
//                         + AIR_ONLY เมื่อ skillTargetConditionType = AIR (สกิลโจมตีเฉพาะตัวบิน)
// byRanger เก็บ index ไม่ใช่โค้ด — 3,000 ยูนิต × โค้ดยาว ๆ ทำให้ไฟล์บวมโดยไม่จำเป็น
// รันเฉพาะตอน build (scripts/emit-data.ts)
// ====================================================

import { NextResponse } from 'next/server'
import { getRawAbility, translateAbility, abilityIconUrlFromRaw, ensureRangerBundle } from '@/lib/rangerData'
import { gameAwakenAbilities, gameTable } from '@/lib/gameData'

/** เพิ่มเลขนี้ทุกครั้งที่เปลี่ยนรูปแบบ/วิธีจัดกลุ่ม — อยู่ใน URL ของ client (กันแคชเก่า) */
export const RANGER_FILTERS_VERSION = 1

export interface FilterAbility {
  code: string
  /** ชื่ออังกฤษ (ใช้เมื่อไม่มีคำแปลของภาษานั้น) */
  name: string
  /** โค้ดที่ชื่อมาจาก — client หา `${nameCode}_nm` ในคำแปลของเกม และเป็นตัวจัดกลุ่ม */
  nameCode: string
  icon: string
  count: number
  /** ability กลุ่ม (ab701_team*) */
  group?: true
  /** Awakening ability (aab*) */
  awaken?: true
}

export interface FilterSkillFx { code: string; icon: string; count: number }

/** ฟิลด์ต่อยูนิต — ค่าเป็นโค้ดของเกม (ว่าง = ไม่ใส่) */
export interface FilterUnit {
  /** unitIdentityType */
  k: string
  /** attackSpeedType */
  as?: string
  /** moveSpeedType */
  ms?: string
  /** attackClass(attackType) */
  at?: string
  /** unitSpecialAbilityType */
  sp?: string
  /** awakeYn = 1 */
  aw?: 1
  /** maxTalentGrade > 0 */
  tl?: 1
  /** isAdventUnit = 1 */
  ad?: 1
  /** index ใน abilities[] */
  a?: number[]
  /** index ใน skillFx[] */
  s?: number[]
}

export interface RangerFiltersPayload {
  v: number
  abilities: FilterAbility[]
  skillFx: FilterSkillFx[]
  units: Record<string, FilterUnit>
}

type Row = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
/** โค้ดว่างมาได้หลายหน้าตา ('', '0', 'none') */
const usable = (v: unknown) => { const c = str(v); return c && c !== '0' && c.toLowerCase() !== 'none' ? c : '' }

/**
 * กลุ่มของ attackType ตามที่ libgame.so ทำจริง (ยืนยันจาก dispatcher mask 0x3D98):
 *   ENERGY / WEAPON / DOUBLE = ยิงกระสุนเส้นตรง · ENERGYC / WEAPONC / DOUBLEC / RETURN / BEAM = ยิงกระสุนโค้ง/แบบอื่น
 *   PUNCH / KICK / SWING / STAB / LASER / ACTION = ไม่มีกระสุน (โดนทันทีเมื่อท่าจบ) · NONE = ไม่โจมตีปกติ
 */
function attackClass(t: string): string {
  if (!t) return ''
  if (t === 'NONE') return 'none'
  if (t === 'WEAPON' || t === 'ENERGY' || t === 'DOUBLE') return 'line'
  if (t === 'WEAPONC' || t === 'ENERGYC' || t === 'DOUBLEC' || t === 'RETURN' || t === 'BEAM') return 'arc'
  return 'hit'
}

/** ชื่อ + โค้ดที่ชื่อมาจาก (ชื่อของตัวเองก่อน — nameCode ของกลุ่มใหม่ ๆ ชี้ไปกลุ่มเก่า) · ไม่มีชื่อ = null */
function resolveName(code: string): { name: string; nameCode: string } | null {
  const own = translateAbility(`${code}_nm`)
  if (own) return { name: own, nameCode: code }
  const borrowed = str(getRawAbility(code)?.nameCode)
  if (borrowed && translateAbility(borrowed)) return { name: translateAbility(borrowed), nameCode: borrowed.replace(/_nm$/, '') }
  const bare = translateAbility(code)
  return bare ? { name: bare, nameCode: code } : null
}

class Index<T extends { count: number }> {
  private seen = new Map<string, number>()
  readonly list: T[] = []
  slot(key: string, make: () => T): number {
    let i = this.seen.get(key)
    if (i === undefined) { i = this.list.length; this.seen.set(key, i); this.list.push(make()) }
    return i
  }
}

/** โค้ดเอฟเฟกต์ของสกิลหนึ่งแถว */
function fxCode(s: Row): string {
  const type = str(s.skillType)
  if (!type) return ''
  const bf = str(s.buffFactorType)
  if ((type === 'BUFF' || type === 'DEBUFF') && bf && bf !== 'NONE') return `${type}/${bf}`
  return type
}

/**
 * buildRangerFilters
 * @param iconFiles รายชื่อไฟล์ใน res/skill_icon ของ lerico → ขนาดไฟล์ (ไม่มี = ไม่ตรวจว่ารูปมีจริง)
 */
export function buildRangerFilters(iconFiles?: Map<string, number> | null): RangerFiltersPayload {
  const skills = new Map(gameTable('skill').map(s => [str(s.skillCode), s]))
  const abilities = new Index<FilterAbility>()
  const fx = new Index<FilterSkillFx>()
  // ไอคอนตัวอย่างของเอฟเฟกต์ = ไอคอนสกิล (ราก) ที่มีเอฟเฟกต์นี้บ่อยที่สุด
  const iconVotes: Map<string, number>[] = []
  const units: Record<string, FilterUnit> = {}

  /** โค้ดเอฟเฟกต์ทั้งต้นของสกิลราก (กันวนซ้ำ) */
  const treeCache = new Map<string, string[]>()
  const treeFx = (root: string): string[] => {
    const hit = treeCache.get(root)
    if (hit) return hit
    const out = new Set<string>()
    const seen = new Set<string>()
    const walk = (c: string) => {
      if (!c || seen.has(c)) return
      seen.add(c)
      const s = skills.get(c)
      if (!s) return
      const k = fxCode(s)
      if (k) out.add(k)
      if (str(s.skillTargetConditionType) === 'AIR') out.add('AIR_ONLY')
      for (const sub of str(s.subSkills).split(',')) walk(sub.trim())
    }
    walk(root)
    const list = [...out]
    treeCache.set(root, list)
    return list
  }

  for (const u of gameTable('unit')) {
    const id = str(u.unitCode)
    if (!id) continue
    const row: FilterUnit = { k: str(u.unitIdentityType) || 'UNKNOWN' }
    if (str(u.attackSpeedType)) row.as = str(u.attackSpeedType)
    if (str(u.moveSpeedType)) row.ms = str(u.moveSpeedType)
    const at = attackClass(str(u.attackType))
    if (at) row.at = at
    if (str(u.unitSpecialAbilityType)) row.sp = str(u.unitSpecialAbilityType)
    if (Number(u.awakeYn) === 1) row.aw = 1
    if (Number(u.maxTalentGrade) > 0) row.tl = 1
    if (Number(u.isAdventUnit) === 1) row.ad = 1

    // Ability ปกติ — ไม่มีชื่อในเกม = ผู้เล่นอ่านไม่ออก ข้าม
    const a = new Set<number>()
    for (const v of [u.abilityCode, u.abilityCode2]) {
      const c = usable(v)
      const n = c ? resolveName(c) : null
      if (!n) continue
      a.add(abilities.slot(`n:${n.nameCode}`, () => ({
        code: c, name: n.name, nameCode: n.nameCode,
        icon: abilityIconUrlFromRaw(getRawAbility(c), c), count: 0,
        ...(c.startsWith('ab701_team') ? { group: true as const } : {}),
      })))
    }
    // ตื่นพลัง — แยกกุญแจจากของปกติ (ชื่อซ้ำกันได้ เช่น Revive / Last Attack)
    for (const aw of gameAwakenAbilities(id)) {
      const n = resolveName(aw.code)
      if (!n) continue
      a.add(abilities.slot(`a:${n.nameCode}`, () => ({
        code: aw.code, name: n.name, nameCode: n.nameCode,
        icon: `https://rangers.lerico.net/res/ability_icon/${aw.icon}`, count: 0, awaken: true as const,
      })))
    }
    if (a.size) { row.a = [...a]; for (const i of a) abilities.list[i].count++ }

    // เอฟเฟกต์สกิล
    const s = new Set<number>()
    for (const v of [u.skillCode, u.skillCode2, u.skillCode3, u.passiveSkillCode]) {
      const root = usable(v)
      if (!root || !skills.has(root)) continue
      // ไอคอนจริงของเกมเท่านั้น (ไม่มี iconResourcePath = เดาชื่อไฟล์ มักไม่มีรูป)
      const file = str(skills.get(root)?.iconResourcePath)
      for (const k of treeFx(root)) {
        const i = fx.slot(k, () => ({ code: k, icon: '', count: 0 }))
        iconVotes[i] ??= new Map()
        if (file && (!iconFiles || iconFiles.has(file))) iconVotes[i].set(file, (iconVotes[i].get(file) ?? 0) + 1)
        s.add(i)
      }
    }
    if (s.size) { row.s = [...s]; for (const i of s) fx.list[i].count++ }
    units[id] = row
  }
  // ไอคอนตัวอย่างของแต่ละเอฟเฟกต์ — ไม่ให้ซ้ำกันถ้าเลือกได้
  //   หมวดที่มีตัวเลือกน้อยเลือกก่อน · ในหมวดเลือกสกิลที่มีเอฟเฟกต์นี้บ่อยที่สุดที่ยังไม่มีใครใช้
  //   รูปที่ขนาดไฟล์เท่ากันถือว่าเป็นรูปเดียวกัน (เกมใช้รูปซ้ำในหลายชื่อไฟล์)
  const look = (f: string) => { const n = iconFiles?.get(f); return n ? `#${n}` : f }
  const used = new Set<string>()
  const order = fx.list.map((_, i) => i).sort((a, b) => (iconVotes[a]?.size ?? 0) - (iconVotes[b]?.size ?? 0) || a - b)
  for (const i of order) {
    const ranked = [...(iconVotes[i] ?? [])].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([f]) => f)
    const pick = ranked.find(f => !used.has(look(f))) ?? ranked[0]
    if (!pick) continue
    used.add(look(pick))
    fx.list[i].icon = `https://rangers.lerico.net/res/skill_icon/${pick}`
  }
  return { v: RANGER_FILTERS_VERSION, abilities: abilities.list, skillFx: fx.list, units }
}

/** รายชื่อรูปไอคอนสกิลที่มีจริงบน lerico (หน้า index ของโฟลเดอร์) → ชื่อไฟล์ → ขนาด · โหลดไม่ได้ = null */
async function listSkillIcons(): Promise<Map<string, number> | null> {
  try {
    const res = await fetch('https://rangers.lerico.net/res/skill_icon/', { signal: AbortSignal.timeout(20000) })
    if (!res.ok) return null
    const out = new Map<string, number>()
    for (const m of (await res.text()).matchAll(/<a href="([^"/]+)">[^<]*<\/a>\s+\S+\s+\S+\s+(\d+)/g)) {
      out.set(decodeURIComponent(m[1]), Number(m[2]))
    }
    return out.size ? out : null
  } catch {
    return null
  }
}

export async function GET() {
  try {
    await ensureRangerBundle()
    const payload = buildRangerFilters(await listSkillIcons())
    // ข้อมูลเกมโหลดไม่สำเร็จ → ไม่เขียนไฟล์ว่าง
    if (!Object.keys(payload.units).length) return NextResponse.json({ error: 'no game data' }, { status: 503 })
    return NextResponse.json(payload)
  } catch (err) {
    console.error('[ranger-filters] build failed:', err)
    return NextResponse.json({ error: 'build failed' }, { status: 503 })
  }
}
