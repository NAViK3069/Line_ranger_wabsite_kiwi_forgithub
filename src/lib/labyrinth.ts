// ====================================================
// Labyrinth (เขาวงกต) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// โหมดเดินบนแผนที่: เริ่มที่ START ล่างสุด → เลือกทางไปทีละช่อง (ขวาบน/ซ้ายบน) จนถึงบอสบนสุด
//   ระหว่างทางมีด่านต่อสู้ · กล่องโบราณวัตถุ · ร้านแลก · เกมฟื้นคืนชีพ · เขตปลอดภัย
//   ชนะด่าน = ได้โบราณวัตถุ (บัฟ/ดีบัฟทั้งทีม) + คะแนนเขาวงกต · เรนเจอร์ที่ออกรบถูกผนึก (ใช้ซ้ำไม่ได้จนกว่าจะฟื้น)
//
// ตารางเกม:
//   labyrinth_map           ช่องของแผนที่ (mapId la0NM = 26 แผนที่) — posX 0–5 / posY 5–10 = ตาราง 6×6 แบบเพชร
//                           progress 0 (START) – 10 (บอส) · nextTileCode1 = ทางซ้ายบน (posY − 1) · 2 = ทางขวาบน (posX + 1)
//                           stageType/CodeLv1–3 = ของในช่องตามเลเวลเขาวงกต 1–3 (ด่าน la<เลเวล><ครึ่ง>_bt<ชนิด>_<เลข>
//                           · กล่อง = รหัสกลุ่มโบราณวัตถุ · ร้านแลก = ex_* · บอส = la_bs01–03)
//   labyrinth_battle_stage  ด่านต่อสู้: NORMAL (ป้อมเดียว) · HALF (แบ่งครึ่ง A/B) · DUAL (ป้อมคู่) · BOSS
//                           restrictionCondition = ธาตุที่ห้ามออกรบ · timeLimit · stageDistance · HP ป้อมทั้งสองฝั่ง
//                           artifactReward1–3 = กลุ่มโบราณวัตถุที่สุ่มให้เลือกหลังชนะ
//   labyrinth_ai / labyrinth_prdn_line   ศัตรูตามช่วง — START · BOSS_HP_n (เมื่อ HP บอสเหลือ x%)
//   labyrinth_artifact(_group/_exchange) โบราณวัตถุ 223 ชิ้น (grade 1 C · 2 B · 3 A) · กลุ่มสุ่ม + อัตรา · ร้านแลก
//   labyrinth_level_debuff  โทษปรับตามเลเวลเขาวงกต (1–3) × จำนวนครั้งที่ตะลุยต่อเนื่อง (1–10)
//                           ATK/HP/แร่ ×ค่า · เวลาเกิดเรนเจอร์ ×ค่า · ความเร็ว/ระยะ ×ค่า · ผนึกเพิ่ม · โบนัส · คะแนนเข้าบอส
//   labyrinth_reward        รางวัลอันดับ (T_RANK) + รางวัลคะแนนสะสม (POINT)
// ไม่อยู่ในไฟล์เกม: ช่วงเวลาซีซั่น · แผนที่ไหนออกในรอบไหน (เซิร์ฟเวอร์สุ่ม) → ให้เลือกดูได้ทุกแผนที่
// ข้อความ = lang_area LABYRINTH (ชื่อ/คำอธิบายโบราณวัตถุ ชื่อชนิดช่อง ข้อจำกัด โทษปรับ)
// รูป: res/labyrinth (แผนที่ ช่อง ภาพประจำช่อง) · labyrinth_artifact_icon · labyrinth_battle (ฉาก) · g998/g999-labirinth (บอส)
// ====================================================

import { gameTable } from './gameData'
import { ctx, makeItem, pick, texts, unitDisplayName, type TItem, type TReward, type TText } from './infinityTower'
import { makeEnemy, stageWaves, type MainStageDetail, type MSEnemy } from './mainStage'
import { itemStars } from './specialStage'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))

export const LB_LEVELS = [1, 2, 3] as const

/** ช่องบนแผนที่ (รหัสย่อ = ส่วนหลัง mapId_ เช่น '0101') */
export interface LbTile {
  c: string
  /** แกนขวาบน (posX) / แกนซ้ายบน (10 − posY) — ทั้งคู่ 0–5 · u + v = progress */
  u: number
  v: number
  /** ช่องถัดไป (รหัสย่อ) */
  next: string[]
  /** ชนิดของช่องตามเลเวล 1–3 (B_NORMAL · BOX_A · REVIVAL_5 · …) */
  t: [string, string, string]
  /** รหัสของในช่องตามเลเวล (ด่าน / กลุ่มโบราณวัตถุ / ร้านแลก) */
  s: [string, string, string]
}
export interface LbMap { id: string; tiles: LbTile[] }

export type LbBattle = 'NORMAL' | 'HALF' | 'DUAL' | 'BOSS'
export interface LbStage {
  code: string
  type: LbBattle
  /** ธาตุที่ห้ามออกรบ (FIRE · WATER · TREE · LIGHT · DARK) */
  restrict: string | null
  timeSec: number
  distance: number
  allyTowerHp: number
  enemyTowerHp: number
  /** ป้อมของสนาม (res/<tw>/<tw>-body.sam) — ไม่มีในข้อมูลรุ่นเก่า (ก่อนรัน Daily Data) */
  allyTower?: string
  enemyTower?: string
  boss: { unit: string; level: number; name: TText } | null
  /** กลุ่มโบราณวัตถุที่สุ่มให้หลังชนะ */
  rewards: string[]
  enemyLevel: [number, number]
  enemyCount: number
  /** ยูนิตศัตรู เรียงจากที่ออกบ่อย */
  enemies: string[]
}
export interface LbArtifact {
  grade: number
  point: number
  effect: 'BUFF' | 'DEBUFF'
  type: string
  apply: string
  factor: number
  /** STR · AGI · INT · FIRE · … · ALL ('' = ทั้งทีม) */
  target: string
  icon: string
  name: TText
  desc: TText
}
export interface LbGroupItem { a: string; rate: number }
export interface LbPenalty {
  streak: number
  atk: number; hp: number; mineral: number; cool: number; speed: number; range: number
  /** เรนเจอร์ที่ถูกผนึกต่อการต่อสู้ */
  sealed: number
  bonus: number
  bossPoint: number
}
export interface LbTier { from: number; to: number; rewards: TReward[] }
export interface LabyrinthIndex {
  maps: LbMap[]
  stages: Record<string, LbStage>
  artifacts: Record<string, LbArtifact>
  groups: Record<string, LbGroupItem[]>
  exchanges: Record<string, string[]>
  penalties: Record<number, LbPenalty[]>
  rank: LbTier[]
  point: LbTier[]
  items: Record<string, TItem>
  /** ซีซั่นของรางวัลอันดับ (จากรูปโปรไฟล์ profile_laby_<ปีเดือน> + คำอธิบาย "Season N Rewards") · ไม่รู้ = null */
  season: { no: number; year: number; month: number } | null
  ui: Record<string, TText>
}

const groupBy = (rows: Row[], key: string) => {
  const m = new Map<string, Row[]>()
  for (const r of rows) {
    const k = str(r[key])
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(r)
  }
  return m
}

/** ชนิดช่องที่มีข้อความชื่อในเกม (LANG_LABYRINTH_MAP_TOOLTIP_BATTLE_TYPE_<ชนิด>) */
export const LB_TILE_TYPES = ['START', 'B_NORMAL', 'B_HALF', 'B_DUAL', 'B_BOSS', 'BOX_A', 'BOX_B', 'BOX_C', 'BOX_BF_A', 'BOX_BF_B', 'BOX_BF_C',
  'BOX_DF_A', 'BOX_DF_B', 'BOX_DF_C', 'EXCHANGE', 'REVIVAL_5', 'REVIVAL_10', 'PASS'] as const
const RESTRICTS = ['FIRE', 'WATER', 'TREE', 'LIGHT', 'DARK', 'STR', 'AGI', 'INT']

export function labyrinthIndex(): LabyrinthIndex {
  const c = ctx()
  const tx = texts('LABYRINTH')

  // ── แผนที่ ──
  const byMap = groupBy(gameTable('labyrinth_map'), 'mapId')
  if (!byMap.size) throw new Error('no labyrinth_map')
  const short = (code: string, id: string) => (code.startsWith(`${id}_`) ? code.slice(id.length + 1) : code)
  const maps: LbMap[] = [...byMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, rows]) => ({
    id,
    tiles: rows.map((t): LbTile => ({
      c: short(str(t.tileCode), id),
      u: num(t.posX) ?? 0,
      v: 10 - (num(t.posY) ?? 10),
      next: [str(t.nextTileCode1), str(t.nextTileCode2)].filter(Boolean).map(n => short(n, id)),
      t: [str(t.stageTypeLv1), str(t.stageTypeLv2), str(t.stageTypeLv3)],
      s: [str(t.stageCodeLv1), str(t.stageCodeLv2), str(t.stageCodeLv3)],
    })).sort((a, b) => a.u + a.v - (b.u + b.v) || a.u - b.u),
  }))

  // ── ด่านต่อสู้ ──
  const aiOf = groupBy(gameTable('labyrinth_ai'), 'stageCode')
  const lines = groupBy(gameTable('labyrinth_prdn_line'), 'productionLine')
  const stages: Record<string, LbStage> = {}
  for (const s of gameTable('labyrinth_battle_stage')) {
    const code = str(s.stageCode)
    let lo = Infinity, hi = 0, count = 0
    const seen = new Map<string, number>()
    for (const a of aiOf.get(code) ?? []) for (const p of lines.get(str(a.productionLine)) ?? []) {
      const lv = num(p.enemyLevel) ?? 1
      lo = Math.min(lo, lv); hi = Math.max(hi, lv); count++
      const u = str(p.unitCode)
      seen.set(u, (seen.get(u) ?? 0) + 1)
    }
    const bossUnit = str(s.bossUnitCode)
    const restrict = str(s.restrictionCondition).toUpperCase()
    stages[code] = {
      code,
      type: (['NORMAL', 'HALF', 'DUAL', 'BOSS'].includes(str(s.battleType)) ? str(s.battleType) : 'NORMAL') as LbBattle,
      restrict: RESTRICTS.includes(restrict) ? restrict : null,
      timeSec: num(s.timeLimit) ?? 0,
      distance: num(s.stageDistance) ?? 0,
      allyTowerHp: num(s.allyTowerHp) ?? 0,
      enemyTowerHp: num(s.enemyTowerHp) ?? 0,
      allyTower: str(s.allyTowerCode) || undefined,
      enemyTower: str(s.enemyTowerCode) || undefined,
      boss: bossUnit ? { unit: bossUnit, level: num(s.bossLevel) ?? 1, name: unitDisplayName(bossUnit, c) } : null,
      rewards: [s.artifactReward1, s.artifactReward2, s.artifactReward3].map(str).filter(Boolean),
      enemyLevel: [Number.isFinite(lo) ? lo : 0, hi],
      enemyCount: count,
      enemies: [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u),
    }
  }

  // ── โบราณวัตถุ ──
  const artifacts: Record<string, LbArtifact> = {}
  for (const a of gameTable('labyrinth_artifact')) {
    const id = str(a.artifactId)
    artifacts[id] = {
      grade: num(a.grade) ?? 1, point: num(a.point) ?? 0,
      effect: str(a.effectType) === 'DEBUFF' ? 'DEBUFF' : 'BUFF',
      type: str(a.buffType), apply: str(a.buffApplyType), factor: num(a.buffFactor) ?? 0, target: str(a.buffTarget),
      icon: str(a.artifactIconResourcePath),
      name: pick(tx, str(a.artifactNameCode), id),
      // คำอธิบาย: บรรทัดแรก = เรื่องเล่า · บรรทัดถัดไป = ผล (เก็บขึ้นบรรทัดไว้ให้หน้าแยกแสดง)
      desc: { en: (tx.en[str(a.artifactDescriptionCode)] ?? '').replace(/\\n/g, '\n').trim(), th: (tx.th[str(a.artifactDescriptionCode)] || tx.en[str(a.artifactDescriptionCode)] || '').replace(/\\n/g, '\n').trim() },
    }
  }
  const groups: Record<string, LbGroupItem[]> = {}
  for (const g of gameTable('labyrinth_artifact_group')) {
    const list: LbGroupItem[] = []
    for (let k = 1; k <= 30; k++) {
      const a = str(g[`artifactId${k}`])
      if (a && artifacts[a]) list.push({ a, rate: num(g[`rate${k}`]) ?? 0 })
    }
    groups[str(g.groupId)] = list
  }
  const exchanges: Record<string, string[]> = {}
  for (const e of gameTable('labyrinth_artifact_exchange')) {
    exchanges[str(e.exchangeId)] = Array.from({ length: 12 }, (_, k) => str(e[`list${k + 1}`])).filter(g => g && groups[g])
  }

  // ── โทษปรับ ──
  const penalties: Record<number, LbPenalty[]> = {}
  for (const r of gameTable('labyrinth_level_debuff')) {
    const lv = num(r.level) ?? 1
    ;(penalties[lv] ??= []).push({
      streak: num(r.streakPlayCount) ?? 1,
      atk: num(r.attack) ?? 1, hp: num(r.maxHp) ?? 1, mineral: num(r.mineralRegen) ?? 1, cool: num(r.unitCoolTime) ?? 1,
      speed: num(r.movingSpeed) ?? 1, range: num(r.attackRange) ?? 1,
      sealed: num(r.lockUnitCount) ?? 0, bonus: num(r.artifactAdvantage) ?? 1, bossPoint: num(r.bossStageEnterPoint) ?? 0,
    })
  }
  for (const list of Object.values(penalties)) list.sort((a, b) => a.streak - b.streak)

  // ── รางวัล ──
  const items: Record<string, TItem> = {}
  const tier = (r: Row): LbTier => {
    const rewards: TReward[] = []
    for (let k = 1; k <= 6; k++) {
      const t = str(r[`rewardType${k}`]), cd = str(r[`rewardCode${k}`])
      const amount = num(r[`rewardAmount${k}`]) ?? 0
      if (!t || !cd || amount <= 0) continue
      const key = `${t}:${cd}`
      items[key] ??= makeItem(t, cd, c)
      rewards.push({ item: key, amount })
    }
    // T_RANK: minValue = อันดับแรกของช่วง · maxValue = อันดับท้าย (แถวแรก 1–1) · POINT: maxValue = คะแนนที่ต้องถึง
    const lo = num(r.minValue) ?? 0, hi = num(r.maxValue) ?? 0
    return { from: Math.min(lo, hi), to: Math.max(lo, hi), rewards }
  }
  const rewardRows = gameTable('labyrinth_reward')
  const rank = rewardRows.filter(r => str(r.labyrinthRewardType) === 'T_RANK').map(tier).filter(t => t.rewards.length).sort((a, b) => a.from - b.from)
  const point = rewardRows.filter(r => str(r.labyrinthRewardType) === 'POINT').map(r => { const t = tier(r); return { ...t, from: t.to } })
    .sort((a, b) => a.from - b.from)
  for (const it of Object.values(items)) {
    if (it.type === 'PROFILE_IMAGE') it.icon = { url: `https://rangers.lerico.net/res/user_profile_img/${it.code}.png` }
    else if (it.type === 'GEM') it.icon = { atlas: 'commonui', frame: 'pop_gift_icon_gem_coin.png' }
    else if (it.type === 'L_SOUL') it.icon = { atlas: 'popup', frame: 'pop_gift_icon_leonardsoul.png' }
  }
  itemStars(items)

  // ซีซั่น: รูปโปรไฟล์ของรางวัลอันดับ 1 (profile_laby_2611 → พ.ย. 2026) + "Season 17 Rewards" (ITEM <code>_desc)
  let season: LabyrinthIndex['season'] = null
  const prof = Object.values(items).find(it => it.type === 'PROFILE_IMAGE' && /^profile_laby_\d{4}$/.test(it.code))
  if (prof) {
    const ym = prof.code.slice(-4), no = (c.item.en[`${prof.code}_desc`] ?? '').match(/Season\s*(\d+)/i)
    if (no) season = { no: Number(no[1]), year: 2000 + Number(ym.slice(0, 2)), month: Number(ym.slice(2)) }
  }

  // ── ข้อความเกม ──
  const ui: Record<string, TText> = {}
  const keys = ['FRIEND_HOME_LABYRINTH', 'EVENT_TITLE_LABYRINTH', 'LABYRINTH_MAIN_LEVEL_TITLE', 'LABYRINTH_MAIN_TIP_DESC_1',
    'BALANCE_ABOUT_ARTIFACT', 'BALANCE_ABOUT_ARTIFACT_TITLE', 'BALANCE_ABOUT_LABYRINTH_KEY', 'BALANCE_ABOUT_LABYRINTH_KEY_TITLE',
    'LABYRINTH_BOSS_DESC', 'LABYRINTH_BOSS_BATTLE_DESC', 'LABYRINTH_NORMAL_BATTLE_DESC', 'LABYRINTH_HALF_BATTLE_DESC', 'LABYRINTH_DUAL_BATTLE_DESC',
    'LABYRINTH_NORMAL_DESC', 'LABYRINTH_ARTIFACT_BUFF', 'LABYRINTH_ARTIFACT_DEBUFF', 'LABYRINTH_CHALLENGE_POPUP_3', 'LABYRINTH_ONGOING',
    'LABYRINTH_RESULT_POPUP_ADVANTAGE_TITLE', 'BOSS_STAGE_ENTER_TITLE', 'LABY_ARTIFACT_EXCHANGE_DESC', 'LABYRINTH_MAIN_RANKING_RELICS_POINT',
    'LABYRINTH_RANK_REWARD_POPUP_TOTAL_RANK', 'ARTIFACT_POINT_TITLE', 'LABYRINTH_TUTORIAL_TILE_MAP_STEP_1', 'LABYRINTH_UNSEAL_FAIL_PROGRESS',
    'LABY_ARTIFACT_FILTER_EFF_LUCKY_BOX', 'LABY_ARTIFACT_FILTER_EFF_LUCKY_SEALED']
  for (const k of keys) ui[k] = pick(tx, k)
  for (const t of LB_TILE_TYPES) ui[`TILE_${t}`] = pick(tx, `LANG_LABYRINTH_MAP_TOOLTIP_BATTLE_TYPE_${t}`, t)
  for (const r of RESTRICTS) {
    ui[`RESTRICT_${r}`] = pick(tx, `LABYRINTH_RESTRICT_TITLE_${r}`)
    ui[`RESTRICT_DESC_${r}`] = pick(tx, `LABYRINTH_RESTRICT_DESC_${r}`)
  }
  return { maps, stages, artifacts, groups, exchanges, penalties, rank, point, items, season, ui }
}

/** ศัตรูของด่านเขาวงกตแบ่งตามช่วง · ด่านบอส: บอสอยู่ต้นรายการ (ค่าพลังตามเลเวลของด่าน) · ไม่มีด่านนี้ = null */
export function labyrinthStageDetail(stageCode: string): MainStageDetail | null {
  const d = stageWaves('labyrinth_ai', 'labyrinth_prdn_line', stageCode)
  if (!d) return null
  for (const w of d.waves) if (/^BOSS_HP_\d+$/.test(w.trigger)) w.trigger = 'BOSS_HP'
  d.waves.sort((a, b) => (a.trigger === 'START' ? 0 : 1) - (b.trigger === 'START' ? 0 : 1) || b.value - a.value)
  const s = gameTable('labyrinth_battle_stage').find(r => str(r.stageCode) === stageCode)
  const bossUnit = str(s?.bossUnitCode)
  if (bossUnit && d.waves[0]) {
    const boss: MSEnemy = { ...makeEnemy({ unitCode: bossUnit, enemyLevel: num(s?.bossLevel) ?? 1, slotNo: 0, maxCount: 1 }), boss: true }
    d.waves[0].enemies.unshift(boss)
  }
  return d
}

/** รหัสด่านทั้งหมด (สำหรับ emit ไฟล์รายด่าน) */
export const labyrinthStageCodes = () => [...new Set(gameTable('labyrinth_ai').map(a => str(a.stageCode)))]
