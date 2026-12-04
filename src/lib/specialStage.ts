// ====================================================
// Special Stage (สเตจพิเศษ) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// ตารางเกม:
//   special_area        ดาว (พื้นที่) sa01–sa22: ลำดับ (order), ชนิดเปิด (DAILY ทุกวัน · DAY_WEEK ตามวัน · PERIOD ช่วงเวลา),
//                       วันที่เปิด (evt_dayw_rept 7 หลัก จันทร์→อาทิตย์), ช่วงเวลาในวัน (evt_time_range),
//                       ช่วงวันที่ (start_ymdt / end_ymdt), ธาตุ, useable (0 = ปิดในเกมตอนนี้)
//   special_stage       ด่าน 6 ด่านต่อดาว: หัวใจ, จำนวนครั้งที่เข้าได้ (admissionRestrictionCount), เลเวลขั้นต่ำ,
//                       ความยาก (difficulty: 1–6 แบบเก่า · 2 หลัก = ระดับ×10 + ดาว), ระยะสนาม, ป้อมศัตรู + HP,
//                       ฉาก (bgRsourceId), ตำแหน่งปุ่มรอบดาว (buttonPointX/Y), รางวัลเคลียร์ครั้งแรก 8 ช่อง
//   special_stage_reward  ของที่อาจได้รับ (เหรียญ/หัวใจ: rewardCode = จำนวน · ของอื่นไม่มีจำนวน)
//   special_stage_ai / special_stage_productline  ศัตรูตามช่วง (โครงเดียวกับ Main Stage — mainStage.stageWaves)
// ข้อความ = lang_area SPECIAL_AREA (<sa>_nm) / SPECIAL_STAGE (<sp>_nm_nl, SPECIAL_AREA_DIFF_TEXT_*)
// รูป: res/<sa>/sp_planet_<sa>.sam (ดาว) · res/<sa>/ml_specialstage_star_<sa>_txt_<ภาษา>.png (ป้ายชื่อ)
//      res/spbattleNN (ฉากต่อสู้) · res/twsNN/twsNN-body.sam (ป้อมศัตรู)
// ====================================================

import { gameTable } from './gameData'
import { ctx, makeItem, pick, texts, type TItem, type TReward, type TText, type Tx } from './infinityTower'
import { stageWaves, type MainStageDetail } from './mainStage'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))
const HANGUL = /[ㄱ-힝]/

export type SpOpen = 'DAILY' | 'DAY_WEEK' | 'PERIOD'

export interface SpStage {
  code: string
  /** ลำดับในดาว 1–6 */
  idx: number
  name: TText
  /** ระดับ (difficulty 2 หลัก: หลักสิบ 1 ง่าย · 2 ปกติ · 3 ยาก · 4 นรก) · ไม่มี = ตารางแบบเก่า */
  tier: number | null
  /** ค่า difficulty ดิบของเกม */
  difficulty: number
  boss: boolean
  needHeart: number
  /** เข้าได้กี่ครั้งต่อวัน */
  entries: number
  minLevel: number
  element: string
  distance: number | null
  enemyTowerHp: number | null
  tower: string
  bg: string
  /** ตำแหน่งปุ่มด่านรอบดาว (pt จากกลางดาว, y ขึ้นบน) */
  pt: [number, number]
  reward: { exp: number; coin: number; unitExp: number }
  drops: TReward[]
  first: TReward[]
  enemyCount: number
  waveCount: number
}
export interface SpArea {
  code: string
  order: number
  name: TText
  open: SpOpen
  /** วันที่เปิด จันทร์→อาทิตย์ (DAY_WEEK) */
  days: boolean[] | null
  /** ช่วงเวลาในวันที่เปิด ["08:00","09:00"] (เวลาเซิร์ฟเวอร์เกม) */
  hours: [string, string][]
  /** ช่วงวันที่ (PERIOD) — ms */
  period: [number, number] | null
  element: string
  /** 0 ในเกม = ปิดอยู่ตอนนี้ (ดาวเก่า/อีเวนต์ที่จบแล้ว) */
  useable: boolean
  /**
   * จุดวางในหน้าต่างดาวของเกม (pt จากกลางดาว, y ขึ้นบน — เดียวกับ SpStage.pt)
   * name = ป้ายชื่อ ml_specialstage_star_<sa>_txt (name_point) · flag = ธงอีเวนต์ (evt_flag_point, แสดงเมื่อ eventBadge)
   */
  namePt: [number, number]
  flagPt: [number, number]
  eventBadge: boolean
  /** ตำแหน่งกลางดาวในหน้าของดาว (pt จากมุมซ้ายล่างของหน้า 224×320 — special_area.point_x / point_y) */
  pagePt: [number, number]
  /** ระดับความยากของดาว (special_area.difficulty: 1 ง่าย · 2 ปกติ · 3 ยาก · 4 นรก · 0 = แต่ละด่านต่างกัน) */
  level: number
  stages: SpStage[]
}
/**
 * ป้อมกลางสนามของสเตจพิเศษ (special_structure: sc<ชนิด><ระดับ>) — ยึดได้ทั้งสองฝ่าย
 * ด่านไหนมีป้อมอะไร ระดับไหน วางตรงไหน = เซิร์ฟเวอร์เกมส่งมาตอนเปิดด่าน (structureList) ไม่อยู่ในไฟล์เกม
 * ภาพ: res/special_middle_tower/twm0<ชนิด>-body.sam (libgame 0x74bb68: ชนิด 1–3 → twm01–03)
 */
export interface SpTowerLevel {
  lv: number; code: string
  atk: number; hp: number
  /** ระยะเวลาระหว่างโจมตี (เฟรม 30 fps) */
  atkDelay: number
  range: [number, number]
  def: number; mdef: number
}
export interface SpTower {
  /** twr_tp: 1 ธนู · 2 น้ำ · 3 แร่ */
  type: number
  /** atk_tp: 0 ไม่โจมตี · 1 กายภาพ · 2 เวท */
  atkType: number
  levels: SpTowerLevel[]
}
export interface SpecialStageIndex {
  areas: SpArea[]
  towers: SpTower[]
  items: Record<string, TItem>
  ui: Record<string, TText>
}

/** ชนิดรางวัลที่ rewardCode คือจำนวน ไม่ใช่รหัสของ */
const AMOUNT_CODE = new Set(['COIN', 'HEART'])

const hhmm = (v: string) => (/^\d{6}$/.test(v) ? `${v.slice(0, 2)}:${v.slice(2, 4)}` : v)

export function specialStageIndex(): SpecialStageIndex {
  const c = ctx()
  const areaTx = texts('SPECIAL_AREA'), stageTx = texts('SPECIAL_STAGE')

  const items: Record<string, TItem> = {}
  const reward = (type: string, code: string, amount: number): TReward => {
    const key = `${type}:${code}`
    items[key] ??= makeItem(type, code, c)
    return { item: key, amount }
  }

  const aiOf = new Map<string, Row[]>()
  for (const a of gameTable('special_stage_ai')) {
    const k = str(a.stageCode)
    if (!aiOf.has(k)) aiOf.set(k, [])
    aiOf.get(k)!.push(a)
  }
  const slotsOf = new Map<number, number>()
  for (const p of gameTable('special_stage_productline')) {
    const l = num(p.productionLine) ?? 0
    slotsOf.set(l, (slotsOf.get(l) ?? 0) + 1)
  }
  const dropsOf = new Map<string, Row[]>()
  for (const r of gameTable('special_stage_reward')) {
    const k = str(r.stageCode)
    if (!dropsOf.has(k)) dropsOf.set(k, [])
    dropsOf.get(k)!.push(r)
  }
  const stagesOf = new Map<string, Row[]>()
  for (const s of gameTable('special_stage')) {
    const k = str(s.areaCode)
    if (!stagesOf.has(k)) stagesOf.set(k, [])
    stagesOf.get(k)!.push(s)
  }

  /**
   * ข้อความชื่อของเกมตัดบรรทัดไว้สำหรับป้ายบนดาว (\n จริง หรือ "\\n" ตัวอักษร) — ต้องต่อก่อน pick()/clean()
   * ซึ่งแปลงตัดบรรทัดเป็นช่องว่าง: ไทยต่อไทย = ต่อกันเลย ("ดาวเคราะห์\nอินุยาฉะ" → "ดาวเคราะห์อินุยาฉะ") · อื่นๆ = ช่องว่าง
   */
  const unwrap = (t: Tx): Tx => {
    const one = (r: Record<string, string>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k,
      v.replace(/(\p{Script=Thai})[ \t]*(?:\r?\n|\\n)[ \t]*(?=\p{Script=Thai})/gu, '$1')]))
    return { en: one(t.en), th: one(t.th) }
  }
  const areaTxt = unwrap(areaTx), stageTxt = unwrap(stageTx)
  /** ชื่อด่าน "<ชื่อดาว> N" · บางข้อความเลขติดชื่อ ("Planet Inuyasha1") → เว้นวรรคก่อนเลขท้าย */
  const stageName = (sc: string): TText => {
    const t = pick(stageTxt, `${sc}_nm_nl`, sc)
    const num = (v: string) => v.replace(/(\D)(\d+)$/, (_, a: string, n: string) => `${a.trimEnd()} ${n}`)
    return { en: num(t.en), th: num(t.th) }
  }
  /**
   * ชื่อดาว: ข้อความเกม <sa>_nm — บางดาวยังเป็นภาษาเกาหลี → ใช้ชื่อด่านแรกตัดเลขท้ายออก
   * ชื่อดาวที่เป็นส่วนต้นของชื่อด่าน = ข้อความดาวพิมพ์ตกหล่น ("ต้นไม้เขียวชอุ่" / ด่าน "ต้นไม้เขียวชอุ่ม 1") → ใช้ชื่อด่าน
   */
  const areaName = (code: string, first: string | undefined): TText => {
    const t = pick(areaTxt, `${code}_nm`, code)
    const fromStage = first ? stageName(first) : null
    const strip = (v: string) => v.replace(/\s*\d+$/, '')
    const fix = (v: string, alt: string | undefined) => {
      const s = alt ? strip(alt) : ''
      if ((!v || HANGUL.test(v)) && s) return s
      return s.length > v.length && s.startsWith(v) && !/\s/.test(s[v.length]) ? s : v
    }
    return { en: fix(t.en, fromStage?.en), th: fix(t.th, fromStage?.th) }
  }

  const areas: SpArea[] = gameTable('special_area')
    .slice()
    .sort((a, b) => (num(a.order) ?? 0) - (num(b.order) ?? 0))
    .flatMap((a): SpArea[] => {
      const code = str(a.spcl_area_cd)
      const list = (stagesOf.get(code) ?? []).sort((x, y) => str(x.stageCode).localeCompare(str(y.stageCode)))
      if (!list.length) return []
      const open = (str(a.spcl_area_tp) || 'DAILY') as SpOpen
      const rept = str(a.evt_dayw_rept)
      let hours: [string, string][] = []
      try {
        hours = (JSON.parse(str(a.evt_time_range) || '[]') as { first: string; second: string }[])
          .map(h => [hhmm(h.first), hhmm(h.second)] as [string, string])
      } catch { hours = [] }
      const st = num(a.start_ymdt), en = num(a.end_ymdt)
      return [{
        code, order: num(a.order) ?? 0,
        name: areaName(code, str(list[0]?.stageCode)),
        open,
        days: /^[01]{7}$/.test(rept) ? [...rept].map(ch => ch === '1') : null,
        hours,
        period: st != null && en != null ? [st, en] : null,
        element: str(a.element_type) || 'none',
        useable: num(a.useable) === 1,
        namePt: [num(a.name_point_x) ?? 0, num(a.name_point_y) ?? 0],
        flagPt: [num(a.evt_flag_point_x) ?? 0, num(a.evt_flag_point_y) ?? 0],
        eventBadge: num(a.exps_evt_badge) === 1,
        pagePt: [num(a.point_x) ?? 112, num(a.point_y) ?? 175],
        level: num(a.difficulty) ?? 0,
        stages: list.map((s, i): SpStage => {
          const sc = str(s.stageCode)
          const first: TReward[] = []
          for (let k = 1; k <= 8; k++) {
            const t = str(s[`firstRewardType${k}`]), cd = str(s[`firstRewardCode${k}`])
            if (t && cd) first.push(reward(t, cd, num(s[`firstRewardAmount${k}`]) ?? 1))
          }
          const drops = (dropsOf.get(sc) ?? [])
            .sort((x, y) => (num(x.sequence) ?? 0) - (num(y.sequence) ?? 0))
            .filter(r => str(r.rewardType) && str(r.rewardCode))
            // เหรียญ / หัวใจ: rewardCode = จำนวน (เช่น COIN 100000000) — ของอื่น rewardCode = รหัสของ
            .map(r => {
              const t = str(r.rewardType), cd = str(r.rewardCode)
              return AMOUNT_CODE.has(t) && /^\d+$/.test(cd) ? reward(t, t.toLowerCase(), Number(cd)) : reward(t, cd, 1)
            })
          const ai = aiOf.get(sc) ?? []
          const d = num(s.difficulty) ?? 0
          return {
            code: sc, idx: i + 1, name: stageName(sc),
            tier: d >= 10 ? Math.floor(d / 10) : null, difficulty: d,
            boss: (num(s.bossType) ?? 0) > 0,
            needHeart: num(s.needHeart) ?? 0,
            entries: num(s.admissionRestrictionCount) ?? 0,
            minLevel: num(s.restrictionLevel) ?? 0,
            element: str(s.element) || 'none',
            distance: num(s.distance), enemyTowerHp: num(s.enemyTowerHp),
            tower: str(s.enemyTowerCode), bg: str(s.bgRsourceId),
            pt: [num(s.buttonPointX) ?? 0, num(s.buttonPointY) ?? 0],
            reward: { exp: num(s.rewardExp) ?? 0, coin: num(s.rewardCoin) ?? 0, unitExp: num(s.rewardUnitExp) ?? 0 },
            drops, first,
            enemyCount: ai.reduce((n, a2) => n + (slotsOf.get(num(a2.productionLine) ?? -1) ?? 0), 0),
            waveCount: ai.length,
          }
        }),
      }]
    })

  const ui: Record<string, TText> = {}
  for (const k of ['SPECIAL_AREA_DIFF_TEXT_EASY', 'SPECIAL_AREA_DIFF_TEXT_NORMAL', 'SPECIAL_AREA_DIFF_TEXT_HARD',
    'SPECIAL_AREA_DIFF_TEXT_SUPERHARD', 'ADDITIONAL_ADMISSION'])
    ui[k] = pick(stageTx, k)
  itemStars(items)

  // ── ป้อมกลางสนาม ──
  const byType = new Map<number, SpTower>()
  for (const r of gameTable('special_structure')) {
    const code = str(r.structure_cd), m = code.match(/^sc(\d)(\d+)$/)
    const type = num(r.twr_tp) ?? (m ? Number(m[1]) : 0)
    if (!type) continue
    if (!byType.has(type)) byType.set(type, { type, atkType: num(r.atk_tp) ?? 0, levels: [] })
    byType.get(type)!.levels.push({
      lv: m ? Number(m[2]) : 0, code,
      atk: num(r.atk) ?? 0, hp: num(r.hp) ?? 0, atkDelay: num(r.atk_delay) ?? 0,
      range: [num(r.min_atk_range) ?? 0, num(r.max_atk_range) ?? 0],
      def: num(r.def) ?? 0, mdef: num(r.spcl_def) ?? 0,
    })
  }
  const towers = [...byType.values()].sort((a, b) => a.type - b.type)
  for (const t of towers) t.levels.sort((a, b) => a.lv - b.lv)

  const prop = texts('PROPERTIES')
  for (const k of ['MIDDLETOWER_MESSAGE_TUTORIAL_CONQUEST', 'SPECIAL_LOSE_POPUP_DESC',
    'MIDDLETOWER_MESSAGE_CONQUERED_BY_ALLY', 'MIDDLETOWER_MESSAGE_CONQUERED_BY_ENEMY'])
    ui[k] = pick(prop, k)
  return { areas, items, towers, ui }
}

/**
 * ดาวใต้ไอคอนของ (แบบการ์ดรางวัลในหน้าต่างเข้าด่าน) — ใส่ให้ทุกชิ้นใน items
 *   ไอเทม = ดาว × game_item.grade: วัสดุไฮเปอร์ (evolveMaterialType HYPER · hv-*) ชมพู · วัสดุปลดลิมิต (TRANSCEND) ฟ้า · อื่นๆ (EVOLUTION ยาวิวัฒนาการ) ทอง
 *   เกียร์ = ทอง × game_item_equip.equipGrade · เงิน/ตั๋วกาชา = ไม่มีดาว
 *   เรนเจอร์ = ทอง / ฟ้า (ปลดลิมิต) / ชมพู (ไฮเปอร์) ตาม unit.grade — ตรงกับภาพหน้าต่างเข้าด่านของเกม
 */
/** ประเภทรางวัลที่ไม่แสดงดาว (สกุลเงิน / ตั๋ว) */
const NO_STARS = new Set(['COIN', 'RUBY', 'P_GACHA', 'HEART', 'FRIENDSHIP', 'MILEAGE', 'GEM', 'PROFILE_IMAGE', 'L_SOUL'])

export function itemStars(items: Record<string, TItem>): void {
  const itemRow = new Map(gameTable('game_item').map(r => [str(r.itemCode), r]))
  const unitRow = new Map(gameTable('unit').map(r => [str(r.unitCode), r]))
  let equipRow: Map<string, Record<string, unknown>> | null = null
  for (const it of Object.values(items)) {
    if (NO_STARS.has(it.type)) continue   // เงิน / ตั๋วกาชา ฯลฯ — ในเกมไม่มีดาว
    if (it.type === 'UNIT_EQUIP') {
      // เกียร์ = ดาวทอง × game_item_equip.equipGrade · slot (WPN/AMR/ACC) ใช้เปิด popup รายละเอียดเกียร์
      equipRow ??= new Map(gameTable('game_item_equip').map(r => [str(r.itemCode), r]))
      const e = equipRow.get(it.code)
      const g = num(e?.equipGrade) ?? 0
      if (g > 0) it.stars = { set: 1, n: g }
      const slot = str(e?.equipType)
      if (slot) it.slot = slot
    } else if (it.type === 'UNIT') {
      const u = unitRow.get(it.code)
      const g = num(u?.grade) ?? 0
      if (g > 0) it.stars = { set: num(u?.isHyperUnit) === 1 ? 4 : num(u?.isTranscendentUnit) === 1 ? 2 : 1, n: g }
    } else {
      const r = itemRow.get(it.code)
      const g = num(r?.grade) ?? 0
      const mt = str(r?.evolveMaterialType)
      if (g > 0) it.stars = { set: mt === 'HYPER' ? 4 : mt === 'TRANSCEND' ? 2 : 1, n: g }
    }
  }
}

/** ศัตรูของด่านพิเศษ แบ่งตามช่วง · ไม่มีด่านนี้ = null */
export const specialStageDetail = (stageCode: string): MainStageDetail | null =>
  stageWaves('special_stage_ai', 'special_stage_productline', stageCode)

/** รหัสด่านทั้งหมดที่มีศัตรู (สำหรับ emit ไฟล์รายด่าน) */
export const specialStageCodes = () => [...new Set(gameTable('special_stage_ai').map(a => str(a.stageCode)))]
