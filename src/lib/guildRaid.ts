// ====================================================
// Guild Raid (กิลด์เรด) + Event Raid (อีเวนต์เรด) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// กิลด์เรด: สมาชิกกิลด์ช่วยกันตีผู้พิทักษ์ (Guardian) ในเวลาจำกัด 60 วินาที/รอบ · พื้นที่ (ra01–ra08) เปลี่ยนทุกสัปดาห์
//   แต่ละพื้นที่มีผู้พิทักษ์ 2 ตัว · ล้มได้ = เลเวลผู้พิทักษ์ของกิลด์ขึ้น (รีเซ็ตทุกสัปดาห์) · ใช้ผู้พิทักษ์ใน PVP สัปดาห์ถัดไป
// อีเวนต์เรด: บอสคอลแลบ (ra99xx · g101–g129) ทุก 2 เดือน · กิลด์แข่งดาเมจรวม → รางวัลอันดับกิลด์
//
// ตารางเกม:
//   guild_raid_stage              ด่าน: พื้นที่ · ผู้พิทักษ์ (guardianCode) · ตัวคูณ ATK/DEF/HP ของด่าน · ฉาก · เวลาเปิด (นาที)
//                                 · EXP กิลด์เมื่อล้ม · รางวัลตีปิด (rewardLastAttack*)
//   guild_raid_stage_ai           ด่าน → productionLine ตามเงื่อนไข (START / FRONT / ENEMY_HP / TIME / SPECIAL)
//   guild_raid_stage_productline  ลูกน้องของผู้พิทักษ์ (u700xx · u91018-aron)
//   event_guild_raid_reward       รางวัลอันดับกิลด์ของอีเวนต์เรด (minValue = อันดับท้ายของช่วง · maxValue = อันดับแรก — ชื่อคอลัมน์สลับกัน)
//   unit / unit_reinforce_rate    ค่าพลังผู้พิทักษ์ทุกระดับดาว (unitCodeAfterEvolution) + ค่าที่เพิ่มต่อเลเวล
//   skill                         สกิล 1 / 2 / พาสซีฟของผู้พิทักษ์ (ชื่อ/คำอธิบาย = lang_unit SKILL)
//   game_factor GUILD_RAID_* / EVENT_GUILD_RAID_*   กติกา (เวลา · ครั้งต่อวัน · ตัวช่วย · รอบเปลี่ยนพื้นที่ ฯลฯ)
//   game_item raid_cnt0N / evt_raid_cnt0N / bst-2 / bst-4 / gbf-1 / gbf-2   ซื้อรอบเพิ่ม · บูสเตอร์ · บัฟกิลด์
//   ข้อความ: lang_area GUILD_RAID_AREA / GUILD_RAID_STAGE / EVENT_GUILD_RAID · lang_prop PROPERTIES GUILD_RAID_* · lang_guild GUILD
//
// ไม่อยู่ในไฟล์เกม (เซิร์ฟเวอร์ส่งมา): เลเวลผู้พิทักษ์ที่ใช้ในเรด (ขึ้นตามจำนวนที่ล้มในสัปดาห์) · รางวัลตามการมีส่วนร่วม
//   · ผลของเลเวลกิลด์ · วันของซีซั่นอีเวนต์เรด · อันดับดาเมจ
// คำนวณเอง (UI บอกผู้ใช้ว่าเป็นค่าคาดการณ์): พื้นที่ของสัปดาห์ = GUILD_RAID_AREA_START_POINT_DATETIME (GMT+9)
//   + GUILD_RAID_AREA_REFRESH_PERIOD_MINUTES × n → วนพื้นที่ ra01→ra08
// ซีซั่นอีเวนต์เรด ↔ ผู้พิทักษ์: ชื่อซีซั่น EVENT_GUILDRAID_<YYMM> เรียงตามเวลา = g101, g102, … ตามลำดับ
//   (ตรวจกับชื่อแล้ว: g101 Thor = Record of Ragnarok 2204 · g129 Tomura = My Hero Academia 2612)
// ====================================================

import { skillGame } from '@/lib/buildRangerStats'
import type { SkillGame } from '@/lib/rangerGameCalc'
import { gameTable } from './gameData'
import { clean, ctx, makeItem, pick, texts, unitDisplayName, type TItem, type TReward, type TText } from './infinityTower'
import { itemStars } from './specialStage'
import { stageWaves, type MainStageDetail } from './mainStage'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))

/** ค่าพลังของผู้พิทักษ์ 1 ระดับดาว — ค่าที่เลเวล L = base + per × (L − 1) (L ≤ maxLevel · สูตรเดียวกับยูนิตทั้งเกม) */
export interface GrGrade {
  grade: number
  unit: string
  maxLevel: number
  base: { hp: number; atk: number; satk: number; def: number; sdef: number }
  per: { hp: number; atk: number; satk: number; def: number; sdef: number }
  crit: number; critRatio: number; avoid: number; skillAvoid: number; skillResist: number
  antiAvoid: number; antiSkillAvoid: number
}
export interface GrSkill {
  code: string
  /** 1 = สกิล 1 · 2 = สกิล 2 · 3 = พาสซีฟ */
  slot: 1 | 2 | 3
  name: TText; desc: TText
  icon: string | null
  type: string
  probability: number | null
  /** วินาทีที่ใช้ครั้งแรก (skillDelayTime) */
  delay: number | null
  /** ค่าสกิลเต็มจากตาราง skill (แบบหน้ารายละเอียดเรนเจอร์) — ข้อมูลเก่าไม่มี */
  game?: SkillGame
}
export interface GrGuardian {
  code: string
  name: TText
  /** ประวัติ/คำโปรยของผู้พิทักษ์ (ข้อความเกม <code>_desc) */
  desc: TText
  element: string
  type: string
  size: string
  range: number; speed: number; atkDelay: number
  grades: GrGrade[]
  skills: GrSkill[]
}
export interface GrStage {
  code: string
  area: string
  guardian: string
  bg: string
  distance: number | null
  /** ตัวคูณของด่าน (ไฟล์เกม) — HP จริงในเรดขึ้นกับเลเวลผู้พิทักษ์ที่เซิร์ฟเวอร์กำหนด */
  mul: { atk: number; satk: number; def: number; sdef: number; hp: number }
  /** เวลาเปิดของด่าน (นาที) */
  raidTime: number | null
  /** EXP กิลด์เมื่อล้มผู้พิทักษ์ */
  exp: number | null
  lastAttack: TReward | null
  finish: TReward | null
  enemyCount: number
}
export interface GrArea { code: string; no: number; name: TText; stages: string[] }
export interface GrEventSeason { ym: string; name: TText; stage: string; guardian: string }
export interface GrCost { cur: 'RUBY' | 'GEM'; list: number[] }
export interface GrRankReward { from: number; to: number; rewards: TReward[] }
export interface GuildRaidIndex {
  areas: GrArea[]
  /** อีเวนต์เรด (เก่า → ใหม่) */
  events: GrEventSeason[]
  stages: Record<string, GrStage>
  guardians: Record<string, GrGuardian>
  eventRanking: GrRankReward[]
  /** ราคาซื้อรอบเพิ่มต่อวัน ครั้งที่ 1, 2, … · RUBY = ทับทิม · GEM = เพชร (สกุลเงินกิลด์ ni-15) */
  extraCost: GrCost
  eventExtraCost: GrCost
  /** รอบเปลี่ยนพื้นที่ (เวลาเกาหลี GMT+9) */
  rotation: { start: string; periodMin: number }
  items: Record<string, TItem>
  /** game_factor GUILD_RAID_* (ตัดคำนำหน้า) · EVENT_GUILD_RAID_* เก็บใน eventRules */
  rules: Record<string, number>
  eventRules: Record<string, number>
  /** ไอเทมบูสเตอร์/บัฟกิลด์ (bst-4 · bst-2 · gbf-1 · gbf-2) */
  boosts: { code: string; name: TText; desc: TText; value: number | null; hours: number | null }[]
  ui: Record<string, TText>
}

// ── ผู้พิทักษ์ ──
function guardianOf(code: string, units: Map<string, Row>, rates: Map<string, Row>, skills: Map<string, Row>, skTx: ReturnType<typeof texts>, unitTx: ReturnType<typeof texts>): GrGuardian | null {
  const first = units.get(code)
  if (!first) return null
  const grades: GrGrade[] = []
  const seen = new Set<string>()
  let cur: string = code
  while (cur && !seen.has(cur) && units.has(cur)) {
    seen.add(cur)
    const u = units.get(cur)!, r = rates.get(cur)
    const n = (row: Row | undefined, k: string) => num(row?.[k]) ?? 0
    grades.push({
      grade: n(u, 'grade') || grades.length + 1,
      unit: cur,
      maxLevel: n(u, 'maxLevel') || 1,
      base: { hp: n(u, 'initialHp'), atk: n(u, 'initialAttack'), satk: n(u, 'specialAttack'), def: n(u, 'defence'), sdef: n(u, 'specialDefence') },
      per: { hp: n(r, 'hpIncreaseAmount'), atk: n(r, 'attackIncreaseAmount'), satk: n(r, 'specialAttackDelta'), def: n(r, 'generalDefenceDelta'), sdef: n(r, 'specialDefenceDelta') },
      crit: n(u, 'criticalProbability'), critRatio: n(u, 'criticalRatio'), avoid: n(u, 'avoidProbability'),
      skillAvoid: n(u, 'skillAvoidProbability'), skillResist: n(u, 'skillResistance'),
      antiAvoid: n(u, 'antiAvoidProb'), antiSkillAvoid: n(u, 'antiSkillAvoidProb'),
    })
    cur = str(u.unitCodeAfterEvolution)
  }
  // ระดับดาวในตารางบางตัวเขียนซ้ำ (ไม่เรียง) — ใช้ลำดับในสายวิวัฒนาการแทน
  grades.forEach((g, i) => { g.grade = i + 1 })

  const out: GrSkill[] = []
  const add = (sk: string, slot: 1 | 2 | 3) => {
    const s = skills.get(sk)
    if (!sk || !s || out.some(x => x.code === sk)) return
    const icon = str(s.iconResourcePath)
    out.push({
      code: sk, slot,
      name: pick(skTx, str(s.nameCode) || `${sk}_nm`, sk),
      desc: pick(skTx, str(s.descriptionCode) || `${sk}_desc`),
      icon: icon ? `https://rangers.lerico.net/res/skill_icon/${icon}` : null,
      type: str(s.skillType),
      probability: num(s.probability),
      delay: num(s.skillDelayTime),
      game: skillGame(sk),
    })
  }
  add(str(first.skillCode), 1)
  add(str(first.skillCode2), 2)
  add(str(first.passiveSkillCode), 3)

  return {
    code,
    name: unitDisplayName(code, ctx()),
    desc: pick(unitTx, `${code}_desc`),
    element: str(first.unitElement) || 'none',
    type: str(first.unitCategoryType),
    size: str(first.unitSize),
    range: num(first.attackRange) ?? 0, speed: num(first.movingSpeed) ?? 0, atkDelay: num(first.attackDelay) ?? 0,
    grades,
    skills: out,
  }
}

// ── ดัชนี ──
export function guildRaidIndex(): GuildRaidIndex {
  const c = ctx()
  const items: Record<string, TItem> = {}
  const reward = (type: string, code: string, amount: number): TReward | null => {
    if (!type || type === 'NONE' || !code || !(amount > 0)) return null
    const key = `${type}:${code}`
    items[key] ??= makeItem(type, code, c)
    return { item: key, amount }
  }

  const rows = gameTable('guild_raid_stage')
  if (!rows.length) throw new Error('no guild_raid_stage')
  const units = c.units
  const rates = new Map(gameTable('unit_reinforce_rate').map(r => [str(r.unitCode), r]))
  const skills = new Map(gameTable('skill').map(r => [str(r.skillCode), r]))
  const skTx = texts('SKILL'), unitTx = texts('UNIT')
  const areaTx = texts('GUILD_RAID_AREA'), evTx = texts('EVENT_GUILD_RAID')

  // จำนวนลูกน้องต่อด่าน
  const lineCount = new Map<number, number>()
  for (const p of gameTable('guild_raid_stage_productline')) {
    const l = num(p.productionLine) ?? -1
    lineCount.set(l, (lineCount.get(l) ?? 0) + 1)
  }
  const enemyCount = new Map<string, number>()
  for (const a of gameTable('guild_raid_stage_ai')) {
    const s = str(a.stageCode)
    enemyCount.set(s, (enemyCount.get(s) ?? 0) + (lineCount.get(num(a.productionLine) ?? -1) ?? 0))
  }

  const stages: Record<string, GrStage> = {}
  const guardians: Record<string, GrGuardian> = {}
  for (const r of rows) {
    const code = str(r.stageCode), g = str(r.guardianCode)
    if (!code || !g) continue
    guardians[g] ??= guardianOf(g, units, rates, skills, skTx, unitTx)!
    if (!guardians[g]) { delete guardians[g]; continue }
    stages[code] = {
      code, area: str(r.areaCode), guardian: g, bg: str(r.bgResourceId),
      distance: num(r.distance),
      mul: {
        atk: num(r.guardianAttackMultiply) ?? 1, satk: num(r.guardianSpecialAttackMultiply) ?? 1,
        def: num(r.guardianDefenseMultiply) ?? 1, sdef: num(r.guardianSpecialDefenseMultiply) ?? 1,
        hp: num(r.guardianHpMultiply) ?? 1,
      },
      raidTime: num(r.raidTime),
      exp: num(r.rewardCompleteExp),
      lastAttack: reward(str(r.rewardLastAttackType), str(r.rewardLastAttackCode), 1),
      finish: reward(str(r.rewardFinishType), str(r.rewardFinishCode), 1),
      enemyCount: enemyCount.get(code) ?? 0,
    }
  }

  // พื้นที่กิลด์เรด (ra01–ra08) — ra99 = อีเวนต์เรด
  const byArea = new Map<string, string[]>()
  for (const s of Object.values(stages)) {
    if (!/^ra0\d$/.test(s.area)) continue
    if (!byArea.has(s.area)) byArea.set(s.area, [])
    byArea.get(s.area)!.push(s.code)
  }
  const areas: GrArea[] = [...byArea.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([code, list], i) => ({
    code, no: i + 1, name: pick(areaTx, `${code}_nm`, code), stages: list.sort(),
  }))

  // อีเวนต์เรด: ชื่อซีซั่นเรียงตามเวลา ↔ ด่าน ra99xx เรียงตามรหัส
  const evStages = Object.values(stages).filter(s => s.area === 'ra99').sort((a, b) => a.code.localeCompare(b.code))
  const yms = Object.keys(evTx.en).map(k => k.match(/^EVENT_GUILDRAID_(\d{4})$/)?.[1]).filter((x): x is string => !!x).sort()
  const events: GrEventSeason[] = evStages.slice(0, yms.length).map((s, i) => ({
    ym: yms[i], name: pick(evTx, `EVENT_GUILDRAID_${yms[i]}`, yms[i]), stage: s.code, guardian: s.guardian,
  }))

  // รางวัลอันดับกิลด์ของอีเวนต์เรด (ชุดล่าสุด)
  const rk = gameTable('event_guild_raid_reward')
  const lastSet = Math.max(0, ...rk.map(r => num(r.rewardData) ?? 0))
  const eventRanking: GrRankReward[] = rk.filter(r => (num(r.rewardData) ?? 0) === lastSet).map(r => {
    const rewards: TReward[] = []
    for (let k = 1; k <= 3; k++) {
      const rw = reward(str(r[`giftType${k}`]), str(r[`giftCode${k}`]), num(r[`giftAmount${k}`]) ?? 0)
      if (rw) rewards.push(rw)
    }
    const a = num(r.maxValue) ?? 0, b = num(r.minValue) ?? 0
    return { from: Math.min(a, b), to: Math.max(a, b), rewards }
  }).sort((a, b) => a.from - b.from)

  // ไอคอนที่ makeItem ไม่รู้จัก
  for (const it of Object.values(items)) {
    if (it.type === 'GEM') it.icon = { atlas: 'commonui', frame: 'pop_gift_icon_gem_coin.png' }
  }
  itemStars(items)

  // กติกา
  const rules: Record<string, number> = {}, eventRules: Record<string, number> = {}
  let start = '2022-09-19 10:00:00'
  for (const r of gameTable('game_factor')) {
    const k = str(r.factor).trim(), raw = str(r.val)
    if (k === 'GUILD_RAID_AREA_START_POINT_DATETIME') start = raw
    const v = Number(raw)
    if (!Number.isFinite(v)) continue
    if (k.startsWith('GUILD_RAID_')) rules[k.slice(11)] = v
    else if (k.startsWith('EVENT_GUILD_RAID_')) eventRules[k.slice(17)] = v
    else if (k === 'GUILD_LIMIT_LEVEL' || k === 'GUILD_JOIN_OR_CREATE_LEVEL') rules[k] = v
  }

  // ราคาซื้อรอบเพิ่ม + บูสเตอร์/บัฟกิลด์
  const itemRows = new Map(gameTable('game_item').map(r => [str(r.itemCode), r]))
  const costs = (prefix: string, steps: number): GrCost => {
    const rs = Array.from({ length: steps }, (_, i) => itemRows.get(`${prefix}${i + 1}`)).filter((r): r is Row => !!r)
    const ruby = rs.some(r => (num(r.neededRuby) ?? 0) > 0)
    return { cur: ruby ? 'RUBY' : 'GEM', list: rs.map(r => num(ruby ? r.neededRuby : r.neededGem) ?? 0).filter(v => v > 0) }
  }
  const extraCost = costs('raid_cnt0', rules.ADMISSION_INC_ITEM_MAX_STEP ?? 5)
  const eventExtraCost = costs('evt_raid_cnt0', eventRules.ADMISSION_INC_ITEM_MAX_STEP ?? 3)
  const itemTx = texts('ITEM')
  const boosts = ['bst-4', 'bst-2', 'gbf-1', 'gbf-2'].filter(k => itemRows.has(k)).map(k => {
    const row = itemRows.get(k)!
    return {
      code: k, name: pick(itemTx, `${k}_nm`, k), desc: pick(itemTx, `${k}_desc`),
      value: num(row.effectAmount), hours: num(row.subEffectAmount),
    }
  })

  // ข้อความเกม
  const ui: Record<string, TText> = {}
  const put = (t: ReturnType<typeof texts>, k: string) => {
    const en = clean(t.en[k] ?? ''), th = clean(t.th[k] || t.en[k] || '')
    if (en || th) ui[k] = { en, th }
  }
  const prop = texts('PROPERTIES'), guild = texts('GUILD'), mission = texts('MISSION')
  for (const k of Object.keys(prop.en)) {
    if (/^(GUILD_RAID_|TUTORIAL_GUILD_RAID_|HOME_MENU_GUILD_RAID$|EVENT_TITLE_EVENT_GUILD_RAID$|GUILD_GUARDIAN_|BALANCE_ABOUT_GUILD_RAID_COIN|REWARD_BOX_NOREWARD_GUILD_RAID$|REWARDBOX_GUILDRAID_INFO_(TITLE|MSG)$|PVP_GUARDIAN_GET_HELP$)/.test(k)) put(prop, k)
  }
  for (const k of Object.keys(guild.en)) {
    if (/^(GUILD_RAID_|GUILD_GUARDIAN_LIST_DESC$|GUILD_(LAST|THIS|NEXT)_WEEK_GUARDIAN_INFO$|JOIN_GUILD_RAID$)/.test(k)) put(guild, k)
  }
  for (const k of Object.keys(evTx.en)) {
    if (/^(TUTORIAL_EVENT_GUILD_RAID_STEP[1-4]_TXT|EVENT_GUILD_RAID_GUARDIAN_PVP_(UN)?AVAILABLE|COLLECTION_EVENT_TAB_EVENT_GUILD_RAID|ERROR_102009|BOSS_LV|BOSS_HP|TOTAL_DAMAGE)$/.test(k)) put(evTx, k)
  }
  for (const k of ['raid_firstattack_content', 'raid_lastattack_content', 'raid_maxdamage_content', 'raid_play_title']) put(mission, k)

  return {
    areas, events, stages, guardians, eventRanking, extraCost, eventExtraCost,
    rotation: { start, periodMin: rules.AREA_REFRESH_PERIOD_MINUTES ?? 10080 },
    items, rules, eventRules, boosts, ui,
  }
}

/** ลูกน้องของด่านแบ่งตามช่วง (guild_raid_stage_ai → guild_raid_stage_productline) · ไม่มีด่านนี้ = null */
export const guildRaidStageDetail = (stageCode: string): MainStageDetail | null =>
  stageWaves('guild_raid_stage_ai', 'guild_raid_stage_productline', stageCode)

/** รหัสด่านทั้งหมด (สำหรับ emit ไฟล์รายด่าน) */
export const guildRaidStageCodes = () => [...new Set(gameTable('guild_raid_stage_ai').map(a => str(a.stageCode)))].filter(Boolean)
