// ====================================================
// Space Train (รถไฟอวกาศ) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// โหมดวิ่ง 2 เลน: สลับเลน/สลับเรนเจอร์ เก็บกล่องดาว หลบกรวย ชนศัตรู (ธาตุได้เปรียบ = โดนเบาลง) · 90 วินาที
//   คะแนนรวมของซีซั่น = คะแนนสูงสุดของ Train 1–10 รวมกัน → อันดับ
//
// ตารางเกม:
//   space_train_battle_stage_data    battleDataId × stageSeq 1–10 × EASY/NORMAL/HARD
//                                    buff1/2 (ธาตุได้เปรียบ/เสียเปรียบ) · cost (ตั๋วปลดล็อก) · lineGrouping1/2 (ราง 2 เลน)
//                                    rewardRequiredPoint + reward (รางวัลเปิดสเตจ) · recommendedPower (พลังแนะนำต่อเรนเจอร์ 1 ตัว)
//   space_train_line_data            ของบนราง: lineId = <ปีเดือน YYMM><สเตจ><ระดับ 1–3><เลน 1–2>
//                                    REWARD normal/rare (กล่องดาว) · OBSTACLE obstacle_1–3 (กรวย) · UNIT u600xx-enemy (ศัตรู + HP)
//                                    ITEM bi-31–34 · BUFF buff_<ธาตุ> (แผ่นบัฟ) · RANDOM <กลุ่มสุ่ม>
//   space_train_random_object_data   กลุ่มสุ่ม → ของที่ออก + น้ำหนัก
//   space_train_reward_box_data      ของในกล่องดาว (NORMAL 10 / RARE 50 คะแนน) ต่อระดับ + โอกาสเติมเกจไฟเวอร์
//   space_train_stage_reward_data    รางวัลคะแนนสะสมของแต่ละสเตจ (3 ขั้น)
//   space_train_reward_ranking_data  รางวัลอันดับ
//   space_train_rental_unit_data     เรนเจอร์ให้เช่าของซีซั่น (rental_<YYMM>) ตามระดับ
//   game_factor SPACE_TRAIN_*        กติกา (ตั๋ว เวลา ความเร็ว ตัวคูณ ฯลฯ)
//   lang_prop PROPERTIES SPACE_TRAIN_*  ข้อความในเกม (ชื่อซีซั่น SPACE_TRAIN_<YYMM> = ครั้งที่ N)
//
// ไม่อยู่ในไฟล์เกม: วันเริ่ม/จบซีซั่น · แผนที่ไหนใช้ในซีซั่นไหน (ถ้าไม่มีรางของเดือนนั้น)
//   → ซีซั่นปัจจุบัน = rental_<YYMM> ล่าสุด · ซีซั่นที่ไม่มีรางของตัวเอง ใช้แผนที่ของเดือนเดียวกันปีก่อน (คาดการณ์ — UI บอกผู้ใช้)
// ====================================================

import { gameTable } from './gameData'
import { clean, ctx, makeItem, texts, type TItem, type TReward, type TText } from './infinityTower'
import { itemStars } from './specialStage'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))

export type StDiff = 'EASY' | 'NORMAL' | 'HARD'
export const ST_DIFFS: StDiff[] = ['EASY', 'NORMAL', 'HARD']
const DIFF_OF: Record<string, StDiff> = { 1: 'EASY', 2: 'NORMAL', 3: 'HARD' }

/** ของบนราง (ย่อ): [ระยะ, ชนิด, รหัส, HP] · ชนิด n/r = กล่องดาวธรรมดา/หายาก · o = กรวย · u = ศัตรู · i = ไอเทม · b = แผ่นบัฟ · x = สุ่ม */
export type StKind = 'n' | 'r' | 'o' | 'u' | 'i' | 'b' | 'x'
export type StObj = [number, StKind, string, number]

/** สรุปของบนราง 1 เลน */
export interface StLineStats {
  length: number
  /** กล่องดาว ธรรมดา / หายาก + คะแนนดาวสูงสุดที่เก็บได้ (10 / 50 ต่อกล่อง) */
  normal: number; rare: number; starPoints: number
  obstacles: number
  /** ศัตรูที่วางตายตัว แยกตามธาตุ (none · fire · …) + จุดสุ่มศัตรู */
  enemies: Record<string, number>; randomEnemies: number
  items: number; buffs: Record<string, number>; randomOther: number
}
export interface StDiffInfo {
  diff: StDiff
  /** ราง 2 เลน */
  lines: [string, string]
  stats: [StLineStats, StLineStats]
  /** ข้อมูลจาก battle_stage (มีเฉพาะแผนที่ที่ยังอยู่ในไฟล์เกม) */
  cost: number | null
  power: number | null
  /** FIRE_UP · WATER_DOWN … */
  buffs: string[]
  reward: TReward | null
  rewardPoint: number | null
}
export interface StStage { seq: number; diffs: StDiffInfo[] }
export interface StMap {
  /** ปีเดือนของราง (2512 = ธ.ค. 2025) */
  id: string
  /** มีบัฟ/ค่าตั๋ว/รางวัลเปิดสเตจในไฟล์เกม */
  config: boolean
  stages: StStage[]
}
export interface StSeason {
  /** ปีเดือน (YYMM) */
  ym: string
  no: number
  name: TText
  /** แผนที่ที่ใช้ (id ของ StMap) · inferred = ไม่มีรางของเดือนนี้ ใช้ของเดือนเดียวกันปีก่อน (คาดการณ์) */
  map: string | null
  inferred: boolean
}
export interface StBox {
  diff: StDiff; type: 'NORMAL' | 'RARE'; point: number
  feverChance: number; feverValue: number
  rewards: { item: string; amount: number; weight: number }[]
}
export interface StPoolEntry { kind: StKind; code: string; weight: number }
export interface StEnemy { code: string; element: string; grade: number; size: string; attack: string }
export interface StRental { diff: StDiff; unit: string; level: number; gear: string[] }
export interface SpaceTrainIndex {
  /** ซีซั่นปัจจุบัน (ym) */
  current: string | null
  seasons: StSeason[]
  maps: StMap[]
  stageRewards: { seq: number; tiers: { point: number; reward: TReward }[] }[]
  ranking: { from: number; to: number; rewards: TReward[] }[]
  boxes: StBox[]
  pools: Record<string, StPoolEntry[]>
  enemies: StEnemy[]
  rentals: StRental[]
  items: Record<string, TItem>
  /** game_factor SPACE_TRAIN_* (ตัดคำนำหน้าออก) */
  rules: Record<string, number>
  ui: Record<string, TText>
}
/** รางของสเตจเดียว (ทุกระดับ ทุกเลน) — /api/space-train/<map>-<seq> */
export interface SpaceTrainStageLines { map: string; seq: number; lines: Record<string, StObj[]> }

// ── ราง ──
function parseLineId(id: string) {
  const m = id.match(/^(\d{4})(\d{1,2})([123])([12])$/)
  return m ? { map: m[1], seq: Number(m[2]), diff: DIFF_OF[m[3]], lane: Number(m[4]) } : null
}

function kindOf(type: string, code: string): StKind {
  if (type === 'REWARD') return code === 'rare' ? 'r' : 'n'
  if (type === 'OBSTACLE') return 'o'
  if (type === 'UNIT') return 'u'
  if (type === 'ITEM') return 'i'
  if (type === 'BUFF') return 'b'
  return 'x'
}

let linesCache: Map<string, StObj[]> | null = null
function allLines(): Map<string, StObj[]> {
  if (linesCache) return linesCache
  const out = new Map<string, StObj[]>()
  for (const r of gameTable('space_train_line_data')) {
    const id = str(r.lineId), type = str(r.objectType), code = str(r.objectCode)
    if (!out.has(id)) out.set(id, [])
    // ข้อมูลเกมมีบางแถวสะกดผิด (obstacle-3 / ITEM item_random) — จัดให้เข้าชนิดเดียวกับตัวอื่น
    const fixed = code.replace(/^obstacle-(\d)$/, 'obstacle_$1')
    const k = type === 'ITEM' && /_random/.test(fixed) ? 'x' : kindOf(type, fixed)
    out.get(id)!.push([num(r.absoluteDistance) ?? 0, k, fixed, num(r.objectHealth) ?? 0])
  }
  for (const list of out.values()) list.sort((a, b) => a[0] - b[0])
  linesCache = out
  return out
}

function lineStats(list: StObj[], unitEl: Map<string, string>, pools: Record<string, StPoolEntry[]>): StLineStats {
  const s: StLineStats = { length: 0, normal: 0, rare: 0, starPoints: 0, obstacles: 0, enemies: {}, randomEnemies: 0, items: 0, buffs: {}, randomOther: 0 }
  for (const [d, k, c] of list) {
    s.length = Math.max(s.length, d)
    if (k === 'n') { s.normal++; s.starPoints += 10 }
    else if (k === 'r') { s.rare++; s.starPoints += 50 }
    else if (k === 'o') s.obstacles++
    else if (k === 'u') { const el = unitEl.get(c) ?? 'none'; s.enemies[el] = (s.enemies[el] ?? 0) + 1 }
    else if (k === 'i') s.items++
    else if (k === 'b') { const el = c.replace(/^buff_/, ''); s.buffs[el] = (s.buffs[el] ?? 0) + 1 }
    else if (pools[c]?.some(p => p.kind === 'u')) s.randomEnemies++
    else s.randomOther++
  }
  return s
}

// ── ดัชนี ──
export function spaceTrainIndex(): SpaceTrainIndex {
  const c = ctx()
  const items: Record<string, TItem> = {}
  const reward = (type: string, code: string, amount: number): TReward | null => {
    if (!type || !code || !(amount > 0)) return null
    const key = `${type}:${code}`
    items[key] ??= makeItem(type, code, c)
    return { item: key, amount }
  }

  // กลุ่มสุ่ม
  const pools: Record<string, StPoolEntry[]> = {}
  for (const r of gameTable('space_train_random_object_data')) {
    const g = str(r.objectGroupCode)
    ;(pools[g] ??= []).push({ kind: kindOf(str(r.objectType), str(r.objectCode)), code: str(r.objectCode), weight: num(r.weight) ?? 0 })
  }

  // ศัตรู (u600xx-enemy ทุกตัวในตาราง unit)
  const enemies: StEnemy[] = gameTable('unit').filter(u => /^u600\d\d-enemy$/.test(str(u.unitCode))).map(u => ({
    code: str(u.unitCode), element: str(u.unitElement) || 'none', grade: num(u.grade) ?? 0, size: str(u.unitSize), attack: str(u.attackType),
  })).sort((a, b) => a.code.localeCompare(b.code))
  const unitEl = new Map(enemies.map(e => [e.code, e.element]))

  // แผนที่: จากรางทั้งหมด + ข้อมูลสเตจ (ถ้ามี)
  const lines = allLines()
  const cfg = new Map<string, Row>()   // lineGrouping1 → แถว battle_stage
  for (const r of gameTable('space_train_battle_stage_data')) cfg.set(str(r.lineGrouping1), r)
  const byMap = new Map<string, Map<number, Map<StDiff, [string?, string?]>>>()
  for (const id of lines.keys()) {
    const p = parseLineId(id)
    if (!p) continue
    const stages = byMap.get(p.map) ?? new Map()
    byMap.set(p.map, stages)
    const diffs = stages.get(p.seq) ?? new Map()
    stages.set(p.seq, diffs)
    const pair = diffs.get(p.diff) ?? []
    pair[p.lane - 1] = id
    diffs.set(p.diff, pair)
  }
  const maps: StMap[] = [...byMap.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([id, stages]) => {
    let config = false
    const list: StStage[] = [...stages.entries()].sort((a, b) => a[0] - b[0]).map(([seq, diffs]) => ({
      seq,
      diffs: ST_DIFFS.filter(d => diffs.has(d)).map(d => {
        const [l1 = '', l2 = ''] = diffs.get(d)!
        const row = cfg.get(l1)
        if (row) config = true
        return {
          diff: d,
          lines: [l1, l2] as [string, string],
          stats: [lineStats(lines.get(l1) ?? [], unitEl, pools), lineStats(lines.get(l2) ?? [], unitEl, pools)] as [StLineStats, StLineStats],
          cost: row ? num(row.cost) : null,
          power: row ? num(row.recommendedPower) : null,
          buffs: row ? [str(row.buff1), str(row.buff2)].filter(Boolean) : [],
          reward: row ? reward(str(row.rewardType), str(row.rewardCode), num(row.rewardCount) ?? 0) : null,
          rewardPoint: row ? num(row.rewardRequiredPoint) : null,
        }
      }),
    }))
    return { id, config, stages: list }
  })
  const mapIds = new Set(maps.map(m => m.id))

  // ซีซั่น: SPACE_TRAIN_<YYMM> (ข้อความเกม) · ปัจจุบัน = เรนเจอร์ให้เช่าล่าสุด (rental_<YYMM>)
  const prop = texts('PROPERTIES')
  const rentRows = gameTable('space_train_rental_unit_data')
  const current = rentRows.map(r => str(r.rentalUnitCodeId).match(/^rental_(\d{4})/)?.[1] ?? '').filter(Boolean).sort().at(-1) ?? null
  const seasons: StSeason[] = Object.keys(prop.en).map(k => k.match(/^SPACE_TRAIN_(\d{4})$/)?.[1]).filter((ym): ym is string => !!ym)
    .sort().map((ym, i) => {
      const own = mapIds.has(ym)
      const prev = String(Number(ym.slice(0, 2)) - 1).padStart(2, '0') + ym.slice(2)
      const map = own ? ym : mapIds.has(prev) ? prev : null
      return { ym, no: i + 1, name: { en: clean(prop.en[`SPACE_TRAIN_${ym}`] ?? ''), th: clean(prop.th[`SPACE_TRAIN_${ym}`] || prop.en[`SPACE_TRAIN_${ym}`] || '') }, map, inferred: !own && !!map }
    })
    // ซีซั่นในอนาคต (มีชื่อไว้ล่วงหน้าแล้ว) ไม่แสดง
    .filter(s => !current || s.ym <= current)

  // รางวัลสเตจ (คะแนนสะสม 3 ขั้น)
  const stageRewards = gameTable('space_train_stage_reward_data').map(r => ({
    seq: num(r.stageSeq) ?? 0,
    tiers: [1, 2, 3].map(k => ({ point: num(r[`pointCond${k}`]) ?? 0, reward: reward(str(r[`rewardType${k}`]), str(r[`rewardCode${k}`]), num(r[`rewardCount${k}`]) ?? 0) }))
      .filter((t): t is { point: number; reward: TReward } => !!t.reward),
  })).sort((a, b) => a.seq - b.seq)

  // รางวัลอันดับ (rankMax = อันดับแรกของช่วง · rankMin = อันดับท้าย)
  const ranking = gameTable('space_train_reward_ranking_data').map(r => {
    const rewards: TReward[] = []
    for (let k = 1; k <= 6; k++) {
      const rw = reward(str(r[`reward${k}Type`]), str(r[`reward${k}Code`]), num(r[`reward${k}Amount`]) ?? 0)
      if (rw) rewards.push(rw)
    }
    const a = num(r.rankMax) ?? 0, b = num(r.rankMin) ?? 0
    return { from: Math.min(a, b), to: Math.max(a, b), rewards }
  }).sort((a, b) => a.from - b.from)

  // กล่องดาว: ชุดล่าสุด (battleDataId สูงสุด)
  const boxRows = gameTable('space_train_reward_box_data')
  const lastBox = Math.max(...boxRows.map(r => num(r.battleDataId) ?? 0))
  const boxes: StBox[] = boxRows.filter(r => num(r.battleDataId) === lastBox).map(r => {
    const rewards: StBox['rewards'] = []
    for (let k = 1; k <= 6; k++) {
      const rw = reward(str(r[`reward${k}Type`]), str(r[`reward${k}Code`]), num(r[`reward${k}Count`]) ?? 0)
      if (rw) rewards.push({ ...rw, weight: num(r[`reward${k}Weight`]) ?? 0 })
    }
    return {
      diff: (str(r.difficulty) as StDiff), type: (str(r.type) === 'RARE' ? 'RARE' : 'NORMAL') as StBox['type'], point: num(r.point) ?? 0,
      feverChance: num(r.feverGaugeProbability) ?? 0, feverValue: num(r.feverGaugeValue) ?? 0, rewards,
    }
  }).sort((a, b) => ST_DIFFS.indexOf(a.diff) - ST_DIFFS.indexOf(b.diff) || a.type.localeCompare(b.type))

  // เรนเจอร์ให้เช่า (ของซีซั่นปัจจุบัน)
  const rentals: StRental[] = rentRows.filter(r => !current || str(r.rentalUnitCodeId).startsWith(`rental_${current}`)).map(r => {
    const unit = str(r.unitCode)
    items[`UNIT:${unit}`] ??= makeItem('UNIT', unit, c)
    const gear = ['equipmentWPN', 'equipmentAMR', 'equipmentACC'].map(k => str(r[k])).filter(Boolean)
    for (const g of gear) items[`UNIT_EQUIP:${g}`] ??= makeItem('UNIT_EQUIP', g, c)
    return { diff: str(r.rentalUnitDifficulty) as StDiff, unit, level: num(r.level) ?? 0, gear }
  }).sort((a, b) => a.unit.localeCompare(b.unit) || ST_DIFFS.indexOf(a.diff) - ST_DIFFS.indexOf(b.diff))

  // ไอคอนที่ makeItem ไม่รู้จัก (สกุลเงินของโหมดนี้)
  for (const it of Object.values(items)) {
    if (it.type === 'GEM') it.icon = { atlas: 'commonui', frame: 'pop_gift_icon_gem_coin.png' }
    else if (it.type === 'L_SOUL') it.icon = { atlas: 'popup', frame: 'pop_gift_icon_leonardsoul.png' }
    else if (it.type === 'CRYSTAL3') it.icon = { atlas: 'popup', frame: 'lab_crystal03_medium.png' }
    else if (it.type === 'EXP_GEM') it.icon = { atlas: 'popup', frame: 'pop_gift_icon_09.png' }
    else if (it.type === 'SPACE_TRAIN_COIN') it.icon = { atlas: 'popup', frame: 'pop_gift_icon_spacetrain_ticket.png' }
  }
  itemStars(items)

  // กติกา
  const rules: Record<string, number> = {}
  for (const r of gameTable('game_factor')) {
    const k = str(r.factor).trim()
    if (!k.startsWith('SPACE_TRAIN_')) continue
    const v = Number(str(r.val))
    if (Number.isFinite(v)) rules[k.slice(12)] = v
  }

  // ข้อความเกม
  const ui: Record<string, TText> = {}
  const keep = /^(SPACE_TRAIN_(?!\d{4}$)|TUTORIAL_SPACE_TRAIN_|UNIT_CHANGE_SPACE_TRAIN_|NEW_STAGE_SPACE_TRAIN_|EVENT_TITLE_SPACE_TRAIN$|BALANCE_ABOUT_SPACE_COIN$|TEAM_TYPE_SPACE_TRAIN$)/
  for (const k of Object.keys(prop.en)) {
    if (!keep.test(k)) continue
    const en = clean(prop.en[k] ?? ''), th = clean(prop.th[k] || prop.en[k] || '')
    if (en || th) ui[k] = { en, th }
  }
  const item = texts('ITEM')
  ui.TICKET = { en: clean(item.en['ni-28_nm'] ?? 'Train Ticket'), th: clean(item.th['ni-28_nm'] || item.en['ni-28_nm'] || 'Train Ticket') }

  return { current, seasons, maps, stageRewards, ranking, boxes, pools, enemies, rentals, items, rules, ui }
}

/** รางของสเตจเดียว · key = "<map>-<seq>" เช่น 2512-3 · ไม่มี = null */
export function spaceTrainStageLines(key: string): SpaceTrainStageLines | null {
  const m = key.match(/^(\d{4})-(\d{1,2})$/)
  if (!m) return null
  const out: Record<string, StObj[]> = {}
  for (const [id, list] of allLines()) {
    const p = parseLineId(id)
    if (p && p.map === m[1] && p.seq === Number(m[2])) out[id] = list
  }
  return Object.keys(out).length ? { map: m[1], seq: Number(m[2]), lines: out } : null
}

/** key ของทุกสเตจ (สำหรับ emit ไฟล์รายสเตจ) */
export function spaceTrainStageKeys(): string[] {
  const keys = new Set<string>()
  for (const id of allLines().keys()) {
    const p = parseLineId(id)
    if (p) keys.add(`${p.map}-${p.seq}`)
  }
  return [...keys].sort()
}
