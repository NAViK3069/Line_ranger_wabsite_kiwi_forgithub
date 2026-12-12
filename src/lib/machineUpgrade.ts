// ====================================================
// อัพเกรดปราสาท (หน้า "อัพเกรด" ในแล็บของเกม) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// ตารางเกม:
//   machine_upgrade               ค่าสถานะของแต่ละคอลัมน์ที่เลเวลรวม 1–594 (แถวละ 1 เลเวล)
//   player_unit_reinforce_detail  reinforceType × reinforceLevel → reinforceCost (เหรียญที่ใช้อัพเกรด "ไปถึง" เลเวลนั้น)
//   game_factor                   LUCKY_MISSILE_ALLY_HEAL_RATE · LUCKY_MISSILE_ENEMY_ENERGY_DRAIN_RATE
//   lang PROPERTIES / LABORATORY  ชื่อระดับ (UPGRADE_MAIN_LEVEL_LIMIT_*_NONUM) · คำอธิบายแต่ละหมวด
//
// กติกา (ตรวจกับบัญชีผู้เล่นจริงแล้ว):
//   • 6 ระดับ × 99 เลเวล: ปกติ · M · S · U · L · SL → เลเวลรวม = (ระดับ − 1) × 99 + เลเวลในระดับ
//   • แต่ละหมวดอัพแยกกัน · อัพเกินเลเวลผู้เล่น (สเกล 594 เดียวกัน) ไม่ได้
//   • เริ่มที่ (เลเวลแรกที่มีค่าใช้จ่าย − 1) · สูงสุด = เลเวลสุดท้ายในตารางค่าใช้จ่ายของหมวดนั้น
//   • เลเวล 100/199/298/397/496 ฟรี (เลเวลแรกของแต่ละระดับ)
// ====================================================

import { gameTable } from './gameData'
import { clean, texts, tmap, type TText } from './infinityTower'
import type { GameLang } from '@/i18n/langs'
import { uiText } from '@/i18n/server'

type Row = Record<string, unknown>
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)

export type MuTierKey = 'N' | 'M' | 'S' | 'U' | 'L' | 'SL'
export interface MuTier { k: MuTierKey; n: TText }
export interface MuCat {
  /** reinforceType ของเกม */
  t: string
  /** คอลัมน์ใน machine_upgrade */
  col: string
  /** เลเวลรวมตอนเริ่ม (ปลดล็อก) */
  start: number
  /** เลเวลรวมสูงสุดของหมวด */
  max: number
  /** cost[i] = เหรียญที่ใช้อัพจากเลเวล start+i → start+i+1 */
  cost: number[]
  /** val[i] = ค่าสถานะที่เลเวล start+i */
  val: number[]
  title: TText
  desc: TText
}
export interface MachineUpgradeData {
  per: number
  levels: number
  tiers: MuTier[]
  cats: MuCat[]
  /** ค่าคงที่ของลัคกี้มิสไซล์ 2/3 (game_factor) */
  factors: { heal: number | null; drain: number | null }
}

/** หมวดตามลำดับหน้าอัพเกรดในเกม → คอลัมน์ + คีย์ข้อความ [หัวข้อ, คำอธิบาย] */
const CATS: { t: string; col: string; k: [string, string] }[] = [
  { t: 'ENRG_PRDN', col: 'produceEnergy', k: ['UPGRADE_MAIN_PRODUCTION_RATE_DESC_TITLE', 'UPGRADE_MAIN_PRODUCTION_RATE_DESC_CONTENTS'] },
  { t: 'ENRG_LMT', col: 'maxEnergy', k: ['UPGRADE_MAIN_MAX_LIMIT_DESC_TITLE', 'UPGRADE_MAIN_MAX_LIMIT_DESC_CONTENTS'] },
  { t: 'ATCK', col: 'attack', k: ['UPGRADE_MAIN_MISSILE_POWER_DESC_TITLE', 'UPGRADE_MAIN_MISSILE_POWER_DESC_CONTENTS'] },
  { t: 'HP', col: 'hp', k: ['UPGRADE_MAIN_TOWER_HP_DESC_TITLE', 'UPGRADE_MAIN_TOWER_HP_DESC_CONTENTS'] },
  { t: 'ACQS_ENRG', col: 'acquireEnergy', k: ['UPGRADE_MAIN_MINERAL_GAINED_DESC_TITLE', 'UPGRADE_MAIN_MINERAL_GAINED_DESC_CONTENTS'] },
  { t: 'CHRG', col: 'chargeSpeed', k: ['UPGRADE_MAIN_RECHARGE_TIME_DESC_TITLE', 'UPGRADE_MAIN_RECHARGE_TIME_DESC_CONTENTS'] },
  { t: 'UNIT_ATCK', col: 'rangerAttack', k: ['UPGRADE_MAIN_RANGERS_ATTACK_DESC_TITLE', 'UPGRADE_MAIN_RANGERS_ATTACK_DESC_CONTENTS'] },
  { t: 'UNIT_HP', col: 'rangerHp', k: ['UPGRADE_MAIN_RANGERS_HP_DESC_TITLE', 'UPGRADE_MAIN_RANGERS_HP_DESC_CONTENTS'] },
  { t: 'DD_STR', col: 'dmg_str_rate', k: ['UPGRADE_MAIN_RECHARGE_STRENGTH_TYPE_DESC_TITLE', 'UPGRADE_MAIN_RECHARGE_STRENGTH_TYPE_DESC_CONTENTS'] },
  { t: 'IC_AGI', col: 'cri_dmg_agi_rate', k: ['UPGRADE_MAIN_RECHARGE_AGILITY_TYPE_TITLE', 'UPGRADE_MAIN_RECHARGE_AGILITY_TYPE_CONTENTS'] },
  { t: 'IMD_INT', col: 'magic_dmg_int_rate', k: ['UPGRADE_MAIN_RECHARGE_INTELLIGENCE_TYPE_TITLE', 'UPGRADE_MAIN_RECHARGE_INTELLIGENCE_TYPE_CONTENTS'] },
  { t: 'LCKY_CHANCE', col: 'lucky_chance_rate', k: ['UPGRADE_LUCKY_MISSILE_CHANCE_TIP_TITLE', 'UPGRADE_LUCKY_MISSILE_CHANCE_TIP_DESC'] },
  { t: 'LCKY_SALLY1', col: 'lucky_missile_abs_dmg_rate', k: ['UPGRACE_LUCKY_MISSILE_1_TIP_TITLE', 'UPGRACE_LUCKY_MISSILE_1_TIP_DESC'] },
  { t: 'LCKY_SALLY2', col: 'lucky_missile_ally_buff_sec', k: ['UPGRACE_LUCKY_MISSILE_2_TIP_TITLE', 'UPGRACE_LUCKY_MISSILE_2_TIP_DESC'] },
  { t: 'LCKY_SALLY3', col: 'lucky_missile_enemy_debuff_sec', k: ['UPGRACE_LUCKY_MISSILE_3_TIP_TITLE', 'UPGRACE_LUCKY_MISSILE_3_TIP_DESC'] },
  { t: 'TWR_RESIST', col: 'tower_resist_rate', k: ['UPGRADE_TOWER_RESISTANCE_TIP_TITLE', 'UPGRADE_TOWER_RESISTANCE_TIP_DESC'] },
  { t: 'SCND_LCKY_CHANCE', col: 'second_lucky_chance_rate', k: ['UPGRADE_ADDITIONAL_MISSILE_TIP_TITLE', 'UPGRADE_ADDITIONAL_MISSILE_TIP_DESC'] },
]

const TIER_KEYS: [MuTierKey, string | null][] = [
  ['N', null], ['M', 'MASTER'], ['S', 'SUPER_MASTER'], ['U', 'ULTRA_MASTER'], ['L', 'LEGEND'], ['SL', 'SUPER_LEGEND'],
]

/** ทศนิยมลอยของ sqlite (20.700000762939453) → 4 ตำแหน่ง */
const r4 = (v: number) => Math.round(v * 1e4) / 1e4

let cache: MachineUpgradeData | null = null

export function machineUpgradeData(): MachineUpgradeData {
  if (cache) return cache
  const rows = gameTable('machine_upgrade')
  if (!rows?.length) throw new Error('no machine_upgrade')
  const byLv = new Map<number, Row>(rows.map(r => [num(r.level), r]))
  const levels = Math.max(...byLv.keys())
  const per = 99

  const costs = new Map<string, Map<number, number>>()
  for (const r of gameTable('player_unit_reinforce_detail')) {
    const t = String(r.reinforceType ?? '')
    if (!costs.has(t)) costs.set(t, new Map())
    costs.get(t)!.set(num(r.reinforceLevel), num(r.reinforceCost))
  }

  // ข้อความ: PROPERTIES (lang_prop) ก่อน แล้วค่อย LABORATORY (lang_etc)
  const prop = texts('PROPERTIES'), lab = texts('LABORATORY')
  /** หัวข้อ: ตัดบรรทัด (ภาษาไทยต่อกันไม่เว้นวรรค) · คำอธิบาย (keepLines): เก็บการขึ้นบรรทัดแบบในเกมไว้เป็น \n */
  const pick = (key: string, keepLines = false): TText => {
    const lines = (s: string) => s.split(/\\n|\r?\n/).map(x => clean(x)).filter(Boolean)
    return tmap(l => {
      const v = prop[l][key] ?? lab[l][key] ?? ''
      if (!v) return l === 'en' || l === 'th' ? lines(prop.en[key] ?? lab.en[key] ?? '').join(keepLines ? '\n' : ' ') : ''
      return lines(v).join(keepLines ? '\n' : l === 'th' || l === 'zh' || l === 'ja' ? '' : ' ')
    })
  }
  /** "Master\nUser Level" → Master · "ผู้เล่นระดับ\nมาสเตอร์" → มาสเตอร์ */
  const tierName = (key: string, lang: GameLang) => {
    const s = (prop[lang][key] ?? lab[lang][key] ?? '').split(/\\n|\r?\n/)
    const line = lang === 'th' ? 1 : 0   // ไทยกลับลำดับ: "ผู้เล่นระดับ\nมาสเตอร์"
    return clean(s[line] ?? s[0] ?? '')
  }
  const tiers: MuTier[] = TIER_KEYS.map(([k, key]) => key
    ? { k, n: tmap(l => tierName(`UPGRADE_MAIN_LEVEL_LIMIT_${key}_NONUM`, l)) }
    : { k, n: uiText('ปกติ', 'Normal') })

  const cats: MuCat[] = []
  for (const c of CATS) {
    const cm = costs.get(c.t)
    if (!cm?.size || !(c.col in rows[0])) continue
    const lvs = [...cm.keys()].sort((a, b) => a - b)
    const max = Math.min(lvs.at(-1)!, levels)
    const firstPaid = lvs.find(l => (cm.get(l) ?? 0) > 0) ?? 2
    const start = firstPaid - 1
    const cost: number[] = [], val: number[] = []
    for (let l = start; l <= max; l++) {
      val.push(r4(num(byLv.get(l)?.[c.col])))
      if (l > start) cost.push(cm.get(l) ?? 0)
    }
    cats.push({ t: c.t, col: c.col, start, max, cost, val, title: pick(c.k[0]), desc: pick(c.k[1], true) })
  }

  const factor = (name: string) => {
    const r = gameTable('game_factor').find(f => String(f.factor ?? '').trim() === name)
    const v = r ? Number(r.val) : NaN
    return Number.isFinite(v) ? v : null
  }

  cache = { per, levels, tiers, cats, factors: { heal: factor('LUCKY_MISSILE_ALLY_HEAL_RATE'), drain: factor('LUCKY_MISSILE_ENEMY_ENERGY_DRAIN_RATE') } }
  return cache
}
