// ====================================================
// Event Stage (สเตจอีเว้นท์) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// โหมดวิ่งระยะทาง: ส่งเรนเจอร์ทีมอีเว้นท์ (สูงสุด 20 ตัว) ออกทีละตัว ใน 60 วินาที ยิ่งไปได้ไกลยิ่งได้คะแนนมาก
//   คะแนนรวมทั้งอีเว้นท์ → รางวัลตามคะแนน + อันดับส่วนบุคคล/กิลด์ (รางวัลแจกหลังจบอีเว้นท์)
//
// ตารางเกม:
//   event_stage                ด่าน 3 ระดับต่อครั้ง (ev<ครั้ง><1–3>): battleData = ครั้งที่ (ซีซั่น) · difficulty 1 ง่าย 2 ปกติ 3 ยาก
//                              stageName (ภาษาเกาหลี "26년12월 hard") = ปี/เดือนของอีเว้นท์ · needTicket / needHeart · distance
//   event_stage_ai / event_stage_productline   ศัตรูตามช่วง — เงื่อนไข START · DISTANCE01–12 · TIME
//                              (libgame 0xd3ce74 แปลง "DISTANCE%02d" เป็นลำดับเงื่อนไข · ค่า = % ของระยะ แบบ FRONT ของ Main Stage)
//   event_stage_structure_area ป้อมตลอดทาง: structureCode + ระดับ + ระยะ (structureLocation)
//   event_structure            ค่าพลังป้อม: sc<ชนิด><ระดับ> · ค่าที่ระดับ L = ค่าเริ่ม + delta × (L − 1)
//                              ชนิด (tower_type): 4 ป้อมเงียบ · 5 ป้อมเวท · 6 ป้อมความเร็ว · 7 ป้อมดีบัฟ (ชื่อจาก structure_name ภาษาเกาหลี)
//                              ภาพ: res/special_middle_tower/twm-ev0N-body (libgame มี twm-ev01–04) — จับคู่ตามภาพ:
//                              01 "RUSH" = ความเร็ว · 02 กะโหลกไอติม = เวท · 03 โล่กากบาท = เงียบ · 04 กะโหลกม่วง = ดีบัฟ
//   event_stage_reward_table   รางวัลต่อครั้ง (rewardData = ครั้งที่): POINT คะแนนรวมถึง maxValue · P_RANK อันดับส่วนบุคคล
//                              · G_RANK อันดับกิลด์ (อันดับ = maxValue–minValue — minValue คืออันดับท้าย) · รางวัลละ 6 ช่อง
//   game_factor EVENT_STAGE_*  เวลา 60 วิ · ทำลายป้อม +5 วิ · คะแนน/ระยะ ง่าย ×2 ปกติ ×5 ยาก ×10
//                              · เรนเจอร์บัฟ +10% ต่อตัว · โอกาสได้ไอเทมจากป้อม (ยิง 10 · อมตะ 25 · ฟื้นพลัง 25 · ความเร็ว 25)
//                              · ความเร็วชาร์จแร่ ง่าย 1 ปกติ 0.4 ยาก 0.1 · ความเร็วผลิตเรนเจอร์ 0.9
// ไม่อยู่ในไฟล์เกม (เซิร์ฟเวอร์ส่งมาที่ /eventstage/main): วันเริ่ม-จบ · เรนเจอร์บัฟ · ธาตุของอีเว้นท์
//   → ธาตุ = ธาตุของศัตรูส่วนใหญ่ในครั้งนั้น (ทุกครั้งหลังๆ ศัตรูธาตุเดียวทั้งหมด) · ใช้ภาพ event_stage_main_info_img_<ธาตุ>
// ข้อความ = lang_area STAGE (EVENT_STAGE_*) · PROPERTIES
// รูป: res/event_stage_img/* (หน้าหลัก ปุ่มระดับ รางวัล) · res/event_stage_main_info_img · res/eventstage_battle01–02 (ฉาก)
// ====================================================

import { gameTable } from './gameData'
import { ctx, makeItem, pick, texts, type TItem, type TReward, type TText } from './infinityTower'
import { stageWaves, type MainStageDetail } from './mainStage'
import { itemStars } from './specialStage'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))

export const EV_DIFFS = ['easy', 'normal', 'hard'] as const
export type EvDiff = (typeof EV_DIFFS)[number]

/** ป้อมระหว่างทาง: รหัส (ค่าพลังอยู่ที่ EventStageIndex.structures) + ระดับ + ระยะจากจุดเริ่ม */
export interface EvTower { code: string; level: number; loc: number }
/** ค่าพลังป้อม (event_structure) — ค่าที่ระดับ L = ค่าเริ่ม + delta × (L − 1) · ดู evTowerAt */
export interface EvStructure {
  /** 4 เงียบ · 5 เวท · 6 ความเร็ว · 7 ดีบัฟ */
  type: number
  /** ป้อมท้ายสุด (HP ไม่จำกัด — structure_name "(end)") */
  end: boolean
  hp: number; hpDelta: number; atk: number; atkDelta: number
  def: number; mdef: number
  /** ระยะเวลาระหว่างโจมตี (เฟรม 30 fps) · 0 = ไม่โจมตี */
  atkDelay: number
  range: [number, number]
  /** add_ability_value (เงียบ = วินาที · ความเร็ว = สัดส่วน · ดีบัฟ = ค่า) */
  effect: number
}
export const evTowerAt = (s: EvStructure, level: number) => ({ hp: s.hp + s.hpDelta * (level - 1), atk: s.atk + s.atkDelta * (level - 1) })

export interface EvStage {
  code: string
  diff: EvDiff
  needTicket: number
  needHeart: number
  /** ระยะสุดทาง (เมตร — ตัวเลขในตารางเป็นเมตรตรงๆ เทียบผลในเกม: 941 m แต่ยังไม่ถึงป้อมแรกที่ 1,800) */
  distance: number
  /** เพชรต่อเมตร (rewardType GEM · ni-15 · rewardCount) — ผลในเกม: 941.1 m × ×10 × 0.3 ≈ +2,830 */
  gemRate: number
  /** คะแนนต่อระยะ (EVENT_STAGE_POINT_<ระดับ>) */
  point: number
  /** เลเวลศัตรูต่ำสุด–สูงสุด */
  enemyLevel: [number, number]
  enemyCount: number
  waveCount: number
  towers: EvTower[]
}
export interface EvSeason {
  /** ครั้งที่ (battleData / rewardData) */
  no: number
  year: number
  month: number
  /** ธาตุของศัตรูส่วนใหญ่ (fire · water · tree · …) · ปนกัน = none */
  element: string
  /** ยูนิตศัตรูของครั้งนี้ (ไว้โชว์หน้าการ์ด) */
  enemies: string[]
  stages: EvStage[]
}
export interface EvRules {
  timeSec: number
  bonusSec: number
  buffPerRanger: number
  teamSize: number
  maxMultiplier: number
  itemProb: { shell: number; shield: number; heal: number; speed: number }
  mineral: Record<EvDiff, number>
  rangerSpeed: number
}
export interface EventStageIndex {
  seasons: EvSeason[]
  structures: Record<string, EvStructure>
  rules: EvRules
  ui: Record<string, TText>
}
export interface EvTier {
  /** POINT: คะแนนรวมที่ต้องถึง · RANK: อันดับ from–to */
  from: number
  to: number
  rewards: TReward[]
}
export interface EventSeasonRewards {
  season: number
  point: EvTier[]
  personal: EvTier[]
  guild: EvTier[]
  items: Record<string, TItem>
}

const factor = () => new Map(gameTable('game_factor').map(r => [str(r.factor), Number(r.val)]))

const groupBy = (rows: Row[], key: string) => {
  const m = new Map<string, Row[]>()
  for (const r of rows) {
    const k = str(r[key])
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(r)
  }
  return m
}

export function eventStageIndex(): EventStageIndex {
  const c = ctx()
  const f = factor()
  const fv = (k: string, d: number) => (Number.isFinite(f.get(k)) ? f.get(k)! : d)
  const POINT: Record<EvDiff, number> = { easy: fv('EVENT_STAGE_POINT_EASY', 2), normal: fv('EVENT_STAGE_POINT_NORMAL', 5), hard: fv('EVENT_STAGE_POINT_HARD', 10) }

  const aiOf = groupBy(gameTable('event_stage_ai'), 'stageCode')
  const lines = new Map<number, Row[]>()
  for (const p of gameTable('event_stage_productline')) {
    const l = num(p.productionLine) ?? -1
    if (!lines.has(l)) lines.set(l, [])
    lines.get(l)!.push(p)
  }
  const structs = new Map(gameTable('event_structure').map(r => [str(r.structure_code), r]))
  const areaOf = groupBy(gameTable('event_stage_structure_area'), 'stageCode')

  const structures: Record<string, EvStructure> = {}
  const tower = (r: Row): EvTower | null => {
    const code = str(r.structureCode), s = structs.get(code)
    if (!s) return null
    structures[code] ??= {
      type: num(s.tower_type) ?? 0, end: /\(end\)/.test(str(s.structure_name)),
      hp: num(s.hp) ?? 0, hpDelta: num(s.hp_delta) ?? 0, atk: num(s.attack) ?? 0, atkDelta: num(s.attack_delta) ?? 0,
      def: num(s.defence) ?? 0, mdef: num(s.special_defence) ?? 0,
      atkDelay: num(s.attack_delay) ?? 0, range: [num(s.min_attack_range) ?? 0, num(s.max_attack_range) ?? 0],
      effect: num(s.add_ability_value) ?? 0,
    }
    return { code, level: num(r.structureLevel) ?? 1, loc: num(r.structureLocation) ?? 0 }
  }

  const bySeason = new Map<number, Row[]>()
  for (const s of gameTable('event_stage')) {
    const n = num(s.battleData) ?? 0
    if (n <= 0) continue // ev001 = ด่านฝึก
    if (!bySeason.has(n)) bySeason.set(n, [])
    bySeason.get(n)!.push(s)
  }

  const seasons: EvSeason[] = [...bySeason.entries()].sort(([a], [b]) => b - a).map(([no, rows]) => {
    const m = str(rows[0]?.stageName).match(/(\d{2})년\s*(\d{1,2})월/)
    const elements = new Map<string, number>()
    const enemyCount = new Map<string, number>()
    const stages = rows.slice().sort((a, b) => (num(a.difficulty) ?? 0) - (num(b.difficulty) ?? 0)).map((s): EvStage => {
      const code = str(s.stageCode)
      const diff = EV_DIFFS[(num(s.difficulty) ?? 1) - 1] ?? 'easy'
      const ai = aiOf.get(code) ?? []
      let lo = Infinity, hi = 0, count = 0
      for (const a of ai) for (const p of lines.get(num(a.productionLine) ?? -1) ?? []) {
        const lv = num(p.enemyLevel) ?? 1
        lo = Math.min(lo, lv); hi = Math.max(hi, lv); count++
        const u = str(p.unitCode), el = str(c.units.get(u)?.unitElement)
        if (el) elements.set(el, (elements.get(el) ?? 0) + 1)
        enemyCount.set(u, (enemyCount.get(u) ?? 0) + 1)
      }
      return {
        code, diff,
        needTicket: num(s.needTicket) ?? 0, needHeart: num(s.needHeart) ?? 0, distance: num(s.distance) ?? 0,
        gemRate: str(s.rewardType) === 'GEM' ? num(s.rewardCount) ?? 0 : 0,
        point: POINT[diff],
        enemyLevel: [Number.isFinite(lo) ? lo : 0, hi], enemyCount: count, waveCount: ai.length,
        towers: (areaOf.get(code) ?? []).sort((a, b) => (num(a.sequence) ?? 0) - (num(b.sequence) ?? 0)).map(tower).filter((t): t is EvTower => !!t),
      }
    })
    const total = [...elements.values()].reduce((a, b) => a + b, 0)
    const [top, topN] = [...elements.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['none', 0]
    return {
      no, year: m ? 2000 + Number(m[1]) : 0, month: m ? Number(m[2]) : 0,
      element: total && topN / total >= 0.8 ? top : 'none',
      enemies: [...enemyCount.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u),
      stages,
    }
  })

  const rules: EvRules = {
    timeSec: fv('EVENT_STAGE_TIME_SEC', 60),
    bonusSec: fv('EVENT_STAGE_BONUS_TIME_SEC', 5),
    buffPerRanger: fv('EVENT_STAGE_POINT_BUFF_CHARACTER', 0.1),
    teamSize: 20, // EVENT_STAGE_TUTORIAL_TEAM_SETTING_STEP_2
    maxMultiplier: 10, // EVENT_STAGE_TUTORIAL_MULTIPLE_PLAY_STEP_5
    itemProb: {
      shell: fv('EVENT_STAGE_ATK_PICK_PROB', 10), shield: fv('EVENT_STAGE_BUFF_INVINCIBILITY_PICK_PROB', 25),
      heal: fv('EVENT_STAGE_BUFF_RECOVERY_PICK_PROB', 25), speed: fv('EVENT_STAGE_BUFF_SPEED_PICK_PROB', 25),
    },
    mineral: {
      easy: fv('EVENT_STAGE_MINERAL_CHARGE_SPD_RATE_EASY', 1), normal: fv('EVENT_STAGE_MINERAL_CHARGE_SPD_RATE_NORMAL', 0.4),
      hard: fv('EVENT_STAGE_MINERAL_CHARGE_SPD_RATE_HARD', 0.1),
    },
    rangerSpeed: fv('EVENT_STAGE_RANGER_PRDN_SPD_RATE', 0.9),
  }

  const st = texts('STAGE'), prop = texts('PROPERTIES')
  const ui: Record<string, TText> = {}
  for (const k of ['FRIEND_HOME_EVENT_STAGE', 'EVENT_STAGE_SELECT_LEVEL_TITLE', 'EVENT_STAGE_SELECT_LEVEL_CONTENT', 'EVENT_STAGE_BUFF_DESC',
    'EVENT_STAGE_TICKET', 'BALANCE_ABOUT_EVENT_STAGE_TICKET', 'EVENT_STAGE_POINT_SUM', 'EVENT_STAGE_RANKREWARD_TITLE_INDIVIDUAL',
    'EVENT_STAGE_RANKREWARD_TITLE_GUILD', 'EVENT_STAGE_SEASON_PERIOD_TITLE', 'EVENT_STAGE_TUTORIAL_BATTLE_STEP_1', 'EVENT_STAGE_TUTORIAL_BATTLE_STEP_5',
    'EVENT_STAGE_TUTORIAL_MAIN_STEP_2', 'EVENT_STAGE_TUTORIAL_MAIN_STEP_3', 'EVENT_STAGE_TUTORIAL_MENU_STEP_3', 'EVENT_STAGE_TUTORIAL_TEAM_SETTING_STEP_6',
    'EVENT_STAGE_TUTORIAL_MULTIPLE_PLAY_STEP_2', 'EVENT_STAGE_RESULT_DISTANCE', 'EVENT_STAGE_RESULT_MULTIPLE', 'EVENT_STAGE_RESULT_BUFFUNIT',
    'EVENT_STAGE_END_TIME_OVER', 'EVENT_STAGE_END_NO_MORE_RANGERS', 'EVENT_STAGE_END_REACHED_FINISH'])
    ui[k] = pick(st, k)
  for (let i = 0; i < 3; i++) ui[`EVENT_STAGE_SELECTED_LEVEL_${i}`] = pick(st, `EVENT_STAGE_SELECTED_LEVEL_${i}`, EV_DIFFS[i])
  for (const el of ['fire', 'water', 'tree', 'light', 'dark', 'none']) ui[`EVENT_STAGE_CONTENT_${el}`] = pick(st, `EVENT_STAGE_CONTENT_${el}`)
  for (const s of seasons) {
    const k = `EVENT_STAGE_${String(s.year % 100).padStart(2, '0')}${String(s.month).padStart(2, '0')}`
    if (st.en[k]) ui[k] = pick(st, k)
  }
  ui.EVENT_TITLE_EVENT_STAGE = pick(prop, 'EVENT_TITLE_EVENT_STAGE', 'Event stage')
  return { seasons, structures, rules, ui }
}

/** รางวัลของอีเว้นท์ครั้งที่ n (ไฟล์แยก — โหลดตอนเปิดดู) · ไม่มี = null */
export function eventSeasonRewards(season: number): EventSeasonRewards | null {
  const rows = gameTable('event_stage_reward_table').filter(r => num(r.rewardData) === season)
  if (!rows.length) return null
  const c = ctx()
  const items: Record<string, TItem> = {}
  const tier = (r: Row, rank: boolean): EvTier => {
    const rewards: TReward[] = []
    for (let k = 1; k <= 6; k++) {
      const t = str(r[`rewardType${k}`]), cd = str(r[`rewardCode${k}`])
      if (!t || !cd) continue
      const key = `${t}:${cd}`
      items[key] ??= makeItem(t, cd, c)
      rewards.push({ item: key, amount: num(r[`rewardCount${k}`]) ?? 1 })
    }
    const lo = num(r.minValue), hi = num(r.maxValue) ?? 0
    // RANK: minValue = อันดับท้ายของช่วง · maxValue = อันดับแรก (แถวบนสุด minValue = maxValue = 1)
    return rank ? { from: Math.min(lo ?? hi, hi), to: Math.max(lo ?? hi, hi), rewards } : { from: hi, to: hi, rewards }
  }
  const of = (type: string) => rows.filter(r => str(r.eventStageRewardType) === type)
  const point = of('POINT').map(r => tier(r, false)).sort((a, b) => a.from - b.from)
  const personal = of('P_RANK').map(r => tier(r, true)).sort((a, b) => a.from - b.from)
  const guild = of('G_RANK').map(r => tier(r, true)).sort((a, b) => a.from - b.from)
  itemStars(items)
  return { season, point, personal, guild, items }
}

/** ศัตรูของด่านอีเว้นท์แบ่งตามช่วง — DISTANCE01–12 = เมื่อเดินทางถึง x% ของระยะ (แสดงแบบ FRONT) */
export function eventStageDetail(stageCode: string): MainStageDetail | null {
  const d = stageWaves('event_stage_ai', 'event_stage_productline', stageCode)
  if (!d) return null
  for (const w of d.waves) if (/^DISTANCE\d+$/.test(w.trigger)) w.trigger = 'FRONT'
  const order: Record<string, number> = { START: 0, FRONT: 1, TIME: 2 }
  d.waves.sort((a, b) => (order[a.trigger] ?? 9) - (order[b.trigger] ?? 9) || a.value - b.value)
  return d
}

/** รหัสด่าน/ครั้งทั้งหมด (สำหรับ emit ไฟล์รายด่าน + รายครั้ง) */
export const eventStageCodes = () => [...new Set(gameTable('event_stage_ai').map(a => str(a.stageCode)))].filter(s => s !== 'ev001')
export const eventSeasonNos = () => [...new Set(gameTable('event_stage_reward_table').map(r => num(r.rewardData) ?? 0))].filter(n => n > 0)
