// ====================================================
// Materials Book (สมุดวัตถุดิบ) — วัตถุดิบวิวัฒนาการทุกชิ้น (game_item.itemType = EV_MTRL) จากข้อมูลเกมของเรา
// (Node-only, ใช้ตอน build)
//
// ตารางเกม:
//   game_item          ชื่อ/คำอธิบาย (ITEM <code>_nm / _desc) · เกรด (★) · แปรรูป extractionCrystal1–3Gain
//                      · ผลิตในแล็บ (exposureLab = 1): productionExecuteTime (นาที) · productionCrystal1–3Cost · maxProductionMultiple
//   unit_evln_mtrl     สูตรอัพเกรด: unitCode = ร่างก่อนอัพเกรด · evolveMaterialType = แบบอัพเกรด · count = จำนวน
//                      ร่างที่ได้ = unit.unitCodeAfterEvolution / …Transcendence / …Hyper (ELEMENT = ร่างเดิมปลดธาตุ · SWITCH_* ไม่มีในตาราง)
//   ของที่ได้จากด่าน   ใช้ดัชนีชุดเดียวกับหน้าด่าน (ชื่อ/ลำดับด่านตรงกัน):
//                      stage (Main) · special_stage(+_reward) · advent_stage_reward · endless_* (หอคอย) ·
//                      event_stage_reward_table (รางวัลคะแนน/อันดับต่อครั้ง) · space_train_reward_box_data (กล่องดาว)
//   mini_gacha_info    กล่อง (MINI_GACHA) ที่ด่านให้ → ของในกล่อง (reward_info) — แสดงเป็น 2 ขั้น ได้กล่อง → สุ่มของจากกล่อง
//
// ไม่แสดง (ยังยืนยันความหมายไม่ได้): ราคาขาย (effectAmount / rewardAmount) · โอกาสดรอปของด่าน · น้ำหนักสุ่มในกล่อง
// โบนัสแปรรูปตามเลเวลห้องแปรรูป (ตาราง lab_level_extract) ยังไม่อยู่ในข้อมูลของเรา/ยังไม่รู้วิธีคิด → แสดงค่าพื้นฐานต่อชิ้น
//
// ไฟล์ที่ได้: /data/materials-book.json (รายการ — เบา) + /data/materials-book/<code>.json (รายละเอียดทีละชิ้น)
// ====================================================

import fs from 'fs'
import path from 'path'
import { gameTable } from './gameData'
import { ctx, makeItem, pick, texts, towerIndex, unitDisplayName, type TIcon, type TItem, type TText } from './infinityTower'
import { mainStageIndex, STAGE_MODES } from './mainStage'
import { specialStageIndex } from './specialStage'
import { adventStageIndex } from './adventStage'
import { eventSeasonNos, eventSeasonRewards } from './eventStage'
import { spaceTrainIndex } from './spaceTrain'
import { isHiddenRanger } from './hiddenRangers'

type Row = Record<string, unknown>
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const str = (v: unknown): string => (v == null ? '' : String(v))

/** หมวด (จัดตามชุดรหัสของเกม) */
export type MatCat = 'potion' | 'rune' | 'gem' | 'special' | 'potential' | 'event' | 'legacy'
export const MAT_CATS: MatCat[] = ['potion', 'rune', 'gem', 'special', 'potential', 'event', 'legacy']

/** แบบอัพเกรด (unit_evln_mtrl.evolveMaterialType) */
export type EvoKind = 'EVOLUTION' | 'TRANSCEND' | 'HYPER' | 'ELEMENT' | 'SWITCH_TRANSCEND' | 'SWITCH_HYPER'
export const EVO_KINDS: EvoKind[] = ['EVOLUTION', 'TRANSCEND', 'HYPER', 'ELEMENT', 'SWITCH_TRANSCEND', 'SWITCH_HYPER']

/** โหมดที่ให้ของ */
export type SrcMode = 'main-normal' | 'main-hard' | 'main-extreme' | 'special' | 'advent' | 'tower' | 'event' | 'train'

/** รายการ (ไฟล์รวม) */
export interface MatListItem {
  c: string
  /** เกรด ★ */
  g: number
  cat: MatCat
  name: TText
  /** ผลิตในแล็บได้ (exposureLab = 1) */
  lab?: 1
  /** จำนวนเรนเจอร์ (ร่างก่อนอัพเกรด) ที่ใช้ชิ้นนี้ */
  use: number
  /** จำนวนโหมดที่ให้ชิ้นนี้ (ตรง + ผ่านกล่อง) */
  src: number
}
export interface MaterialsBookList { items: MatListItem[] }

/** ด่าน/จุดที่ให้ของ: c = รหัส (ลิงก์ไปหน้าโหมด) · l = ป้าย · off = ปิดในเกมแล้ว */
export interface MatSpot { c: string; l: TText; off?: 1 }
/**
 * กลุ่มแหล่งที่มา (โหมด + ชนิดรางวัล + กล่อง)
 * k: drop = ของที่อาจได้รับ · first = เคลียร์ครั้งแรก · clear = รางวัลผ่านชั้น · mission = ภารกิจ
 *    point = รางวัลคะแนนสะสม · rank = รางวัลอันดับ · box = กล่องดาว (รถไฟอวกาศ)
 * box = รหัสกล่อง (MINI_GACHA) — มี = ด่านให้กล่อง แล้วชิ้นนี้สุ่มออกจากกล่อง
 * amt = จำนวนต่อครั้ง [ต่ำสุด, สูงสุด] (ของในกล่อง = จำนวนเมื่อสุ่มได้ชิ้นนี้)
 */
export interface MatSource { m: SrcMode; k: string; box?: string; amt: [number, number]; at: MatSpot[] }
export interface MatBox {
  name: TText
  icon: TIcon | null
  /** จำนวนชนิดของในกล่อง */
  n: number
  /** เลือกเองได้ (mini_gacha_info.selectable) */
  sel?: 1
  /** ของในกล่อง (ไม่มีโอกาส/น้ำหนัก) */
  items: { c: string; a: number }[]
}
/** สูตรที่ใช้ชิ้นนี้: from → to · n = จำนวนที่ใช้ · d = มีหน้ารายละเอียดเรนเจอร์ (Ranger Book) */
export interface MatUse { k: EvoKind; from: string; to: string | null; n: number; d?: 1; dt?: 1 }
export interface MaterialDetail {
  c: string
  desc: TText
  /** แปรรูป: คริสตัลระดับล่าง / กลาง / สูง ต่อ 1 ชิ้น (ค่าพื้นฐาน) */
  ex: [number, number, number]
  /** ผลิตในแล็บ: t = นาที · cost = คริสตัล 3 ระดับ · max = ผลิตได้สูงสุดต่อครั้ง */
  prod: { t: number; cost: [number, number, number]; max: number } | null
  src: MatSource[]
  boxes: Record<string, MatBox>
  /** ของในกล่อง (ชื่อ/รูป) — key = รหัสไอเทม */
  boxItems: Record<string, { name: TText; icon: TIcon | null }>
  used: MatUse[]
  /** ชื่อเรนเจอร์ที่อ้างใน used */
  units: Record<string, TText>
}

function catOf(code: string): MatCat {
  if (/^ev-[123]0\d$/.test(code)) return 'potion'
  if (/^ev-\d{1,2}$/.test(code)) return 'legacy'
  if (/^uv-0\d\d$/.test(code)) return 'rune'
  if (/^uv-9\d\d$/.test(code)) return 'gem'
  if (/^uv-1\d\d$/.test(code)) return 'event'
  if (/^pt-/.test(code)) return 'potential'
  return 'special'
}

/** ชื่อบรรทัดเดียว (ไทยต่อกัน · อังกฤษเว้นวรรค) */
const oneLine = (t: TText): TText => ({
  en: t.en.replace(/\s+/g, ' ').trim(),
  th: t.th.replace(/\\n|\r?\n/g, '').replace(/\s+/g, ' ').trim(),
})

/** รหัสเรนเจอร์ที่มีหน้ารายละเอียด (Ranger Book — .data/db/ranger-book.json ของ sync-rangers) · ไม่มีไฟล์ = null */
function rangerBookIds(): Set<string> | null {
  try {
    const f = path.join(process.cwd(), process.env.DATA_DB_DIR ?? '.data/db', 'ranger-book.json')
    const rows = JSON.parse(fs.readFileSync(f, 'utf8')) as { id: string }[]
    return new Set(rows.map(r => r.id))
  } catch { return null }
}

interface Built { list: MaterialsBookList; detail: Map<string, MaterialDetail> }
let cache: Built | null = null

export function materialsBook(): Built {
  if (cache) return cache
  const c = ctx()
  const itemTx = texts('ITEM')
  const rows = gameTable('game_item').filter(r => str(r.itemType) === 'EV_MTRL')
  const codes = new Set(rows.map(r => str(r.itemCode)))

  // ── กล่อง: รหัสกล่อง → ของ (เฉพาะกล่องที่มีวัตถุดิบ) ──
  const boxRows = new Map(gameTable('mini_gacha_info').map(r => [str(r.gacha_id), r]))
  const boxContent = new Map<string, { c: string; a: number; t: string }[]>()
  const boxHas = (id: string) => {
    if (boxContent.has(id)) return boxContent.get(id)!
    const r = boxRows.get(id)
    let list: { c: string; a: number; t: string }[] = []
    try { list = (JSON.parse(str(r?.reward_info) || '[]') as Row[]).map(x => ({ c: str(x.rewardCode), a: num(x.amount) || 1, t: str(x.rewardType) })) } catch { /* ข้อมูลกล่องเสีย */ }
    boxContent.set(id, list)
    return list
  }

  // ── แหล่งที่มา: item → key กลุ่ม → กลุ่ม ──
  const srcOf = new Map<string, Map<string, MatSource>>()
  const add = (item: string, m: SrcMode, k: string, amount: number, spot: MatSpot, box?: string) => {
    if (!codes.has(item)) return
    const key = `${m}|${k}|${box ?? ''}`
    const g = srcOf.get(item) ?? new Map<string, MatSource>()
    srcOf.set(item, g)
    let s = g.get(key)
    if (!s) { s = { m, k, ...(box ? { box } : {}), amt: [amount, amount], at: [] }; g.set(key, s) }
    s.amt = [Math.min(s.amt[0], amount), Math.max(s.amt[1], amount)]
    if (!s.at.some(a => a.c === spot.c)) s.at.push(spot)
  }
  /**
   * รางวัล 1 อย่าง (key ของดัชนี "TYPE:code") — กล่องที่มีวัตถุดิบ = แตกเป็นของในกล่อง
   * ดูที่รหัสไอเทม ไม่ดูชนิด: วัสดุเกียร์ hv-gear01–03 เป็น EV_MTRL ใน game_item แต่ตารางรางวัลเขียนชนิดเป็น
   * UNLIMIT_MATRL / SWITCH_MATRL / SKILL_PLUS_MATRL
   */
  const reward = (key: string, amount: number, m: SrcMode, k: string, spot: MatSpot) => {
    const i = key.indexOf(':')
    const type = key.slice(0, i), code = key.slice(i + 1)
    if (type === 'MINI_GACHA') { for (const x of boxHas(code)) add(x.c, m, k, x.a, spot, code) } else add(code, m, k, amount, spot)
  }
  const T = (en: string, th: string): TText => ({ en, th })

  // Main Stage — ปกติ / Hard / Extreme (ป้าย "พื้นที่-ด่าน" แบบหน้า /main-stage)
  try {
    const ms = mainStageIndex()
    for (const mode of STAGE_MODES) for (const a of ms.modes[mode]) for (const s of a.stages) {
      const spot = { c: s.code, l: T(`${a.no}-${s.idx}`, `${a.no}-${s.idx}`) }
      const m = `main-${mode}` as SrcMode
      for (const r of s.drops) reward(r.item, r.amount, m, 'drop', spot)
      for (const r of s.first) reward(r.item, r.amount, m, 'first', spot)
    }
  } catch (e) { console.warn('  ! materials-book: main stage —', e instanceof Error ? e.message : e) }

  // Special Stage — ดาว + ลำดับด่าน
  try {
    const areas = specialStageIndex().areas
    // ดาวชื่อซ้ำ (ดาวประจำสัปดาห์ + ดาวช่วงอีเว้นท์ชื่อเดียวกัน) → ต่อท้าย "(อีเว้นท์)" ที่ดาวแบบช่วงเวลา (PERIOD)
    const nameCount = new Map<string, number>()
    for (const a of areas) nameCount.set(a.name.en, (nameCount.get(a.name.en) ?? 0) + 1)
    for (const a of areas) for (const s of a.stages) {
      const ev = (nameCount.get(a.name.en) ?? 0) > 1 && a.open === 'PERIOD'
      const l = { en: `${a.name.en}${ev ? ' (Event)' : ''} ${s.idx}`, th: `${a.name.th}${ev ? ' (อีเว้นท์)' : ''} ${s.idx}` }
      const spot: MatSpot = { c: s.code, l, ...(a.useable ? {} : { off: 1 as const }) }
      for (const r of s.drops) reward(r.item, r.amount, 'special', 'drop', spot)
      for (const r of s.first) reward(r.item, r.amount, 'special', 'first', spot)
    }
  } catch (e) { console.warn('  ! materials-book: special stage —', e instanceof Error ? e.message : e) }

  // Advent Stage — พื้นที่ + ระดับ
  try {
    const DIFF: Record<string, TText> = {
      very_easy: T('Very Easy', 'ง่ายมาก'), easy: T('Easy', 'ง่าย'), normal: T('Normal', 'ปกติ'), hard: T('Hard', 'ยาก'), very_hard: T('Very Hard', 'ยากมาก'),
    }
    for (const a of adventStageIndex().areas) for (const s of a.stages) {
      const d = DIFF[s.diff] ?? T(s.diff, s.diff)
      // หลายระดับของพื้นที่เดียวกัน → รวมเป็นชิปเดียวตอนประกอบ (collapseAdvent)
      const spot = { c: s.code, l: { en: `${a.name.en} · ${d.en}`, th: `${a.name.th} · ${d.th}` }, g: a.code, gl: a.name }
      for (const r of s.drops) reward(r.item, r.amount, 'advent', 'drop', spot)
      for (const r of s.first) reward(r.item, r.amount, 'advent', 'first', spot)
    }
  } catch (e) { console.warn('  ! materials-book: advent stage —', e instanceof Error ? e.message : e) }

  // Infinity Tower — รางวัลผ่านชั้น + ภารกิจ (c = เลขชั้น → /infinity-tower?f=<no>)
  try {
    for (const f of towerIndex().floors) {
      const spot = { c: String(f.no), l: T(`${f.no}F`, `ชั้น ${f.no}`) }
      if (f.reward.item) reward(f.reward.item.item, f.reward.item.amount, 'tower', 'clear', spot)
      for (const ms of f.missions) reward(ms.reward.item, ms.reward.amount, 'tower', 'mission', spot)
    }
  } catch (e) { console.warn('  ! materials-book: tower —', e instanceof Error ? e.message : e) }

  // Event Stage — รางวัลคะแนนสะสม / อันดับ ต่อครั้ง (c = ครั้งที่ → /event-stage?s=<no>)
  try {
    for (const no of eventSeasonNos().sort((a, b) => a - b)) {
      const r = eventSeasonRewards(no)
      if (!r) continue
      const spot = { c: String(no), l: T(`#${no}`, `ครั้งที่ ${no}`) }
      for (const t of r.point) for (const x of t.rewards) reward(x.item, x.amount, 'event', 'point', spot)
      for (const t of [...r.personal, ...r.guild]) for (const x of t.rewards) reward(x.item, x.amount, 'event', 'rank', spot)
    }
  } catch (e) { console.warn('  ! materials-book: event stage —', e instanceof Error ? e.message : e) }

  // Space Train — กล่องดาว (ระดับ + ชนิดกล่อง)
  try {
    const DIFF: Record<string, TText> = { EASY: T('Easy', 'ง่าย'), NORMAL: T('Normal', 'ปกติ'), HARD: T('Hard', 'ยาก') }
    for (const b of spaceTrainIndex().boxes) {
      const d = DIFF[b.diff] ?? T(b.diff, b.diff)
      const kind = b.type === 'RARE' ? T('Rare box', 'กล่องหายาก') : T('Normal box', 'กล่องธรรมดา')
      const spot = { c: `${b.diff}-${b.type}`, l: { en: `${d.en} · ${kind.en}`, th: `${d.th} · ${kind.th}` } }
      for (const x of b.rewards) reward(x.item, x.amount, 'train', 'box', spot)
    }
  } catch (e) { console.warn('  ! materials-book: space train —', e instanceof Error ? e.message : e) }

  // ── สูตรที่ใช้ชิ้นนี้ (reverse lookup จาก unit_evln_mtrl) ──
  const units = c.units
  const book = rangerBookIds()
  const hasPage = (code: string) => !isHiddenRanger(code) && (book ? book.has(code) : str(units.get(code)?.unitIdentityType) === 'RANGERS')
  const targetOf = (u: Row | undefined, k: string): string | null => {
    if (!u) return null
    const t = k === 'EVOLUTION' ? str(u.unitCodeAfterEvolution)
      : k === 'TRANSCEND' ? str(u.unitCodeAfterTranscendence)
        : k === 'HYPER' ? str(u.unitCodeAfterHyper)
          : k === 'ELEMENT' ? str(u.unitCode) : ''
    return t || null
  }
  const usedOf = new Map<string, MatUse[]>()
  for (const r of gameTable('unit_evln_mtrl')) {
    const mat = str(r.materialItemCode)
    if (!codes.has(mat)) continue
    const from = str(r.unitCode)
    if (isHiddenRanger(from)) continue
    const k = str(r.evolveMaterialType) as EvoKind
    const to = targetOf(units.get(from), k)
    const use: MatUse = { k, from, to, n: num(r.count), ...(hasPage(from) ? { d: 1 as const } : {}), ...(to && to !== from && hasPage(to) ? { dt: 1 as const } : {}) }
    const list = usedOf.get(mat) ?? []
    list.push(use)
    usedOf.set(mat, list)
  }

  // ── ประกอบ ──
  const SRC_ORDER: SrcMode[] = ['main-normal', 'main-hard', 'main-extreme', 'special', 'advent', 'tower', 'event', 'train']
  const K_ORDER = ['first', 'clear', 'drop', 'mission', 'point', 'rank', 'box']
  const items: MatListItem[] = []
  const detail = new Map<string, MaterialDetail>()
  const sorted = rows.slice().sort((a, b) => MAT_CATS.indexOf(catOf(str(a.itemCode))) - MAT_CATS.indexOf(catOf(str(b.itemCode)))
    // ใหม่ → เก่า: เลขรหัสมากกว่า = ไอเทมที่เพิ่มทีหลัง (คอลัมน์ created ในเกมว่าง/ซ้ำเกินไปใช้ไม่ได้)
    || str(b.itemCode).localeCompare(str(a.itemCode), 'en', { numeric: true }))
  /** สเตจจุติ: ระดับต่างๆ ของพื้นที่เดียวกัน → ชิปเดียว "พื้นที่ · N ระดับ" (ลิงก์ไประดับแรกที่ให้ของ) */
  const collapseAdvent = (s: MatSource): MatSource => {
    type G = MatSpot & { g?: string; gl?: TText }
    const out: MatSpot[] = []
    const byArea = new Map<string, G[]>()
    for (const a of s.at as G[]) {
      if (!a.g) { out.push(a); continue }
      if (!byArea.has(a.g)) byArea.set(a.g, [])
      byArea.get(a.g)!.push(a)
    }
    for (const list of byArea.values()) {
      const [f] = list
      out.push(list.length > 1 && f.gl
        ? { c: f.c, l: { en: `${f.gl.en} · ${list.length} levels`, th: `${f.gl.th} · ${list.length} ระดับ` } }
        : { c: f.c, l: f.l })
    }
    return { ...s, at: out }
  }
  for (const r of sorted) {
    const code = str(r.itemCode)
    const name = oneLine(pick(itemTx, `${code}_nm`, code))
    const src = [...(srcOf.get(code)?.values() ?? [])].map(s => (s.m === 'advent' ? collapseAdvent(s) : s)).sort((a, b) =>
      SRC_ORDER.indexOf(a.m) - SRC_ORDER.indexOf(b.m) || K_ORDER.indexOf(a.k) - K_ORDER.indexOf(b.k) || (a.box ? 1 : 0) - (b.box ? 1 : 0) || str(a.box).localeCompare(str(b.box)))
    const used = (usedOf.get(code) ?? []).sort((a, b) => EVO_KINDS.indexOf(a.k) - EVO_KINDS.indexOf(b.k) || b.from.localeCompare(a.from, 'en', { numeric: true }))  // ใหม่ → เก่า (เลขรหัสเรนเจอร์มาก = ออกทีหลัง)
    const boxes: Record<string, MatBox> = {}
    const boxItems: MaterialDetail['boxItems'] = {}
    for (const s of src) {
      if (!s.box || boxes[s.box]) continue
      const it = makeItem('MINI_GACHA', s.box, c)
      const list = boxHas(s.box)
      boxes[s.box] = {
        name: oneLine(it.name), icon: it.icon, n: list.length,
        ...(num(boxRows.get(s.box)?.selectable) === 1 ? { sel: 1 as const } : {}),
        items: list.map(x => ({ c: `${x.t}:${x.c}`, a: x.a })),
      }
      for (const x of list) {
        const key = `${x.t}:${x.c}`
        if (boxItems[key]) continue
        const bi: TItem = makeItem(x.t, x.c, c)
        boxItems[key] = { name: oneLine(bi.name), icon: bi.icon }
      }
    }
    const unitNames: Record<string, TText> = {}
    for (const u of used) for (const uc of [u.from, u.to]) if (uc && !unitNames[uc]) unitNames[uc] = oneLine(unitDisplayName(uc, c))
    const lab = num(r.exposureLab) === 1
    const desc = pick(itemTx, `${code}_desc`, '')
    detail.set(code, {
      c: code,
      desc: { en: desc.en, th: desc.th },
      ex: [num(r.extractionCrystal1Gain), num(r.extractionCrystal2Gain), num(r.extractionCrystal3Gain)],
      prod: lab ? {
        t: num(r.productionExecuteTime),
        cost: [num(r.productionCrystal1Cost), num(r.productionCrystal2Cost), num(r.productionCrystal3Cost)],
        max: num(r.maxProductionMultiple),
      } : null,
      src, boxes, boxItems, used, units: unitNames,
    })
    items.push({
      c: code, g: num(r.grade), cat: catOf(code), name,
      ...(lab ? { lab: 1 as const } : {}),
      use: new Set(used.map(u => u.from)).size,
      src: new Set(src.map(s => s.m)).size,
    })
  }
  cache = { list: { items }, detail }
  return cache
}

export const materialsBookList = () => materialsBook().list
export const materialDetail = (code: string) => materialsBook().detail.get(code) ?? null
export const materialCodes = () => materialsBook().list.items.map(i => i.c)
