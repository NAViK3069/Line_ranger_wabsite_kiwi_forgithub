// ====================================================
// Calendar (ปฏิทินอีเว้นท์) — รวมทุกอย่างที่เกิดในแต่ละเดือนเป็นไฟล์เดียว /data/calendar.json
//   ใช้ที่หน้า /calendar · สร้างตอน emit (scripts/emit-data.ts → /api/calendar) — รันเฉพาะตอน build
//
// ที่มาของแต่ละอย่าง + ความมั่นใจ (c):
//   'a' = เกมประกาศแล้ว (แอดมินใส่จากประกาศในเกม — content/calendar-notes.json)
//   'd' = พบในข้อมูลเดือนนี้ (อยู่ในไฟล์เกม/ไฟล์ทรัพยากรแล้ว)
//   'p' = คาดจากรอบเดิม (เดือนข้างหน้าที่ยังไม่มีข้อมูล — เดาจากรอบที่ผ่านมา)
//
//   • เรนเจอร์ใหม่: ตาราง unit ไม่มีวันออก → ใช้ "วันที่โฟลเดอร์ไฟล์ของตัวนั้นขึ้น lerico" (/data/res/root-units.json)
//     ไฟล์ขึ้นราวสิ้นเดือนก่อนตัวออก → วันที่ ≥ 20 นับเป็นเดือนถัดไป · ทั้งสายวิวัฒนาการนับเป็นตัวเดียว (ใช้วันแรกสุด)
//     โฟลเดอร์เก่าบางอันถูกแก้ไฟล์ทีหลัง (วันที่เลื่อนไปข้างหน้า) → รหัสเรียงตามลำดับออก จึงบังคับให้ไม่ช้ากว่าตัวรหัสถัดไป
//     เฉพาะตัวที่อยู่ในตาราง unit แล้ว (ตัวที่มีแค่ไฟล์ล่วงหน้า/ซ่อนไว้ ไม่นับ)
//   • เกียร์ใหม่: รหัสเกียร์ชุดพิเศษมีปี-เดือนในตัว (eq_2508_wpn_08 = ส.ค. 2025) · ชุดที่ไม่มีเลขเดือนไม่ใส่
//   • สเตจอีเว้นท์ / อีเว้นท์กิลด์เหรด (คอลแลบ) / รถไฟอวกาศ / เขาวงกต / ดาวสเตจพิเศษที่มีช่วงวัน: จากตารางเกม
//   • เดือนข้างหน้า: ธาตุสเตจอีเว้นท์วน ไฟ→ไม้→น้ำ · อีเว้นท์เหรด/รถไฟอวกาศเดือนคู่ · ธีม (ครบรอบ/คริสต์มาส…) ที่มีเดือนเดียวกันทั้ง 2 ปีก่อน
// ====================================================

import fs from 'fs'
import path from 'path'
import { gameEvolveChain, gameTable } from './gameData'
import { pick, texts, type TText } from './infinityTower'
import { eventStageIndex } from './eventStage'
import { guildRaidIndex } from './guildRaid'
import { spaceTrainIndex } from './spaceTrain'
import { labyrinthIndex } from './labyrinth'
import { specialStageIndex } from './specialStage'
import { isHiddenRanger } from './hiddenRangers'
import { cleanUnitName } from './unitName'

export type CalConf = 'a' | 'd' | 'p'
export type CalTag = 'collab' | 'anniv' | 'newyear' | 'summer' | 'moon' | 'xmas' | 'halloween'

/** g = ดาวของร่างแรก (รูปที่แสดง) · gm = ดาวสูงสุดในสาย · fc = ตำแหน่งหน้าในรูป -thum [x จากซ้าย, y จากล่าง] (ซูมการ์ดแบบเทียร์ลิสต์) */
export interface CalUnit { id: string; n: TText; g: number; gm: number; el: string; t: string; f: number; fc?: [number, number] }
/** w = ค่า Switchable ของเกียร์ (STR/AGI/INT หรือธาตุ FIRE/WATER/TREE/LIGHT/DARK) จาก .data/db/gear-book.json */
export interface CalGear { id: string; n: TText; g: number; s: 'WPN' | 'AMR' | 'ACC'; w?: string }
export interface CalNote {
  kind: 'rerun' | 'rateup' | 'gacha' | 'event' | 'collab' | 'other'
  title: TText
  /** วันเริ่ม-จบอีเว้นท์ (YYYY-MM-DD) — คนละอย่างกับวันที่ประกาศ */
  start?: string
  end?: string
  /** วันที่เกมประกาศ (YYYY-MM-DD) */
  notice?: string
  units?: string[]
}
export interface CalMonth {
  ev?: { no: number; el: string; boss: string; c: CalConf }
  gr?: { name: TText | null; guardian: string | null; c: CalConf }
  st?: { no: number | null; c: CalConf }
  lab?: { no: number; c: CalConf }
  sp?: { code: string; name: TText; from: number; to: number; c: CalConf }[]
  tags?: { k: CalTag; c: CalConf }[]
  notes?: (CalNote & { c: CalConf })[]
  /** มีเรนเจอร์/เกียร์ที่คาดว่าจะมา (เดือนข้างหน้า) */
  pu?: boolean
  /** แบนเนอร์ทีมคอลแลบของเกม (เฟรมใน res/group_buff_pvp_pannel เช่น ab701_team_2508.png) */
  bn?: string
  /** สกินป้อม (lerico res/twrNN) — s = ซีซั่น Rangers Pass ที่แจกป้อมนี้ (ไม่มี = ป้อมพิเศษ เช่น ป้อมลิมิเต็ด) */
  tw?: { id: string; n: TText; s?: number }[]
}
export interface CalendarData {
  gen: string
  /** เดือนปัจจุบันตอนสร้างไฟล์ (เวลาไทย) "YYYYMM" — เดือนหลังจากนี้ที่ไม่มีข้อมูล = คาดจากรอบเดิม */
  now: string
  years: number[]
  months: Record<string, CalMonth>
  units: Record<string, CalUnit[]>
  gears: Record<string, CalGear[]>
}

const FIRST_YEAR = 2019
const MON: Record<string, number> = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 }
const ym = (y: number, m: number) => `${y}${String(m).padStart(2, '0')}`
const addMonth = (k: string, n: number) => {
  const t = Number(k.slice(0, 4)) * 12 + Number(k.slice(4)) - 1 + n
  return ym(Math.floor(t / 12), (t % 12) + 1)
}
/** วันที่ (ms) → "YYYYMM" ตามเวลาไทย */
const ymOfMs = (ms: number) => {
  const d = new Date(ms + 7 * 3600_000)
  return ym(d.getUTCFullYear(), d.getUTCMonth() + 1)
}

/** "31-Jul-2025 15:59" → เดือนที่ตัวออก (ไฟล์ขึ้นตั้งแต่วันที่ 20 = เดือนถัดไป) */
function releaseYm(date: string): string | null {
  const m = date.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/)
  if (!m || !MON[m[2]]) return null
  const k = ym(Number(m[3]), MON[m[2]])
  return Number(m[1]) >= 20 ? addMonth(k, 1) : k
}

const ROOT = process.cwd()
function readJson<T>(rel: string): T | null {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T } catch { return null }
}

const ELEM: Record<string, string> = { tree: 'wood', wood: 'wood', fire: 'fire', water: 'water', light: 'light', dark: 'dark' }
const numOf = (code: string) => Number(code.match(/^u(\d+)/)?.[1] ?? NaN)
/** ตระกูลรหัส (u1xxx / u2xxx / 3 หลัก …) — ลำดับออกเรียงกันภายในตระกูลเดียวกัน */
const family = (code: string) => { const d = code.match(/^u(\d+)/)?.[1] ?? ''; return `${d.length}:${d[0]}` }

// ── เรนเจอร์ใหม่รายเดือน ──
/** ธาตุสเตจอีเว้นท์ → fire/water/wood/light/dark · ไร้ธาตุ (none/อื่นๆ) = '' */
const elOf = (e: string) => { const x = ELEM[e] ?? e; return ['fire', 'water', 'wood', 'light', 'dark'].includes(x) ? x : '' }

function buildUnits(): Record<string, CalUnit[]> {
  const res = readJson<{ entries: { name: string; date: string }[] }>('public/data/res/root-units.json')
  if (!res?.entries?.length) return {}
  const dirDate = new Map(res.entries.map(e => [e.name, e.date]))
  const units = new Map((gameTable('unit') as Record<string, unknown>[]).map(u => [String(u.unitCode), u]))
  const tx = texts('UNIT')

  // สายวิวัฒนาการ → ตัวแรกของสาย = ตัวแทน · เดือน = วันที่โฟลเดอร์เร็วสุดในสาย
  const chains = new Map<string, { root: string; ids: string[]; ym: string; noGacha?: boolean }>()
  for (const [code, u] of units) {
    // เลียวนาร์ด (ไว้อัพเกรด) ไม่ใช่เรนเจอร์ใหม่
    if (u.unitIdentityType !== 'RANGERS' || !/^u\d{3,4}[a-z]-/.test(code) || /-leonard/.test(code) || isHiddenRanger(code)) continue
    const chain = gameEvolveChain(code)
    const ids = chain.length ? chain : [code]
    const root = ids[0]
    if (chains.has(root)) continue
    let best: string | null = null
    for (const id of ids) {
      const d = dirDate.get(id)
      const k = d ? releaseYm(d) : null
      if (k && (!best || k < best)) best = k
    }
    if (best) chains.set(root, { root, ids, ym: best })
  }

  // ไม่ให้ตัวรหัสเก่ากว่าออกช้ากว่าตัวรหัสใหม่กว่า (โฟลเดอร์เก่าที่ถูกแก้ไฟล์ทีหลัง)
  const byFam = new Map<string, { root: string; ym: string }[]>()
  // เฉพาะชุดหลัก u1xxx ที่รหัสเรียงตามลำดับออก (u2xxx/u3xxx เป็นชุดพิเศษ รหัสไม่เรียงตามเวลา → เชื่อวันที่ตรงๆ)
  for (const c of chains.values()) {
    const f = family(c.root)
    if (f !== '4:1') continue
    if (!byFam.has(f)) byFam.set(f, [])
    byFam.get(f)!.push(c)
  }
  for (const list of byFam.values()) {
    list.sort((a, b) => numOf(b.root) - numOf(a.root))
    // รหัสถูกจองล่วงหน้าเป็นช่วงได้ (เช่น ทหารเสือ u1390 ออก พ.ค. 2024 หลังคอลแลบ u1396 ที่ออก เม.ย.) → ช้ากว่ากันไม่เกิน 2 เดือนถือว่าจริง
    // ช้ากว่าเกินนั้น = โฟลเดอร์เก่าถูกแก้ไฟล์ทีหลัง → ดึงกลับมาเท่าตัวรหัสถัดไป
    const idx = (k: string) => Number(k.slice(0, 4)) * 12 + Number(k.slice(4))
    let min = '999999'
    for (const c of list) {
      if (c.ym > min && idx(c.ym) - idx(min) > 2) c.ym = min
      else if (c.ym < min) min = c.ym
    }
  }

  // ตู้กาชาเล็กรายเดือนของเกม (mini_gacha_info: mg_m_ranger_YYMM_N) = เดือนที่ขายจริง → เชื่อกว่าวันที่โฟลเดอร์
  //   (มีตั้งแต่ 2021-12 · ตรงกับวันที่โฟลเดอร์ 208/211 ตัว · ต่างกันแค่ชุดเบสบอล มี.ค. 2023 ที่อัปไฟล์ปลายเดือน)
  const gachaYm = new Map<string, string>()
  for (const r of gameTable('mini_gacha_info') as Record<string, unknown>[]) {
    const k = String(r.gacha_id ?? '').match(/ranger_(\d{4})_/)
    if (!k) continue
    let info: { rewardType?: string; rewardCode?: string }[] = []
    try { info = JSON.parse(String(r.reward_info ?? '[]')) } catch { continue }
    const ids = [...new Set(info.filter(x => x.rewardType === 'UNIT' && x.rewardCode).map(x => x.rewardCode!))]
    if (ids.length > 8) continue   // ตู้รวมหลายเดือน ไม่ใช่ตู้ตัวใหม่
    for (const id of ids) { const ym = `20${k[1]}`; const o = gachaYm.get(id); if (!o || ym < o) gachaYm.set(id, ym) }
  }
  // วันที่อัปโหลดของชุดที่รู้เดือนจริงจากตู้กาชา (YYYYMM → วันที่โฟลเดอร์ เช่น '28-Dec-2023')
  const gachaDays = new Map<string, Set<string>>()
  for (const c of chains.values()) {
    const g = c.ids.map(id => gachaYm.get(id)).filter((x): x is string => !!x).sort()[0]
    if (g) {
      c.ym = g
      for (const id of c.ids) { const d = dirDate.get(id)?.slice(0, 11); if (d) (gachaDays.get(g) ?? gachaDays.set(g, new Set()).get(g)!).add(d) }
    } else c.noGacha = true
  }
  // ตัวที่ไม่อยู่ในตู้กาชา (ตัวแจกอีเว้นท์ เช่น Mail Carrier PEW / Fairy Cony เดือน ธ.ค.) — กฎ "อัปไฟล์หลังวันที่ 20 = เดือนถัดไป" ใช้ได้
  // เฉพาะเมื่ออัปพร้อมชุดกาชาของเดือนถัดไป (วันเดียวกัน) · ถ้าเดือนถัดไปมีข้อมูลตู้กาชาแต่อัปคนละวัน = ออกเดือนของวันที่โฟลเดอร์
  for (const c of chains.values()) {
    if (!c.noGacha) continue
    const d = c.ids.map(id => dirDate.get(id)).filter((x): x is string => !!x).sort((a, b) => (releaseYm(a) ?? '').localeCompare(releaseYm(b) ?? ''))[0]
    const m = d?.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/)
    if (!m || Number(m[1]) < 20 || !MON[m[2]]) continue
    const own = ym(Number(m[3]), MON[m[2]])
    const next = addMonth(own, 1)
    const days = gachaDays.get(next)
    if (c.ym === next && days?.size && !days.has(d!.slice(0, 11))) c.ym = own
  }
  // ตัวคริสต์มาส (ไม่อยู่ในตู้กาชา) มักออกกลาง-ปลาย ธ.ค. — ถ้าวันที่โฟลเดอร์ตกเป็น ม.ค. (อัปไฟล์ซ้ำทีหลัง เช่น Christmas MERRY 2 ม.ค. 2021) → ธ.ค. ก่อนหน้า
  for (const c of chains.values()) {
    if (!c.noGacha || !c.ym.endsWith('01')) continue
    const en = pick(tx, String(units.get(c.root)?.unitNameCode || `${c.root}_nm`), c.root).en
    if (/christmas|xmas|santa/i.test(en)) c.ym = `${Number(c.ym.slice(0, 4)) - 1}12`
  }

  // เดือนที่ยืนยันแล้ว (ผู้เล่นจำได้ / ประกาศในเกม) ชนะทุกกฎ — content/calendar-overrides.json { "<unitCode ตัวแรกของสาย>": "YYYYMM" }
  //   ใช้กับตัวที่วันที่โฟลเดอร์เชื่อไม่ได้ เช่น ตัว [T] อีเว้นท์โทเคนเซิร์ฟไทย (Mummy Brown[T] ออก พ.ย. 2021 แต่โฟลเดอร์อัป ธ.ค. 2022)
  const overrides = readJson<Record<string, string>>('content/calendar-overrides.json') ?? {}
  for (const c of chains.values()) {
    const o = c.ids.map(id => overrides[id]).find(v => /^\d{6}$/.test(v ?? ''))
    if (o) c.ym = o
  }

  const out: Record<string, CalUnit[]> = {}
  for (const c of chains.values()) {
    if (Number(c.ym.slice(0, 4)) < FIRST_YEAR) continue
    const u = units.get(c.root)!
    const name = pick(tx, String(u.unitNameCode || `${c.root}_nm`), c.root)
    // ตัวทดสอบ / ไม่มีชื่อในเกม (ยังไม่เปิดใช้) ไม่นับ
    if (/-tst$|test/i.test(c.root) || !name.en || name.en === c.root) continue
    const gm = Math.max(...c.ids.map(id => Number(units.get(id)?.grade ?? 0)))
    const fx = Number(u.faceCenterX), fy = Number(u.faceCenterY)
    ;(out[c.ym] ??= []).push({
      id: c.root,
      n: { en: cleanUnitName(name.en), th: cleanUnitName(name.th) },
      g: Number(u.grade ?? gm) || gm,
      gm,
      ...(fx > 0 && fy > 0 ? { fc: [fx, fy] as [number, number] } : {}),
      el: ELEM[String(u.unitElement ?? '').toLowerCase()] ?? '',
      t: String(u.unitCategoryType ?? ''),
      f: c.ids.length,
    })
  }
  for (const list of Object.values(out)) list.sort((a, b) => numOf(a.id) - numOf(b.id) || a.id.localeCompare(b.id))
  return out
}

// ── เกียร์ใหม่รายเดือน (รหัสมีปี-เดือน) ──
const SLOT: Record<string, CalGear['s']> = { wpn: 'WPN', amr: 'AMR', acc: 'ACC' }
const SLOT_ORDER = { WPN: 0, AMR: 1, ACC: 2 }
function buildGears(): Record<string, CalGear[]> {
  const tx = texts('EQUIP')
  // ค่า Switchable ต่อเกียร์ (scripts/sync-rangers.ts → .data/db/gear-book.json · Daily Data รันก่อน emit ทุกรอบ)
  const sw = new Map((readJson<{ id: string; switchableType?: string | null }[]>('.data/db/gear-book.json') ?? [])
    .filter(x => x.switchableType).map(x => [x.id, String(x.switchableType)]))
  const out: Record<string, CalGear[]> = {}
  for (const e of gameTable('game_item_equip') as Record<string, unknown>[]) {
    const code = String(e.itemCode ?? '')
    const m = code.match(/^eq_(\d{2})(\d{2})_(wpn|amr|acc)_\d+$/)
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) continue
    const y = 2000 + Number(m[1])
    if (y < FIRST_YEAR) continue
    const name = pick(tx, String(e.itemNameCode || `${code}_nm`), code)
    if (!name.en || /test/i.test(code)) continue
    ;(out[ym(y, Number(m[2]))] ??= []).push({ id: code, n: name, g: Number(e.equipGrade ?? 0), s: SLOT[m[3]], ...(sw.has(code) ? { w: sw.get(code) } : {}) })
  }
  for (const list of Object.values(out)) list.sort((a, b) => SLOT_ORDER[a.s] - SLOT_ORDER[b.s] || b.g - a.g || a.id.localeCompare(b.id))
  return out
}

// ── ธีมของเดือนจากชื่อเรนเจอร์/เกียร์/ดาว ──
/** [ธีม, คำในชื่อ, เดือนที่เป็นไปได้] — ธีมตามฤดูกาลนับเฉพาะช่วงเดือนนั้น (กัน "Moonlight of Artemis" เดือน ก.พ. ฯลฯ) */
const TAG_RX: [CalTag, RegExp, number[] | null][] = [
  ['anniv', /anniv/i, null],
  ['xmas', /xmas|christmas|santa|rudolph|snowman/i, [11, 12, 1]],
  ['newyear', /\bNY\b|new ?year|lunar|red hare|planet 20\d\d/i, [12, 1, 2]],
  ['summer', /summer|beach|surf|lifeguard|swim|sea fishing|kayak|bikini|cooler/i, [6, 7, 8]],
  ['moon', /moonlight|full moon|chuseok/i, [8, 9, 10]],
  ['halloween', /hallow|pumpkin|ghost night/i, [10, 11]],
]

/** สกินป้อม 1 ตัว: ym = เดือน (YYYYMM) · s = ซีซั่น Rangers Pass (ไม่มี = ป้อมลิมิเต็ด/คอลแลบ) */
export interface TowerSkin { id: string; n: TText; s?: number; ym: string }

// สกินป้อม (game_item itemType T_SKIN = twrNN) — ส่วนใหญ่เป็นรางวัล Rangers Pass ซีซั่นละ 1 ป้อม
//   เดือน = ซีซั่น (Season 1 = ส.ค. 2021 แล้วเดือนละซีซั่น · ตรวจกับคำอธิบายเกาหลี "YYMM 타워 스킨" ตรงทุกตัวที่เขียนถูก)
//   ป้อมที่ไม่ใช่พาส (ลิมิเต็ด / ป้อมคอลแลบ) ใช้ YYMM จากคำอธิบายเกาหลี · ไม่มีทั้งสองอย่าง (ป้อมพื้นฐาน / ร้านแลกกิลด์) ไม่แสดง
//   ซีซั่นซ้ำกัน 2 ป้อม (คำอธิบายพิมพ์ผิด เช่น twr55 เขียน Season 41 ซ้ำ twr54 แต่เกาหลีเขียน 2501) → ตัวที่เดือนเกาหลีต่างจากซีซั่นใช้เดือนเกาหลี
export function towerSkins(): TowerSkin[] {
  const idx = (k: string) => Number(k.slice(0, 4)) * 12 + Number(k.slice(4))
  const itx = texts('ITEM')
  const skins: { id: string; name: TText; season: number; kr: string | null }[] = []
  for (const it of gameTable('game_item') as Record<string, unknown>[]) {
    const id = String(it.itemCode ?? '')
    if (it.itemType !== 'T_SKIN' || !/^twr\d+$/.test(id)) continue
    const name = pick(itx, `${id}_nm`, '')
    if (!name.en || name.en === id) continue
    const season = Number(pick(itx, `${id}_desc`, '').en.match(/Rangers Pass Season (\d+)/)?.[1] ?? 0)
    const m = String(it.itemDescription ?? '').match(/^(\d{2})(\d{2}) 타워/)
    skins.push({ id, name, season, kr: m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `20${m[1]}${m[2]}` : null })
  }
  const seasonCount = new Map<number, number>()
  for (const t of skins) if (t.season) seasonCount.set(t.season, (seasonCount.get(t.season) ?? 0) + 1)
  const clean = (t: string) => t.replace(/\\n|\n/g, ' ').replace(/\s+/g, ' ').trim()
  const out: TowerSkin[] = []
  for (const t of skins) {
    let k = t.season ? addMonth('202108', t.season - 1) : t.kr
    let season = t.season
    if (t.season && (seasonCount.get(t.season) ?? 0) > 1 && t.kr && t.kr !== k) {
      season = t.season + (idx(t.kr) - idx(k!)); k = t.kr
    }
    if (!k || Number(k.slice(0, 4)) < FIRST_YEAR) continue
    out.push({ id: t.id, n: { en: clean(t.name.en), th: clean(t.name.th || t.name.en) }, ...(season ? { s: season } : {}), ym: k })
  }
  return out
}

function safe<T>(fn: () => T): T | null { try { return fn() } catch { return null } }

export function buildCalendar(now = Date.now()): CalendarData {
  const nowYm = ymOfMs(now)
  const lastYear = Number(nowYm.slice(0, 4)) + 1
  const months: Record<string, CalMonth> = {}
  const M = (k: string) => (months[k] ??= {})

  const units = buildUnits()
  const gears = buildGears()

  // สกินป้อม (ป้อมพาสรายซีซั่น + ป้อมลิมิเต็ด) — towerSkins() ใช้ร่วมกับหน้า /rangers-pass
  for (const t of towerSkins()) (M(t.ym).tw ??= []).push({ id: t.id, n: t.n, ...(t.s ? { s: t.s } : {}) })
  for (const m of Object.values(months)) m.tw?.sort((a, b) => (a.s ? 0 : 1) - (b.s ? 0 : 1) || a.id.localeCompare(b.id))

  // สเตจอีเว้นท์ (ซีซั่นเดียวในเดือนเดียวกันเอาครั้งล่าสุด)
  const ev = safe(eventStageIndex)
  for (const s of [...(ev?.seasons ?? [])].sort((a, b) => a.no - b.no)) {
    if (!s.year || s.year < FIRST_YEAR) continue
    M(ym(s.year, s.month)).ev = { no: s.no, el: elOf(s.element), boss: s.enemies?.[0] ?? '', c: 'd' }
  }

  // อีเว้นท์กิลด์เหรด = คอลแลบประจำเดือน
  const gr = safe(guildRaidIndex)
  for (const e of gr?.events ?? []) {
    const k = `20${e.ym}`
    M(k).gr = { name: e.name, guardian: e.guardian ?? null, c: 'd' }
  }

  // รถไฟอวกาศ — ทุกซีซั่นในดัชนีมีอยู่ในข้อมูลเกมจริง ('d')
  //   (inferred ของ spaceTrain.ts = แค่รางรถไฟยืมของปีก่อน ไม่ได้แปลว่ารอบนั้นเป็นการคาด)
  const st = safe(spaceTrainIndex)
  for (const s of st?.seasons ?? []) M(`20${s.ym}`).st = { no: s.no ?? null, c: 'd' }

  // เขาวงกต (ไฟล์เกมมีเฉพาะซีซั่นปัจจุบัน)
  const lab = safe(labyrinthIndex)
  if (lab?.season?.year) M(ym(lab.season.year, lab.season.month)).lab = { no: lab.season.no, c: 'd' }

  // ดาวสเตจพิเศษที่เปิดเป็นช่วงวัน (ไม่เกิน ~2 เดือน)
  const sp = safe(specialStageIndex)
  for (const a of sp?.areas ?? []) {
    if (a.open !== 'PERIOD' || !a.period) continue
    const [from, to] = a.period
    if (to - from > 62 * 86400_000 || to <= from) continue
    const k = ymOfMs((from + to) / 2) // เดือนที่เปิดนานกว่า (ดาวที่เปิดสิ้นเดือน = ของเดือนถัดไป)
    if (Number(k.slice(0, 4)) < FIRST_YEAR) continue
    ;(M(k).sp ??= []).push({ code: a.code, name: a.name, from, to, c: 'd' })
  }

  // แบนเนอร์ทีมคอลแลบ: group_buff.rangers → ability_cd (= ชื่อเฟรมใน group_buff_pvp_pannel) · เดือนไหนมีเรนเจอร์ใหม่อยู่ในทีม = เดือนคอลแลบนั้น
  const teamOf = new Map<string, string>()
  for (const r of gameTable('group_buff') as Record<string, unknown>[]) {
    const ab = String(r.ability_cd ?? '')
    if (!/^ab\d*_team_/.test(ab)) continue
    for (const id of String(r.rangers ?? '').split(',')) if (id.trim()) teamOf.set(id.trim(), ab)
  }
  for (const [k, list] of Object.entries(units)) {
    const cnt = new Map<string, number>()
    for (const u of list) { const t = teamOf.get(u.id); if (t) cnt.set(t, (cnt.get(t) ?? 0) + 1) }
    const best = [...cnt].sort((a, b) => b[1] - a[1])[0]
    if (best && best[1] >= 2) M(k).bn = `${best[0]}.png`
  }

  // ธีมจากชื่อ
  const allKeys = new Set([...Object.keys(months), ...Object.keys(units), ...Object.keys(gears)])
  for (const k of allKeys) {
    const names = [
      ...(units[k] ?? []).map(u => u.n.en),
      ...(gears[k] ?? []).map(g => g.n.en),
      ...(months[k]?.sp ?? []).map(s => s.name.en),
    ].join(' | ')
    const tags: CalTag[] = []
    if (months[k]?.gr || months[k]?.bn) tags.push('collab')
    for (const [t, rx, mons] of TAG_RX) if (rx.test(names) && (!mons || mons.includes(Number(k.slice(4))))) tags.push(t)
    if (tags.length) M(k).tags = tags.map(t => ({ k: t, c: 'd' as CalConf }))
  }

  // ประกาศจากเกม (แอดมินใส่เอง)
  const notes = readJson<(CalNote & { ym: string })[]>('content/calendar-notes.json') ?? []
  for (const n of notes) {
    if (!/^\d{6}$/.test(n?.ym ?? '') || !n.title?.en) continue
    const { ym: k, ...rest } = n
    ;(M(k).notes ??= []).push({ ...rest, c: 'a' })
  }

  // ── เดือนข้างหน้า: คาดจากรอบเดิม ──
  const EV_CYCLE: Record<number, string> = { 1: 'fire', 2: 'wood', 3: 'water' }
  const lastBoss = new Map<string, string>()
  for (const s of [...(ev?.seasons ?? [])].sort((a, b) => a.no - b.no)) if (s.enemies?.[0]) lastBoss.set(elOf(s.element), s.enemies[0])
  for (let k = addMonth(nowYm, 1); k <= ym(lastYear, 12); k = addMonth(k, 1)) {
    const mo = Number(k.slice(4))
    const cur = M(k)
    if (!cur.ev) { const el = EV_CYCLE[((mo - 1) % 3) + 1]; cur.ev = { no: 0, el, boss: lastBoss.get(el) ?? '', c: 'p' } }
    if (mo % 2 === 0) {
      if (!cur.gr) cur.gr = { name: null, guardian: null, c: 'p' }
      if (!cur.st) cur.st = { no: null, c: 'p' }
    }
    const prev = [addMonth(k, -12), addMonth(k, -24)].map(p => new Set((months[p]?.tags ?? []).map(t => t.k)))
    const have = new Set((cur.tags ?? []).map(t => t.k))
    const add = [...prev[0]].filter(t => prev[1].has(t) && !have.has(t))
    if (add.length) cur.tags = [...(cur.tags ?? []), ...add.map(t => ({ k: t, c: 'p' as CalConf }))]
    if (!units[k]?.length && !gears[k]?.length) cur.pu = true
  }

  const years: number[] = []
  for (let y = FIRST_YEAR; y <= lastYear; y++) years.push(y)
  // เก็บเฉพาะเดือนในช่วงปีที่แสดง
  for (const k of Object.keys(months)) if (Number(k.slice(0, 4)) < FIRST_YEAR || Number(k.slice(0, 4)) > lastYear) delete months[k]
  return { gen: new Date(now).toISOString(), now: nowYm, years, months, units, gears }
}
