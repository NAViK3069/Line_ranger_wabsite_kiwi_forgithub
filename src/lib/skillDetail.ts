// ====================================================
// skillDetail — ตารางรายละเอียดสกิล / ความสามารถ จากตาราง skill / ability ของเกม (ไม่อ่านจากข้อความคำอธิบาย)
//
// ค่าของสกิลคิดตามชนิดในตาราง (ตรวจกับคำอธิบายทางการแล้วตรงกันทุกแบบ):
//   FIXED ADD  = ค่าตรงๆ                  เช่น ATK FIXED 1.5 → +150%
//   GRADE ADD  = เกรด + ค่า               เช่น ระยะเวลา GRADE ADD 2 (8★) → 10 วินาที
//   GRADE SUB  = เกรด − ค่า               เช่น SKILL_AVOID GRADE SUB 7.7 (8★) → +30%
//   GRADE MUL  = เกรด × ค่า
//   LEVEL MUL  = เลเวล × ค่า (ADD = เลเวล + ค่า · DIV = เลเวล ÷ ค่า)
//   ATTACK MUL = ATK × ค่า · HP MUL = HP × ค่า
// ชื่อผลของสกิล = ชนิดในตาราง (skillType + buffFactorType) แปลเป็นป้ายภาษาไทย/อังกฤษ
// ====================================================

import type { AbilityGame, SkillGame } from './rangerGameCalc'
import { tr, trT } from '@/i18n/ui'

type Dict = Record<string, { th: string; en: string }>
/** ป้ายจากตาราง {th, en} → ภาษาปัจจุบัน (ภาษาอื่นแปลจากอังกฤษ) */
const lx = (o: { th: string; en: string } | undefined): string | undefined => (o ? trT(o) : undefined)

// ── ป้ายของค่าพลัง (buffFactorType) ──
const STAT: Dict = {
  ATK: { th: 'พลังโจมตี', en: 'ATK' },
  SP_ATK: { th: 'พลังเวทโจมตี', en: 'Magic ATK' },
  ATK_TOWER: { th: 'พลังโจมตีใส่ปราสาท', en: 'ATK vs Castle' },
  ATKSPD: { th: 'ความเร็วโจมตี', en: 'ATK Speed' },
  SPEED: { th: 'ความเร็วเคลื่อนที่', en: 'Move Speed' },
  HP: { th: 'พลังชีวิต', en: 'HP' },
  NORMAL_DEF: { th: 'พลังป้องกันกาย', en: 'Physical DEF' },
  SPECIAL_DEF: { th: 'พลังป้องกันเวท', en: 'Magic DEF' },
  SKILL_RESIST: { th: 'การต้านสกิล', en: 'Skill Resistance' },
  SKILL_AVOID_CHANCE: { th: 'อัตราหลบสกิล', en: 'Skill Evade Rate' },
  SKILL_CHANCE: { th: 'อัตราใช้สกิล', en: 'Skill Use Rate' },
  AVOID_CHANCE: { th: 'อัตราหลบหลีก', en: 'Evade Rate' },
  ANTI_AVOID_PROB: { th: 'อัตราความแม่นยำ', en: 'Hit Rate' },
  ANTI_AVOID: { th: 'อัตราความแม่นยำ', en: 'Hit Rate' },
  ANTI_SK_AVOID_PROB: { th: 'ความแม่นยำของสกิล', en: 'Skill Hit Rate' },
  ANTI_SKILL_AVOID: { th: 'ความแม่นยำของสกิล', en: 'Skill Hit Rate' },
  CRITICAL_CHANCE: { th: 'อัตราคริติคอล', en: 'Critical Rate' },
  CRITICAL_POWER: { th: 'ดาเมจคริติคอล', en: 'Critical Damage' },
  SKILLRANGE: { th: 'ระยะสกิล', en: 'Skill Range' },
  ATKRANGE: { th: 'ระยะโจมตี', en: 'ATK Range' },
  // 12.4.4 (Spec+ เกียร์ MHA) — libgame: CHANGE_SPLASH_ATK = รัศมีโจมตีพื้นที่ของการโจมตีปกติ
  //   HP_PER_DMG_NORMAL = ดาเมจเพิ่มของการโจมตีปกติ = HP ปัจจุบันของผู้ตี × ค่า (ไม่ผ่าน DEF)
  //   DEBUFF_PER_DMG_SKILL = ดาเมจสกิล × (1 + จำนวนดีบัฟบนเป้า × ค่า)
  CHANGE_SPLASH_ATK: { th: 'รัศมีโจมตีพื้นที่ (โจมตีปกติ)', en: 'Normal attack splash radius' },
  HP_PER_DMG_NORMAL: { th: 'ดาเมจเพิ่มตาม HP ปัจจุบัน (โจมตีปกติ)', en: 'Extra normal damage by current HP' },
  DEBUFF_PER_DMG_SKILL: { th: 'ดาเมจสกิลต่อดีบัฟบนเป้า', en: 'Skill damage per debuff on target' },
}
/** ค่าพลังที่เป็นตัวเลขตรง (ไม่ใช่ %) */
const FLAT_STATS = new Set(['NORMAL_DEF', 'SPECIAL_DEF'])

// ── ป้ายของชนิดสกิล (skillType) ──
const SKILL_TYPE: Dict = {
  DMG: { th: 'ความเสียหาย', en: 'Damage' },
  DOT: { th: 'ความเสียหาย (ต่อเนื่อง)', en: 'Damage (per sec)' },
  STUN: { th: 'สตัน', en: 'Stun' },
  KNOCKBACK: { th: 'กระแทกถอยหลัง', en: 'Knockback' },
  SILENCE: { th: 'ห้ามใช้สกิล', en: 'Silence' },
  HEAL: { th: 'ฟื้นฟู HP', en: 'Heal' },
  DOTHEAL: { th: 'ฟื้นฟู HP (ต่อเนื่อง)', en: 'HP Regen (per sec)' },
  UNBEAT: { th: 'บาเรียในพื้นที่', en: 'Area Shield' },
  CLEAN_UNBEAT: { th: 'ลบทักษะอมตะของศัตรู', en: 'Cancel enemy invincibility' },
  CLEANING_UNBEAT: { th: 'ลบทักษะอมตะของศัตรู (ต่อเนื่อง)', en: 'Cancel enemy invincibility (continuous)' },
  CLEAN_ENEMY: { th: 'ลบบัฟของศัตรู', en: 'Cancel enemy buffs' },
  CLEANING_ENEMY: { th: 'ลบบัฟของศัตรู (ต่อเนื่อง)', en: 'Cancel enemy buffs (continuous)' },
  CLEAN_DOTHEAL: { th: 'ลบการฟื้นฟู HP ต่อเนื่อง', en: 'Cancel HP regen' },
  CLEANING_DOTHEAL: { th: 'ลบการฟื้นฟู HP ต่อเนื่อง (ต่อเนื่อง)', en: 'Cancel HP regen (continuous)' },
  CLEAN_ALLY: { th: 'ลบดีบัฟของพรรคพวก', en: "Remove allies' debuffs" },
  CLEANING_DEBUFF: { th: 'ลบดีบัฟของพรรคพวก (ต่อเนื่อง)', en: "Remove allies' debuffs (continuous)" },
  CLEAN_POISON: { th: 'ลบความเสียหายต่อเนื่อง', en: 'Cancel damage over time' },
  CLEANING_POISON: { th: 'ลบความเสียหายต่อเนื่อง (ต่อเนื่อง)', en: 'Cancel damage over time (continuous)' },
  CLEANING_SUMMON: { th: 'ต้านสกิลอัญเชิญของศัตรู', en: 'Resist enemy summons' },
  CURSE_DEBUFF: { th: 'ทำให้สกิลลบดีบัฟใช้ไม่ได้', en: 'Nullify debuff-canceling' },
  MIRROR_PHY: { th: 'สะท้อนดาเมจสกิล (กายภาพ)', en: 'Reflect skill damage (physical)' },
  MIRROR_MAG: { th: 'สะท้อนดาเมจสกิล (เวท)', en: 'Reflect skill damage (magic)' },
  TEMPT: { th: 'ทำให้ศัตรูหลงเสน่ห์', en: 'Charm' },
  FEAR: { th: 'ทำให้ศัตรูหวาดกลัว', en: 'Fear' },
  BUBBLE: { th: 'ทำให้ศัตรูลอยขึ้นด้วยฟองสบู่', en: 'Bubble float' },
  POLYMORPH: { th: 'เปลี่ยนร่างศัตรู', en: 'Polymorph' },
  SCALE: { th: 'เปลี่ยนขนาดศัตรู', en: 'Resize enemies' },
  SUMMON: { th: 'อัญเชิญ', en: 'Summon' },
  SUMMON_ENEMY: { th: 'เปลี่ยนศัตรูเป็นพรรคพวก', en: 'Turn enemies into allies' },
  SKILL_RESET: { th: 'รีเซ็ตคูลดาวน์สกิลพรรคพวก', en: "Reset allies' skill cooldown" },
  MOVE_ENEMY1: { th: 'ดึงศัตรูมารวมกัน', en: 'Pull enemies together' },
  MOVE_ENEMY2: { th: 'ผลักศัตรูไปด้านหลัง', en: 'Push enemies back' },
  MOVE_ATTACK: { th: 'พุ่งเข้าโจมตี', en: 'Dash attack' },
  CHANGE_ENEMY: { th: 'สลับตำแหน่งกับศัตรู', en: 'Swap with enemy' },
  CHANGE_ALLY: { th: 'สลับตำแหน่งกับพรรคพวก', en: 'Swap with ally' },
  THROW_ALLY: { th: 'ส่งพรรคพวกไปด้านหน้า', en: 'Launch ally forward' },
}
const ELEMENT: Dict = {
  FIRE: { th: 'ไฟ', en: 'Fire' }, WATER: { th: 'น้ำ', en: 'Water' }, TREE: { th: 'ไม้', en: 'Wood' },
  LIGHT: { th: 'แสง', en: 'Light' }, DARK: { th: 'มืด', en: 'Dark' }, NONE: { th: 'ไร้ธาตุ', en: 'None' },
}

/** ชื่อค่าพลัง (buffFactorType) ในภาษาปัจจุบัน — ไม่รู้จัก = undefined */
export const statLabel = (code: string): string | undefined => lx(STAT[code])

/** ชื่อผลของสกิล (หลัก/ย่อย) จากชนิดในตาราง */
export function skillEffectLabel(s: SkillGame, lang: string): string {
  if (s.skillType === 'BUFF' || s.skillType === 'DEBUFF') {
    if (s.buffFactorType === 'CHANGE_SPLASH') return tr('เปลี่ยนการโจมตีปกติเป็นโจมตีพื้นที่', 'Normal attacks become area attacks')
    if (s.buffFactorType === 'VAMPIRE') return tr('ฟื้นฟู HP ตาม ATK', 'Recover HP by ATK')
    const stat = lx(STAT[s.buffFactorType]) ?? s.buffFactorType
    if (s.skillType === 'BUFF') return tr(`เพิ่ม${stat}`, `${stat} Up`)
    return tr(`ลด${stat}ศัตรู`, `Enemy ${stat} Down`)
  }
  const ch = s.skillType.match(/^CHANGE_([A-Z]+)_([A-Z]+)$/)
  if (ch && ELEMENT[ch[1]]) {
    const a = lx(ELEMENT[ch[1]])!, b = lx(ELEMENT[ch[2]]) ?? ch[2]
    return tr(`เปลี่ยนธาตุศัตรู ${a} → ${b}`, `Enemy element ${a} → ${b}`)
  }
  return lx(SKILL_TYPE[s.skillType]) ?? s.skillType
}

// ── ค่าตามชนิด (FIXED / GRADE / LEVEL) ──
export function resolveFactor(type: string, apply: string | undefined, f: number, grade: number, level: number): number | null {
  switch (type) {
    case 'FIXED': return f
    case 'GRADE':
      if (apply === 'SUB') return grade - f
      if (apply === 'MUL') return grade * f
      return grade + f
    case 'LEVEL':
      if (apply === 'ADD') return level + f
      if (apply === 'DIV') return f ? level / f : null
      return level * f
    default: return null
  }
}

const num = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : `${+v.toFixed(2)}`)
const pctOf = (v: number) => `${+(v * 100).toFixed(1)}%`
const signed = (v: number, s: string) => `${v >= 0 ? '+' : '−'}${s}`

/** ชนิดสกิลที่ factor = โอกาส และ buffFactor = จำนวนเป้าสูงสุด */
const CHANCE_COUNT = new Set(['BUBBLE', 'FEAR', 'SKILL_RESET'])
/** ชนิดที่ buffFactor = จำนวนเป้า */
const COUNT_TYPES = new Set(['TEMPT', 'SUMMON_ENEMY', 'BUBBLE', 'FEAR', 'SKILL_RESET', 'SUMMON'])

export interface SkillEffectRow {
  code: string
  label: string
  /** ค่าสัมประสิทธิ์ ('' = ไม่มีตัวเลข) */
  value: string
  /** ระยะเวลา (วินาที) — null = ทันที/ไม่มี */
  duration: number | null
  range: number
  eventStage: boolean
  guardian: boolean
  /** มีผลกับเรนเจอร์ไซส์ยักษ์ไหม (skill.affectColossus · ไม่มีค่า = มีผล) */
  colossus: boolean
  /** โดนเฉพาะหน่วยบิน (skillTargetConditionType AIR) */
  airOnly: boolean
}

function effectValue(s: SkillGame, grade: number, level: number, lang: string): string {
  if (s.factorType === 'ATTACK') return `ATK × ${pctOf(s.factor)}`
  if (s.factorType === 'HP') return `HP × ${pctOf(s.factor)}`
  const v = resolveFactor(s.factorType, s.factorApplyType, s.factor, grade, level)
  const parts: string[] = []
  if (CHANCE_COUNT.has(s.skillType) && s.factor > 0) parts.push(tr(`โอกาส ${pctOf(s.factor)}`, `${pctOf(s.factor)} chance`))
  else if (v != null && (s.skillType === 'BUFF' || s.skillType === 'DEBUFF')) {
    if (s.buffFactorType === 'CHANGE_SPLASH') parts.push(tr(`รัศมี ${num(v)}`, `radius ${num(v)}`))
    else if (FLAT_STATS.has(s.buffFactorType)) parts.push(signed(s.skillType === 'BUFF' ? v : -v, num(Math.abs(v))))
    else parts.push(signed(s.skillType === 'BUFF' ? v : -v, pctOf(Math.abs(v))))
  } else if (v != null && v !== 0) parts.push(num(v))
  if (COUNT_TYPES.has(s.skillType) && s.buffFactor > 0) parts.push(tr(`สูงสุด ${num(s.buffFactor)} ตัว`, `max ${num(s.buffFactor)}`))
  return parts.join(' · ')
}

/** แถวผลของสกิล: สกิลหลัก (ถ้ามีผลของตัวเอง) + สกิลย่อยทุกตัว */
export function skillEffectRows(skill: SkillGame, grade: number, level: number, lang: string): SkillEffectRow[] {
  const rows = [skill, ...(skill.subs ?? [])]
  return rows.map(s => {
    const d = s.subFactorType && s.subFactorType !== 'NONE'
      ? resolveFactor(s.subFactorType, s.subFactorApplyType, s.subFactor, grade, level)
      : null
    return {
      code: s.code,
      label: skillEffectLabel(s, lang),
      value: effectValue(s, grade, level, lang),
      duration: d != null && d > 0 ? +d.toFixed(2) : null,
      range: s.range,
      eventStage: !!s.affectEventStage,
      guardian: !!s.affectGuardian,
      colossus: s.affectColossus !== 0,
      airOnly: !!s.airOnly,
    }
  })
}

/** เป้าหมายของสกิล (skill.targetType) */
export function targetLabel(s: SkillGame, lang: string): string {
  if (s.targetType === 'SELF') return tr('ตนเอง', 'Self')
  if (s.targetType === 'RSEARCH') return tr(`ศัตรูด้านหลัง (×${s.rsearchRatio ?? 1})`, `Rear enemy (×${s.rsearchRatio ?? 1})`)
  return tr('ศัตรูด้านหน้า', 'Front enemy')
}

// ── ความสามารถ ──
const WHEN: Dict = {
  BATTLE: { th: 'ระหว่างการต่อสู้', en: 'During battle' },
  INSTANT: { th: 'เมื่อออกสนาม / ขณะอยู่ในสนามรบ', en: 'On deploy / in battle' },
  DIE: { th: 'เมื่อเรนเจอร์ตาย', en: 'When defeated' },
  NONE: { th: 'ติดตัวตลอดการต่อสู้', en: 'Passive' },
}
const ON: Dict = {
  ALL: { th: 'ทุกโหมดเกม', en: 'All modes' },
  ADVENT: { th: 'สเตจแอดเวนต์', en: 'Advent stages' },
  PVP: { th: 'PVP เท่านั้น', en: 'PVP only' },
}
const CATEGORY: Dict = {
  STR: { th: 'พลัง', en: 'Strength' }, AGI: { th: 'ว่องไว', en: 'Agility' }, INT: { th: 'ปัญญา', en: 'Intelligence' },
  ALL: { th: 'ทุกสาย', en: 'All' },
}
const ACTION: Dict = {
  STRIKE_KBACK: { th: 'โจมตีกระแทกถอยหลัง', en: 'Knockback strike' },
  STRIKE_KILL: { th: 'โจมตีสังหารทันที', en: 'Instant-kill strike' },
  STRIKE_STUN: { th: 'โจมตีสตัน', en: 'Stun strike' },
  STRIKE_SILENCE: { th: 'โจมตีห้ามใช้สกิล', en: 'Silence strike' },
  STRIKE_SHIELD: { th: 'โจมตีทำลายบาเรีย', en: 'Shield-break strike' },
  CLONE: { th: 'สร้างร่างโคลน', en: 'Clone' },
  MINERAL_ADD: { th: 'เพิ่มแร่ธาตุ', en: 'Mineral bonus' },
  MINERAL_TIME: { th: 'เร่งการเพิ่มแร่ธาตุ', en: 'Mineral speed' },
  MIN_THIEF: { th: 'ขโมยแร่ธาตุ', en: 'Mineral steal' },
  GUTS: { th: 'อึด (ยืนหยัดต่อ)', en: 'Persistence' },
  REVIVE: { th: 'คืนชีพ', en: 'Revive' },
  INSTANT_MISSILE: { th: 'ยิงมิสไซล์', en: 'Missile' },
  MISSILE_DAMAGE: { th: 'เพิ่มดาเมจมิสไซล์', en: 'Missile damage' },
  MISSILE_TIME: { th: 'ลดคูลดาวน์มิสไซล์', en: 'Missile cooldown' },
  FREEZE_COOLTIME: { th: 'หยุดคูลดาวน์ศัตรู', en: 'Freeze cooldown' },
  UNIT_COOLTIME: { th: 'ลดเวลาผลิตเรนเจอร์', en: 'Ranger cooldown' },
  SKILL_COOLTIME: { th: 'ลดคูลดาวน์สกิล', en: 'Skill cooldown' },
  COPY_ALLY: { th: 'โคลนนิ่งพรรคพวก', en: 'Ally Clone' },
  HIDE: { th: 'ซ่อนตัว', en: 'Hide' },
  BLOODLUST: { th: 'กระหายเลือด', en: 'Bloodlust' },
  // 12.4.4 — ทำซ้ำทุก subBuffFactor วินาทีหลังออกสนาม
  R_MINERAL_ADD: { th: 'ศัตรูใช้แร่ธาตุเพิ่มขึ้น (ซ้ำ)', en: 'Enemy Mineral cost up (repeating)' },
  R_FREEZE_COOLTIME: { th: 'หยุดคูลดาวน์ศัตรู (ซ้ำ)', en: 'Freeze enemy cooldown (repeating)' },
  TIME_STACK: { th: 'เพิ่มค่าสถานะต่อเนื่องตามเวลา', en: 'Stat increase over time' },
}
const APTITUDE: Dict = {
  FLIGHT: { th: 'บินได้', en: 'Flying' },
  ANTI_FLIGHT: { th: 'โจมตีหน่วยบินได้', en: 'Hits flying units' },
  BARRIER: { th: 'บาเรียทักษะ (ลดดาเมจสกิล)', en: 'Skill barrier (reduces skill damage)' },
  LAST_BURN: { th: 'ใช้ทักษะเมื่อถูกกำจัด', en: 'Uses a skill when defeated' },
  MINERAL_BACK: { th: 'คืนแร่ธาตุเมื่อถูกกำจัด', en: 'Refunds Mineral when defeated' },
  PASS_SKILLRES: { th: 'เจาะการต้านสกิล', en: 'Pierce Skill Resistance' },
  PASS_DEFENSE: { th: 'เจาะพลังป้องกัน', en: 'Pierce DEF' },
  PASS_UNBEATABLE: { th: 'เจาะการอมตะ', en: 'Pierce invincibility' },
  WATER_GHOST: { th: 'ร่างวิญญาณ', en: 'Ghost body' },
  GHOST: { th: 'ร่างวิญญาณ', en: 'Ghost body' },
  BLANK_HAND: { th: 'มือเปล่า', en: 'Empty hand' },
  TOWER: { th: 'ปราสาท', en: 'Castle' },
  COLOSSUS: { th: 'ไซส์ยักษ์', en: 'Super Giant' },
}
/** ANTI_xxx = ไม่รับผลนั้น */
const ANTI: Dict = {
  TEMPO: { th: 'หยุดชั่วคราว', en: 'Tempo stop' }, DOT: { th: 'ความเสียหายต่อเนื่อง', en: 'Damage over time' },
  BLIND: { th: 'ตาบอด', en: 'Blind' }, DEATH: { th: 'สังหารทันที', en: 'Instant death' }, STUN: { th: 'สตัน', en: 'Stun' },
  ICE: { th: 'ไอเทมน้ำแข็ง', en: 'Ice item' }, POLYMORPH: { th: 'เปลี่ยนร่าง', en: 'Polymorph' }, TORNADO: { th: 'ไอเทมทอร์นาโด', en: 'Tornado item' },
  TEMPT: { th: 'หลงเสน่ห์', en: 'Charm' }, FREEZE: { th: 'หยุดศัตรูออกปฏิบัติการชั่วคราว', en: 'Deploy freeze' },
  SILENCE: { th: 'ห้ามใช้สกิล', en: 'Silence' }, METEOR: { th: 'ไอเทมอุกกาบาต', en: 'Meteor item' },
  MIRROR_DAMAGE: { th: 'ดาเมจสะท้อน', en: 'Reflected damage' }, MIN_ADD: { th: 'ขโมยแร่ธาตุ', en: 'Mineral steal' },
}

export interface AbilityRow {
  chance: string
  when: string
  mode: string
  condition: string
  effect: string
  /** มีผลกับเรนเจอร์ไซส์ยักษ์ไหม (ability.affectColossus) */
  colossus: boolean
}

function conditionLabel(type: string, value: string, lang: string): string | null {
  if (!type || type === 'NONE') return null
  const v = (value || '').toUpperCase()
  if (type === 'CATEGORY') {
    if (v === 'NONE') return null
    return `${tr('สาย', 'Category')}: ${lx(CATEGORY[v]) ?? value}`
  }
  if (type === 'ELEMENT') return `${tr('ธาตุ', 'Element')}: ${lx(ELEMENT[v]) ?? value}`
  if (type === 'SKILLTYPE') return `${tr('ทักษะ', 'Skill')}: ${lx(SKILL_TYPE[v]) ?? value}`
  if (type === 'APTITUDETYPE') return `${tr('เป้าหมาย', 'Target')}: ${lx(APTITUDE[v]) ?? value}`
  if (type === 'HP_SELF') return tr('ตาม HP ของตัวเอง', 'Own HP')
  return `${type}: ${value}`
}

/** ชื่อค่าพลังของพรสวรรค์ (buffFactorType ของ ab_tlt_*) */
export const TALENT_STAT: Record<string, [string, string]> = {
  DMG_SKILL: ['ความเสียหายทักษะ', 'Skill damage'], DMG_NORMAL: ['ความเสียหายโจมตีปกติ', 'Normal attack damage'],
  HEAL: ['ฟื้นฟู HP', 'Heal'], ALL_SKILL_COOLDOWN: ['ลดคูลดาวน์ทักษะ', 'Skill cooldown'], SKILL_IGNORE: ['ยกเลิกทักษะ', 'Skill cancel'],
  STUN_TIME: ['เวลาชะงัก', 'Stun time'], DEBUFF_TIME: ['เวลาดีบัฟ', 'Debuff time'], PASS_PHY_DEF: ['ไม่สนใจพลังป้องกันกายภาพ', 'Ignore Physical DEF'],
  PASS_MAG_DEF: ['ไม่สนใจพลังป้องกันเวท', 'Ignore Magic DEF'], SUMMON_TIME: ['เวลาอัญเชิญ', 'Summon time'], TEMP_COUNT: ['จำนวนครั้ง', 'Count'],
}
const TALENT_TIME = new Set(['STUN_TIME', 'DEBUFF_TIME', 'SUMMON_TIME'])

/** ความหมายของค่าหนึ่งฟิลด์ในความสามารถ (ใช้กับหน้า Update History) — ตรรกะเดียวกับ abilityEffect ด้านล่าง
 *  unit: pct = ค่า × 100 เป็น % · sec = วินาที · num = ตัวเลขตรงๆ · null = ไม่รู้ความหมาย (ไม่เดา) */
export function abilityFieldMeaning(a: AbilityGame, field: string): { label: string; unit: 'pct' | 'sec' | 'num' } | null {
  const M = (th: string, en: string, unit: 'pct' | 'sec' | 'num') => ({ label: tr(th, en), unit })
  if (field === 'activeProbability' || field === 'probability') return M('โอกาสแสดงผล', 'Activation chance', 'pct')
  const stat = STAT[a.buffFactorType] ? lx(STAT[a.buffFactorType])! : null
  if (a.actionType === 'TIME_STACK' && stat) {
    if (field === 'buffFactor') return M(`${stat} ที่เพิ่มต่อรอบ`, `${stat} per step`, 'pct')
    if (field === 'subBuffFactor') return M('เพิ่มทุก ๆ (วินาทีของการรบ)', 'Every (seconds of battle)', 'sec')
  }
  if (a.buffFactorType === 'CHANGE_SPLASH_ATK' && field === 'buffFactor') return M('รัศมีโจมตีพื้นที่', 'Area attack radius', 'num')
  if (a.buffFactorType === 'HP_PER_DMG_NORMAL' && field === 'buffFactor') return M('ดาเมจเพิ่มตาม HP ปัจจุบัน', 'Extra damage from current HP', 'pct')
  if (a.actionType === 'R_MINERAL_ADD' || a.actionType === 'R_FREEZE_COOLTIME') {
    const name = lx(ACTION[a.actionType])!
    if (field === 'buffFactor') return a.actionType === 'R_MINERAL_ADD' ? M(`${name} (จำนวน)`, `${name} (amount)`, 'num') : M(`${name} (ระยะเวลา)`, `${name} (duration)`, 'sec')
    if (field === 'subBuffFactor') return M('แสดงผลทุก ๆ', 'Repeats every', 'sec')
  }
  if (stat && a.buffFactorType !== 'NONE') {
    if (field === 'buffFactor') return M(`เพิ่ม${stat}`, `${stat} bonus`, FLAT_STATS.has(a.buffFactorType) ? 'num' : 'pct')
    if (field === 'subBuffFactor') return M('ระยะเวลาบัฟ', 'Buff duration', 'sec')
  }
  if (a.factorType === 'HP' && a.factorApplyType === 'MUL' && field === 'buffFactor') return M('HP ตอนคืนชีพ', 'HP on revive', 'pct')
  if (a.actionType === 'GUTS' && field === 'buffFactor') return M(`${lx(ACTION.GUTS)} (ระยะเวลา)`, `${lx(ACTION.GUTS)} (duration)`, 'sec')
  if (a.aptitudeType === 'BARRIER') {
    if (field === 'buffFactor') return M('บาเรียลดดาเมจ', 'Barrier damage reduction', 'pct')
    if (field === 'subBuffFactor') return M('คูลดาวน์ (เวลาสร้างบาเรียใหม่)', 'Cooldown (barrier comes back after)', 'sec')
  }
  if (a.aptitudeType === 'MINERAL_BACK' && field === 'buffFactor') return M('คืนแร่ธาตุ', 'Mineral refund', 'pct')
  // ด้านล่าง: ตรวจกับข้อความในเกมแล้ว (เช่น 10 = "+1,000%", 0.3 = "ฟื้นฟู 30%", 7 = "7 วินาที")
  if (field === 'buffFactor') {
    if (a.actionType === 'STRIKE_SHIELD') return M('บาเรียที่ทำลายไม่ได้ (ระยะเวลา)', 'Unbreakable barrier (duration)', 'sec')
    if (a.actionType === 'MINERAL_ADD') return M('ค่าแร่ธาตุที่เพิ่มให้เรนเจอร์ศัตรู', "Mineral cost added to an enemy ranger", 'num')
    if (a.actionType === 'MINERAL_TIME') return M('ลดความเร็วผลิตแร่ธาตุของศัตรู (ต่อเรนเจอร์ 1 ตัว)', 'Enemy mineral production slowed (per ranger)', 'pct')
    if (a.actionType === 'UNIT_COOLTIME') return M('ลดความเร็วสร้างเรนเจอร์ของศัตรู (ต่อเรนเจอร์ 1 ตัว)', 'Enemy ranger production slowed (per ranger)', 'pct')
    if (a.aptitudeType.startsWith('TLT_')) {
      const t = TALENT_STAT[a.buffFactorType]
      if (t) return { label: tr(t[0], t[1]), unit: TALENT_TIME.has(a.buffFactorType) ? 'sec' : a.buffFactorType === 'TEMP_COUNT' ? 'num' : 'pct' }
      if (a.aptitudeType === 'TLT_SKILLATTACK_KILL') return M('ฟื้นฟู HP เมื่อเอาชนะศัตรูด้วยทักษะ', 'HP healed on skill kill', 'pct')
      if (a.aptitudeType === 'TLT_SKILLATTACK_SILENCE') return M('ดาเมจทักษะเพิ่มต่อศัตรูที่ติดใบ้', 'Extra skill damage vs silenced enemies', 'pct')
    }
  }
  return null
}

/** ผลของความสามารถเป็นประโยคเดียว (ใช้ในป๊อปอัปเรนเจอร์ และสรุปก่อน/หลังในหน้า Update History) */
export function abilityEffectText(a: AbilityGame, lang: string): string { return abilityEffect(a, lang) }

function abilityEffect(a: AbilityGame, lang: string): string {
  const anti = a.aptitudeType.match(/^ANTI_(.+)$/)
  if (anti && ANTI[anti[1]]) return tr(`ไม่รับผล ${lx(ANTI[anti[1]])}`, `Immune to ${lx(ANTI[anti[1]])}`)
  if (a.actionType === 'TIME_STACK' && STAT[a.buffFactorType]) {
    // libgame 0xc969a8: โบนัส = floor(เวลาการรบ ÷ subBuffFactor) × buffFactor (ไม่มีเพดาน · ค่าตั้งต้นก่อนคูณตามโหมด)
    const stat = lx(STAT[a.buffFactorType])!
    return tr(`${stat} +${pctOf(a.buffFactor)} ทุก ${num(a.subBuffFactor)} วินาทีของการรบ`, `${stat} +${pctOf(a.buffFactor)} every ${num(a.subBuffFactor)}s of battle`)
  }
  if (a.buffFactorType === 'CHANGE_SPLASH_ATK') return tr(`เปลี่ยนการโจมตีปกติเป็นโจมตีพื้นที่ (รัศมี ${num(a.buffFactor)})`, `Normal attacks become area attacks (radius ${num(a.buffFactor)})`)
  if (a.buffFactorType === 'HP_PER_DMG_NORMAL') return tr(`โจมตีปกติสร้างดาเมจเพิ่ม = HP ปัจจุบัน × ${pctOf(a.buffFactor)} (ไม่ผ่าน DEF)`, `Normal attacks deal extra damage = current HP × ${pctOf(a.buffFactor)} (ignores DEF)`)
  if (a.actionType === 'R_MINERAL_ADD' || a.actionType === 'R_FREEZE_COOLTIME') {
    const name = lx(ACTION[a.actionType])!
    const v = a.actionType === 'R_MINERAL_ADD' ? `+${num(a.buffFactor)}` : (tr(`${num(a.buffFactor)} วินาที`, `${num(a.buffFactor)}s`))
    return tr(`${name} ${v} · ทุก ${num(a.subBuffFactor)} วินาที`, `${name} ${v} · every ${num(a.subBuffFactor)}s`)
  }
  if (a.buffFactorType && a.buffFactorType !== 'NONE' && STAT[a.buffFactorType]) {
    const stat = lx(STAT[a.buffFactorType])!
    const v = FLAT_STATS.has(a.buffFactorType) ? num(a.buffFactor) : pctOf(a.buffFactor)
    return tr(`เพิ่ม${stat} +${v}`, `${stat} +${v}`)
  }
  // REVIVE: factor HP MUL — คืนชีพด้วย HP × buffFactor
  if (a.factorType === 'HP' && a.factorApplyType === 'MUL') {
    const base = lx(ACTION[a.actionType]) ?? 'HP'
    return tr(`${base} (ด้วย HP ${pctOf(a.buffFactor)})`, `${base} (HP ${pctOf(a.buffFactor)})`)
  }
  if (a.actionType === 'GUTS' && a.buffFactor) return `${lx(ACTION.GUTS)} ${num(a.buffFactor)}${tr(' วินาที', 's')}`
  const name = (a.actionType && a.actionType !== 'NONE' ? lx(ACTION[a.actionType]) : undefined)
    ?? (a.aptitudeType && a.aptitudeType !== 'NONE' ? lx(APTITUDE[a.aptitudeType]) : undefined)
  const parts: string[] = []
  if (name) parts.push(name)
  if (a.aptitudeType === 'BARRIER' && a.buffFactor) parts.push(tr(`ลดดาเมจ ${pctOf(a.buffFactor)} · คูลดาวน์ ${num(a.subBuffFactor)} วินาที`, `${pctOf(a.buffFactor)} less damage · ${num(a.subBuffFactor)}s cooldown`))
  else if (a.aptitudeType === 'MINERAL_BACK' && a.buffFactor) parts.push(tr(`คืน ${pctOf(a.buffFactor)}`, `${pctOf(a.buffFactor)} back`))
  // ชนิดอื่น: ความหมายของ buffFactor ต่างกันไป (จำนวน/วินาที/สัดส่วน) — ไม่เดาหน่วย แสดงเฉพาะชื่อผล
  return parts.join(' · ') || '—'
}

/** แถวของความสามารถ: ตัวหลัก + ความสามารถย่อยที่มีผลของตัวเอง */
export function abilityRows(a: AbilityGame, lang: string): AbilityRow[] {
  const make = (x: AbilityGame): AbilityRow => {
    const conds = [conditionLabel(x.cond1Type, x.cond1Value, lang), conditionLabel(x.cond2Type, x.cond2Value, lang)].filter(Boolean)
    return {
      chance: pctOf(x.probability),
      when: lx(WHEN[x.activeWhenType]) ?? x.activeWhenType,
      mode: lx(ON[x.activeOnType]) ?? x.activeOnType,
      condition: conds.length ? conds.join(' · ') : (tr('ไม่มีเงื่อนไขเฉพาะ', 'None')),
      effect: abilityEffect(x, lang),
      colossus: x.affectColossus !== 0,
    }
  }
  const subs = (a.subs ?? []).filter(x => abilityEffect(x, lang) !== '—')
  const main = make(a)
  if (!subs.length) return [main]
  // ตัวหลักไม่มีผลของตัวเอง → แสดงเฉพาะผลย่อย (โอกาส/จังหวะของตัวหลัก)
  const rows = subs.map(x => ({ ...make(x), chance: main.chance, when: main.when, mode: main.mode }))
  return main.effect !== '—' ? [main, ...rows] : rows
}
