// ====================================================
// Rangers Pass (เรนเจอร์พาส) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// พาสรายเดือน: สะสมคะแนนพาส (ภารกิจรายวัน/รายสัปดาห์/พิเศษ) → เลื่อนเลเวล 1–30 → รับรางวัลแถว FREE ทุกคน
//   + แถว PAID (RANGERS PASS) เมื่อซื้อพาส · เลเวลสุดท้ายแล้ว = หีบโบนัสสุ่ม (pass000-bonus) ซ้ำได้เรื่อยๆ
//
// ตารางเกม:
//   rangers_pass_info     level × purchaseType FREE/PAID · รางวัล 2 ช่อง (rewardType/Code/Count/vcItemId/isOnHighlight 1–2)
//   rangers_pass_level    คะแนนที่ต้องใช้ต่อเลเวล (1–30 = 500 · แถว 31 = 600 = หีบโบนัส)
//   rangers_pass_history  ทุกรุ่นของ rangers_pass_info ที่ยังอยู่ใน lerico _raw/ (pipeline ส่วนตัวถอดรุ่นที่ถอดได้ ตั้งแต่ มิ.ย. 2024)
//                         → ชุดรางวัลของซีซั่นก่อนๆ · ซีซั่นของแต่ละรุ่น = ป้อม T_SKIN ในชุดนั้น (towerSkins() ของปฏิทิน)
//   mini_gacha_info       ของในกล่อง pass00x (_r = แถวฟรี สุ่ม · _c = แถวพาส เลือกเอง) — มีแค่ชุดปัจจุบัน
//   lang PROPERTIES       ข้อความในเกม (วิธีเล่น / ชื่อพาส)
//
// ไม่อยู่ในไฟล์เกม: ราคาพาส · คะแนนที่ได้จากภารกิจแต่ละอย่าง · วันเริ่ม/จบซีซั่น → ไม่แสดง
// ====================================================

import { gameTable } from './gameData'
import { clean, ctx, makeItem, texts, type TItem, type TText } from './infinityTower'
import { itemStars } from './specialStage'
import { towerSkins, type TowerSkin } from './calendar'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))

/** รางวัล 1 ช่อง: i = key ของ items ("TYPE:code") · n = จำนวน · h = ช่องเด่น (isOnHighlight) */
export interface RpReward { i: string; n: number; h?: 1 }
/** เลเวล 1 ขั้น: f = แถวฟรี · p = แถวพาส (บางเลเวลให้ 2 อย่าง) */
export interface RpLevel { lv: number; f: RpReward[]; p: RpReward[] }
/** ชุดรางวัล 1 ซีซั่น · s/ym/tw จากป้อมในชุด (ไม่มีป้อม = null) · ts = เวลาไฟล์ขึ้น lerico (ms) */
export interface RpSeason { s: number | null; ym: string | null; tw: string | null; ts: number; levels: RpLevel[] }
/** ของในกล่อง: p = โอกาส (%) */
export interface RpBoxEntry { i: string; n: number; p: number }
/** กล่อง: select = เลือกเอง (ไม่สุ่ม) · pick = ได้กี่อย่าง */
export interface RpBox { select: boolean; pick: number; list: RpBoxEntry[] }
export interface RangersPassData {
  /** คะแนนพาสต่อเลเวล (index 0 = เลเวล 1) · ตัวท้าย = หีบโบนัสหลังเลเวลสุดท้าย */
  points: number[]
  /** หีบโบนัสหลังเลเวลสุดท้าย (รหัสกล่อง) */
  bonus: string | null
  /** ชุดรางวัลทุกซีซั่นที่กู้ได้ (เก่า → ใหม่) · ตัวท้าย = ปัจจุบัน */
  seasons: RpSeason[]
  /** ป้อมพาสทุกซีซั่น + ป้อมลิมิเต็ด (จากปฏิทิน) */
  towers: TowerSkin[]
  items: Record<string, TItem>
  boxes: Record<string, RpBox>
  ui: Record<string, TText>
}

/** ชนิดที่ makeItem ตั้งชื่อ/ไอคอนไม่ถูก */
const ICON: Record<string, TItem['icon']> = {
  GEM: { atlas: 'commonui', frame: 'pop_gift_icon_gem_coin.png' },
  VC_RUBY: { atlas: 'popup', frame: 'pop_gift_icon_00.png' },
  EXP_BOOST: { atlas: 'popup', frame: 'pop_gift_icon_08.png' },
  TALENT_PIECE: { atlas: 'popup', frame: 'pop_gift_icon_leonardtalent.png' },
  CRYSTAL3: { atlas: 'popup', frame: 'lab_crystal03_medium.png' },
  L_SOUL: { atlas: 'popup', frame: 'pop_gift_icon_leonardsoul.png' },
  EXP_GEM: { atlas: 'popup', frame: 'pop_gift_icon_09.png' },
}
/** รหัสไอเทมของชนิดที่ไม่มีรหัสในแถว (ของในกล่อง) → ชื่อ ITEM <code>_nm */
const BASE_CODE: Record<string, string> = { COIN: 'ni-01', VC_RUBY: 'ni-02', RUBY: 'ni-02', HEART: 'ni-04', P_GACHA: 'ni-06', SCND_HEART: 'ni-08', CRYSTAL3: 'ni-14', GEM: 'ni-15', TALENT_PIECE: 'ni-30' }

const UI_KEYS = [
  'EVENT_TITLE_RANGERS_PASS_BUFF', 'FREE_PASS_TITLE', 'PAID_PASS_SEASON_TITLE', 'FREE_PASS_SEASON_TITLE', 'BONUS_PASS_SEASON_TITLE',
  'BALANCE_ABOUT_RANGERS_PASS_POINT', 'BALANCE_ABOUT_RANGERS_PASS_POINT_TITLE', 'PASS_MAX_LEVEL_REWARDS', 'PASS_N_LEVEL_REWARDS',
  'RANGERS_PASS_PURCHASE_SUB_CONTENT', 'PARTIAL_PASS_REWARDS_RECEIVED', 'RANGER_PASS_PACKAGE_NAME',
  'TUTORIAL_PASS_STEP1_TXT', 'TUTORIAL_PASS_STEP2_TXT', 'TUTORIAL_PASS_STEP3_TXT', 'TUTORIAL_PASS_STEP4_TXT', 'TUTORIAL_PASS_STEP5_TXT',
]

let cache: RangersPassData | null = null

export function rangersPassData(): RangersPassData {
  if (cache) return cache
  const info = gameTable('rangers_pass_info')
  if (!info?.length) throw new Error('no rangers_pass_info')
  let levelRows: Row[] = [], history: { ts: number; rows: Row[] }[] = []
  try { levelRows = gameTable('rangers_pass_level') } catch { /* ยังไม่มีตาราง */ }
  try { history = gameTable<{ ts: number; rows: Row[] }>('rangers_pass_history') } catch { /* ยังไม่มีประวัติ */ }

  const c = ctx()
  const itemTx = texts('ITEM')
  const items: Record<string, TItem> = {}
  const keyOf = (type: string, code: string) => {
    const cd = code || BASE_CODE[type] || type
    const k = `${type}:${cd}`
    if (items[k]) return k
    const it = makeItem(type, cd, c)
    if (ICON[type]) it.icon = ICON[type]
    if (type === 'EXP_BOOST') {
      // exp-03_nm = "3days" → ใช้ชื่อเต็ม p-exp-03 (EXP Booster(3days))
      const full = itemTx.en[`p-${cd}_nm`]
      if (full) it.name = { en: clean(full), th: clean(itemTx.th[`p-${cd}_nm`] || full) }
    } else if (type === 'T_SKIN') {
      it.icon = { url: `https://rangers.lerico.net/res/${cd}/${cd}-thum.png` }
      const n = itemTx.en[`${cd}_nm`]
      if (n) it.name = { en: clean(n), th: clean(itemTx.th[`${cd}_nm`] || n) }
    } else if (it.name.en === type || it.name.en === cd) {
      const n = itemTx.en[`${cd}_nm`]
      if (n) it.name = { en: clean(n), th: clean(itemTx.th[`${cd}_nm`] || n) }
    }
    items[k] = it
    return k
  }

  const towers = towerSkins()
  const towerOf = new Map(towers.map(t => [t.id, t]))

  const levelsOf = (rows: Row[]): RpLevel[] => {
    const byLv = new Map<number, RpLevel>()
    for (const r of rows) {
      const lv = num(r.level)
      if (!lv) continue
      const L = byLv.get(lv) ?? { lv, f: [], p: [] }
      byLv.set(lv, L)
      const side = str(r.purchaseType) === 'PAID' ? L.p : L.f
      for (const n of [1, 2]) {
        const type = str(r[`rewardType${n}`])
        if (!type) continue
        side.push({ i: keyOf(type, str(r[`rewardCode${n}`])), n: num(r[`rewardCount${n}`]) ?? 1, ...(num(r[`isOnHighlight${n}`]) ? { h: 1 as const } : {}) })
      }
    }
    return [...byLv.values()].sort((a, b) => a.lv - b.lv)
  }
  const seasonOf = (rows: Row[], ts: number): RpSeason => {
    let tw: string | null = null
    for (const r of rows) for (const n of [1, 2]) if (str(r[`rewardType${n}`]) === 'T_SKIN') tw ??= str(r[`rewardCode${n}`])
    const t = tw ? towerOf.get(tw) : undefined
    return { s: t?.s ?? null, ym: t?.ym ?? null, tw, ts, levels: levelsOf(rows) }
  }

  // ชุดรางวัล: ประวัติ (ถ้ามี) + ชุดปัจจุบันต่อท้าย ถ้ายังไม่ใช่ตัวท้ายของประวัติ
  const same = (a: Row[], b: Row[]) => JSON.stringify(a) === JSON.stringify(b)
  const list = [...history].sort((a, b) => a.ts - b.ts)
  if (!list.length || !same(list.at(-1)!.rows, info)) list.push({ ts: list.at(-1)?.ts ?? 0, rows: info })
  const seasons = list.map(v => seasonOf(v.rows, v.ts))

  // กล่อง: ทุกกล่องที่ชุดรางวัลอ้างถึง + หีบโบนัส
  const points = levelRows.map(r => ({ lv: num(r.level) ?? 0, p: num(r.passPoint) ?? 0 })).filter(r => r.lv > 0).sort((a, b) => a.lv - b.lv).map(r => r.p)
  const boxRows = new Map(gameTable('mini_gacha_info').map(r => [str(r.gacha_id), r]))
  const bonus = boxRows.has('pass000-bonus') ? 'pass000-bonus' : null
  const boxCodes = new Set<string>(bonus ? [bonus] : [])
  for (const s of seasons) for (const L of s.levels) for (const r of [...L.f, ...L.p]) if (r.i.startsWith('MINI_GACHA:')) boxCodes.add(r.i.slice(11))
  if (bonus) keyOf('MINI_GACHA', bonus)
  const boxes: Record<string, RpBox> = {}
  for (const code of boxCodes) {
    const r = boxRows.get(code)
    if (!r) continue
    let raw: Row[] = []
    try { raw = JSON.parse(str(r.reward_info) || '[]') } catch { continue }
    const total = raw.reduce((a, x) => a + (num(x.prob) ?? 0), 0) || 1
    boxes[code] = {
      select: num(r.selectable) === 1,
      pick: num(r.pick_cnt) ?? 1,
      list: raw.map(x => ({ i: keyOf(str(x.rewardType), str(x.rewardCode)), n: num(x.amount) ?? 1, p: Math.round((num(x.prob) ?? 0) / total * 10000) / 100 })),
    }
  }
  itemStars(items)

  const prop = texts('PROPERTIES')
  const ui: Record<string, TText> = {}
  for (const k of UI_KEYS) {
    const en = clean(prop.en[k] ?? ''), th = clean(prop.th[k] || prop.en[k] || '')
    if (en || th) ui[k] = { en, th }
  }

  cache = { points, bonus, seasons, towers: [...towers].sort((a, b) => a.ym.localeCompare(b.ym) || a.id.localeCompare(b.id)), items, boxes, ui }
  return cache
}
