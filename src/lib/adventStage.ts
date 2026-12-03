// ====================================================
// Advent Stage (สเตจจุติ) — สร้างจากข้อมูลเกมของเราทั้งหมด (Node-only, ใช้ตอน build)
//
// ตารางเกม:
//   advent_stage        ด่าน 5 ระดับต่อพื้นที่ (aa001–aa028): difficulty very_easy … very_hard, หัวใจ, เลเวลขั้นต่ำ,
//                       ธาตุ, ระยะสนาม, ฉาก (bgRsourceId advent_battle0N), บอส (bossUnitCode),
//                       ความสามารถที่แนะนำ (recommendAbility1–3), รางวัลเคลียร์ครั้งแรก 4 ช่อง (เรนเจอร์จุติ ×3)
//   advent_stage_reward ของที่อาจได้รับ (เรนเจอร์จุติ + วัสดุ uv-9xx) — โอกาสได้ไม่อยู่ในไฟล์เกม
//                       (เกมบอกแค่ว่ายิ่งยาก โอกาสได้เรนเจอร์จุติยิ่งสูง: ADVENT_TUTORIAL_STEP3)
//   advent_stage_boss_detail  ค่าพลังของบอสในแต่ละด่าน (แทนค่าตามเลเวลของ unit — บอสในสายการผลิตเป็นเลเวล 1)
//   advent_stage_gimmick      ผลลัพธ์ขัดขวาง (ab001_sleep หลับ · ab002_poison พิษ · ab003_reaper ยมทูต
//                             · ab004_ink หมึก · ab005_sirensong เพลงไซเรน) ตามสายการผลิตของด่าน
//   advent_stage_ai / advent_stage_productline  ศัตรูตามช่วง (โครงเดียวกับ Main Stage + เงื่อนไข BOSS_HP)
//   advent_area (ไฟล์ปี 2018 มีแค่ aa001–aa019) — ไม่ใช้: ตารางเวลาเปิดจริงเซิร์ฟเวอร์ส่งมา ไม่อยู่ในไฟล์เกม
//   ability: ผลลัพธ์ขัดขวาง ab00N + ความสามารถต้านทาน ab10N (gimmickType SLEEP/POISON/REAPER/INK/SIREN)
//   unit.abilityCode / abilityCode2: เรนเจอร์ที่มีความสามารถต้านทาน (_X = ได้เมื่ออัพเกรดสูงสุด)
//   unit_evln_mtrl (HYPER): เรนเจอร์ที่ใช้เรนเจอร์จุติเป็นวัสดุอัพเกรดขั้นไฮเปอร์
// ข้อความ = lang_area ADVENT_AREA (<aa>_nm) · PROPERTIES advent_<ระดับ>_nm / ADVENT_* · ABILITY
// รูป: res/advent_select/advent (วิหาร ปุ่มระดับ) · res/advent_entry/advent_entry (ภาพผลลัพธ์ขัดขวาง)
//      res/advent_battle0N (ฉาก) · res/ability_icon/<ab>_icon.png
// ====================================================

import { gameTable } from './gameData'
import { ctx, makeItem, pick, texts, unitDisplayName, type TItem, type TReward, type TText, type Tx } from './infinityTower'
import { stageWaves, type MainStageDetail, type MSEnemy } from './mainStage'
import { itemStars } from './specialStage'

type Row = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string => (v == null ? '' : String(v))

export const ADV_DIFFS = ['very_easy', 'easy', 'normal', 'hard', 'very_hard'] as const
export type AdvDiff = (typeof ADV_DIFFS)[number]

export interface AdvBoss {
  unit: string
  name: TText
  hp: number; attack: number; specialAttack: number; defence: number; specialDefence: number
  critRate: number; critRatio: number; avoid: number; skillAvoid: number; skillResist: number
  antiAvoid: number; antiSkillAvoid: number
  /** ระยะโจมตี (attackScope) · ความเร็วเดิน · ระยะห่างการโจมตี (เฟรม 30 fps) */
  range: number; speed: number; atkDelay: number
}
export interface AdvGimmick {
  code: string
  /** วินาทีแรกที่ใช้ · ใช้ซ้ำทุก min–max วินาที · สูงสุดกี่ครั้ง */
  initDelay: number; minSec: number; maxSec: number; maxCount: number
}
export interface AdvStage {
  code: string
  diff: AdvDiff
  /** 1–5 */
  idx: number
  needHeart: number
  /** 999 = ไม่จำกัด */
  entries: number
  minLevel: number
  element: string
  distance: number | null
  bg: string
  boss: AdvBoss | null
  gimmicks: AdvGimmick[]
  recommend: string[]
  reward: { exp: number; coin: number; unitExp: number }
  first: TReward[]
  drops: TReward[]
  enemyCount: number
  waveCount: number
}
export interface AdvArea {
  code: string
  /** ลำดับตามรหัส (1 = aa001) */
  no: number
  name: TText
  element: string
  /** เรนเจอร์จุติที่ได้จากพื้นที่นี้ (รางวัลเคลียร์ครั้งแรก / ของที่อาจได้รับ) */
  unit: string | null
  /** ยูนิตบอส (u85xxx) */
  boss: string
  /** พื้นที่คอลแลบ = ไม่มีรางวัลเคลียร์ครั้งแรก (เปิดเฉพาะช่วงคอลแลบ) */
  collab: boolean
  /** ผลลัพธ์ขัดขวางของพื้นที่ (ab00N) · ความสามารถที่ต้านได้ (ab10N) */
  gimmick: string | null
  counter: string | null
  /** จำนวนเรนเจอร์ที่ใช้เรนเจอร์จุติตัวนี้เป็นวัสดุอัพเกรดขั้นไฮเปอร์ (รายชื่อ: /api/advent-stage/rangers) */
  hyperCount: number
  stages: AdvStage[]
}
export interface AdvAbility {
  code: string
  name: TText
  desc: TText
  /** ab10N: ไอคอนความสามารถ (res/ability_icon) */
  icon: string | null
  /** ab00N: ภาพผลลัพธ์ขัดขวางในหน้าต่างเข้าด่าน (advent_entry advent_gimmick_img_<x>.png) */
  img: string | null
}
export interface AdventStageIndex {
  areas: AdvArea[]
  abilities: Record<string, AdvAbility>
  items: Record<string, TItem>
  ui: Record<string, TText>
}

/** เรนเจอร์ในรายชื่อ (เรนเจอร์ต้านทาน / ใช้เรนเจอร์จุติอัพเกรดไฮเปอร์) */
export interface AdvRanger { name: TText; grade: number; element: string; stars: 1 | 2 | 4 }
export interface AdventRangers {
  rangers: Record<string, AdvRanger>
  /** ความสามารถต้านทาน (ab10N) → เรนเจอร์ที่มี · hyper = ได้ตอนอัพเกรดสูงสุด (abilityCode2 _X) */
  counters: Record<string, { code: string; hyper: boolean }[]>
  /** เรนเจอร์จุติ → เรนเจอร์ที่ใช้เป็นวัสดุอัพเกรดขั้นไฮเปอร์ + จำนวนที่ใช้ */
  hyper: Record<string, { code: string; count: number }[]>
}

/** ผลลัพธ์ขัดขวาง → ชื่อไฟล์ภาพของเกม (advent_entry: advent_gimmick_img_<x>.png) */
const GIMMICK_IMG: Record<string, string> = {
  ab001_sleep: 'sleep', ab002_poison: 'poisongas', ab003_reaper: 'reaper', ab004_ink: 'ink', ab005_sirensong: 'sirensong',
}
const COUNTERS = ['ab101_caffein', 'ab102_mask', 'ab103_angel', 'ab104_souleye', 'ab105_frozenheart']

/** เรนเจอร์ของผู้เล่น: รหัส u + ตัวเลข 1–4 หลัก (u8xxxx / u9xxxx 5 หลัก = ศัตรู/บอส) */
const isPlayer = (code: string) => /^u\d{1,4}[a-z]*-/.test(code)

const groupBy = (rows: Row[], key: string) => {
  const m = new Map<string, Row[]>()
  for (const r of rows) {
    const k = str(r[key])
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(r)
  }
  return m
}

export function adventStageIndex(): AdventStageIndex {
  const c = ctx()

  const items: Record<string, TItem> = {}
  const reward = (type: string, code: string, amount: number): TReward => {
    const key = `${type}:${code}`
    items[key] ??= makeItem(type, code, c)
    return { item: key, amount }
  }

  const aiOf = groupBy(gameTable('advent_stage_ai'), 'stageCode')
  const slotsOf = new Map<number, number>()
  for (const p of gameTable('advent_stage_productline')) {
    const l = num(p.productionLine) ?? 0
    slotsOf.set(l, (slotsOf.get(l) ?? 0) + 1)
  }
  const gimmickOf = new Map<number, Row[]>()
  for (const g of gameTable('advent_stage_gimmick')) {
    const l = num(g.productionLine) ?? -1
    if (!gimmickOf.has(l)) gimmickOf.set(l, [])
    gimmickOf.get(l)!.push(g)
  }
  const bossOf = new Map(gameTable('advent_stage_boss_detail').map(b => [str(b.stageCode), b]))
  const dropsOf = groupBy(gameTable('advent_stage_reward'), 'stageCode')
  const stagesOf = groupBy(gameTable('advent_stage'), 'areaCode')
  const hyperUse = new Map<string, Set<string>>()
  for (const m of gameTable('unit_evln_mtrl')) {
    if (str(m.evolveMaterialType) !== 'HYPER' || !isPlayer(str(m.unitCode))) continue
    const k = str(m.materialItemCode)
    if (!hyperUse.has(k)) hyperUse.set(k, new Set())
    hyperUse.get(k)!.add(str(m.unitCode))
  }

  /** ชื่อพื้นที่: ข้อความเกมตัดบรรทัดไว้สำหรับป้าย — ไทยต่อไทย = ต่อกันเลย · อื่นๆ = เว้นวรรค */
  const unwrap = (t: Tx): Tx => {
    const one = (r: Record<string, string>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k,
      v.replace(/(\p{Script=Thai})[ \t]*(?:\r?\n|\\n)[ \t]*(?=\p{Script=Thai})/gu, '$1')]))
    return { en: one(t.en), th: one(t.th) }
  }
  // ข้อความ PROPERTIES / ABILITY ของเกมก็ตัดบรรทัดกลางคำไว้ (เช่น "เพิ่ม" แยกเป็นสองบรรทัด) — ต่อแบบเดียวกัน
  const areaText = unwrap(texts('ADVENT_AREA')), prop = unwrap(texts('PROPERTIES')), abTx = unwrap(texts('ABILITY'))

  const bossStats = (sc: string, unit: string): AdvBoss | null => {
    const b = bossOf.get(sc)
    if (!b || !unit) return null
    const n = (k: string) => num(b[k]) ?? 0
    return {
      unit, name: unitDisplayName(unit, c),
      hp: n('hp'), attack: n('attack'), specialAttack: n('specialAttack'), defence: n('defence'), specialDefence: n('specialDefence'),
      critRate: n('criticalProbability'), critRatio: n('criticalRatio'), avoid: n('avoidProbability'),
      skillAvoid: n('skillAvoidProbability'), skillResist: n('skillResistance'),
      antiAvoid: n('antiAvoidProb'), antiSkillAvoid: n('antiSkillAvoidProb'),
      range: n('attackScope'), speed: n('movingSpeed'), atkDelay: n('attackDelay'),
    }
  }

  const areas: AdvArea[] = [...stagesOf.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, rows]): AdvArea => {
      const list = rows.slice().sort((x, y) => ADV_DIFFS.indexOf(str(x.difficulty) as AdvDiff) - ADV_DIFFS.indexOf(str(y.difficulty) as AdvDiff))
      const stages = list.map((s, i): AdvStage => {
        const sc = str(s.stageCode)
        const first: TReward[] = []
        for (let k = 1; k <= 4; k++) {
          const t = str(s[`firstRewardType${k}`]), cd = str(s[`firstRewardCode${k}`])
          if (t && cd) first.push(reward(t, cd, num(s[`firstRewardAmount${k}`]) ?? 1))
        }
        const drops = (dropsOf.get(sc) ?? [])
          .sort((x, y) => (num(x.sequence) ?? 0) - (num(y.sequence) ?? 0))
          .filter(r => str(r.rewardType) && str(r.rewardCode))
          .map(r => reward(str(r.rewardType), str(r.rewardCode), num(r.amount) ?? 1))
        const ai = aiOf.get(sc) ?? []
        const seen = new Set<string>()
        const gimmicks: AdvGimmick[] = []
        for (const a of ai) for (const g of gimmickOf.get(num(a.productionLine) ?? -1) ?? []) {
          const gc = str(g.gimmickCode)
          if (!gc || seen.has(gc)) continue
          seen.add(gc)
          gimmicks.push({ code: gc, initDelay: num(g.initDelay) ?? 0, minSec: num(g.minSec) ?? 0, maxSec: num(g.maxSec) ?? 0, maxCount: num(g.maxCount) ?? 0 })
        }
        return {
          code: sc, diff: str(s.difficulty) as AdvDiff, idx: i + 1,
          needHeart: num(s.needHeart) ?? 0, entries: num(s.admissionRestrictionCount) ?? 0, minLevel: num(s.restrictionLevel) ?? 0,
          element: str(s.element) || 'none', distance: num(s.distance), bg: str(s.bgRsourceId),
          boss: bossStats(sc, str(s.bossUnitCode)),
          gimmicks,
          recommend: [1, 2, 3].map(k => str(s[`recommendAbility${k}`])).filter(Boolean),
          reward: { exp: num(s.rewardExp) ?? 0, coin: num(s.rewardCoin) ?? 0, unitExp: num(s.rewardUnitExp) ?? 0 },
          first, drops,
          enemyCount: ai.reduce((n, a2) => n + (slotsOf.get(num(a2.productionLine) ?? -1) ?? 0), 0),
          waveCount: ai.length,
        }
      })
      const s0 = list[0]
      // เรนเจอร์จุติของพื้นที่ = เรนเจอร์ในรางวัลเคลียร์ครั้งแรก / ของที่อาจได้รับ
      const unitKey = [...stages.flatMap(s => s.first), ...stages.flatMap(s => s.drops)].find(r => r.item.startsWith('UNIT:'))?.item
      const t = pick(areaText, `${code}_nm`, code)
      return {
        code, no: Number(code.replace(/\D/g, '')) || 0,
        name: t,
        element: str(s0?.element) || 'none',
        unit: unitKey ? unitKey.slice('UNIT:'.length) : null,
        boss: str(s0?.bossUnitCode),
        collab: !stages.some(s => s.first.length),
        gimmick: stages[0]?.gimmicks[0]?.code ?? null,
        counter: stages[0]?.recommend[0] ?? null,
        hyperCount: unitKey ? hyperUse.get(unitKey.slice('UNIT:'.length))?.size ?? 0 : 0,
        stages,
      }
    })

  itemStars(items)

  // ── ผลลัพธ์ขัดขวาง + ความสามารถต้านทาน ──
  const abRow = new Map(gameTable('ability').map(r => [str(r.code), r]))
  const abilities: Record<string, AdvAbility> = {}
  const used = new Set<string>([...COUNTERS, ...Object.keys(GIMMICK_IMG)])
  for (const a of areas) for (const s of a.stages) { s.recommend.forEach(r => used.add(r)); s.gimmicks.forEach(g => used.add(g.code)) }
  for (const code of used) {
    const r = abRow.get(code)
    if (!r) continue
    abilities[code] = {
      code,
      name: pick(abTx, str(r.nameCode) || `${code}_nm`, code),
      desc: pick(abTx, str(r.descriptionCode) || `${code}_desc`),
      icon: str(r.iconResourcePath) ? `https://rangers.lerico.net/res/ability_icon/${code}_icon.png` : null,
      img: GIMMICK_IMG[code] ? `advent_gimmick_img_${GIMMICK_IMG[code]}.png` : null,
    }
  }

  const ui: Record<string, TText> = {}
  for (const d of ADV_DIFFS) ui[`advent_${d}_nm`] = pick(prop, `advent_${d}_nm`, d)
  for (const k of ['HOME_MENU_ADVENT', 'ADVENT_MAIN_BOTTOM_TEXT', 'ADVENT_TUTORIAL_STEP3', 'ADVENT_BATTLE_TUTORIAL_STEP1',
    'ADVENT_R_ABILITY', 'RETAIN_ABILITY_RANGERS', 'PROFILE_ADVENT_DESCRIPTION', 'ADVENT_LOSE_MESSAGE2', 'ADVENT_EVENT'])
    ui[k] = pick(prop, k)
  for (const k of ['GIMMICK_EFFECT', 'USE_RECOMMENDED_ABILITY']) ui[k] = pick(abTx, k)
  return { areas, abilities, items, ui }
}

/** รายชื่อเรนเจอร์ (ไฟล์แยก — โหลดตอนเปิดดู): เรนเจอร์ที่มีความสามารถต้านทาน + เรนเจอร์ที่ใช้เรนเจอร์จุติอัพเกรดไฮเปอร์ */
export function adventRangers(): AdventRangers {
  const c = ctx()
  const rangers: Record<string, AdvRanger> = {}
  const add = (code: string) => {
    if (rangers[code]) return
    const u = c.units.get(code)
    rangers[code] = {
      name: unitDisplayName(code, c),
      grade: num(u?.grade) ?? 0,
      element: str(u?.unitElement),
      stars: num(u?.isHyperUnit) === 1 ? 4 : num(u?.isTranscendentUnit) === 1 ? 2 : 1,
    }
  }
  const order = (a: string, b: string) => (rangers[b].grade - rangers[a].grade) || (rangers[b].stars - rangers[a].stars) || a.localeCompare(b)

  const counters: AdventRangers['counters'] = Object.fromEntries(COUNTERS.map(k => [k, []]))
  for (const u of gameTable('unit')) {
    const code = str(u.unitCode)
    if (!isPlayer(code)) continue
    const own = new Map<string, boolean>()
    for (const col of ['abilityCode', 'abilityCode2']) {
      const ab = str(u[col])
      const base = ab.replace(/_(X|a)$/, '')
      if (!COUNTERS.includes(base)) continue
      const hyper = /_X$/.test(ab)
      own.set(base, (own.get(base) ?? true) && hyper)
    }
    for (const [base, hyper] of own) { add(code); counters[base].push({ code, hyper }) }
  }
  for (const k of COUNTERS) counters[k].sort((a, b) => order(a.code, b.code))

  const adventUnits = new Set(gameTable('advent_stage_reward').filter(r => str(r.rewardType) === 'UNIT').map(r => str(r.rewardCode)))
  const hyper: AdventRangers['hyper'] = {}
  for (const m of gameTable('unit_evln_mtrl')) {
    const mat = str(m.materialItemCode)
    if (str(m.evolveMaterialType) !== 'HYPER' || !adventUnits.has(mat)) continue
    const code = str(m.unitCode)
    if (!isPlayer(code)) continue
    add(code)
    ;(hyper[mat] ??= []).push({ code, count: num(m.count) ?? 1 })
  }
  for (const k of Object.keys(hyper)) hyper[k].sort((a, b) => order(a.code, b.code))
  return { rangers, counters, hyper }
}

/** ศัตรูของด่านจุติแบ่งตามช่วง — บอสใช้ค่าพลังจาก advent_stage_boss_detail · ไม่มีด่านนี้ = null */
export function adventStageDetail(stageCode: string): MainStageDetail | null {
  const d = stageWaves('advent_stage_ai', 'advent_stage_productline', stageCode)
  if (!d) return null
  const s = gameTable('advent_stage').find(r => str(r.stageCode) === stageCode)
  const bossUnit = str(s?.bossUnitCode)
  const b = gameTable('advent_stage_boss_detail').find(r => str(r.stageCode) === stageCode)
  if (b && bossUnit) {
    const n = (k: string) => num(b[k]) ?? 0
    for (const w of d.waves) for (const e of w.enemies) {
      if (e.unitCode !== bossUnit) continue
      Object.assign(e, {
        boss: true,
        hp: n('hp'), attack: n('attack'), specialAttack: n('specialAttack'), defence: n('defence'), specialDefence: n('specialDefence'),
        critRate: n('criticalProbability'), critRatio: n('criticalRatio'), avoid: n('avoidProbability'),
        skillAvoid: n('skillAvoidProbability'), skillResist: n('skillResistance'),
        antiAvoid: n('antiAvoidProb'), antiSkillAvoid: n('antiSkillAvoidProb'),
        range: e.range, splash: n('attackSplash') || e.splash,
      } satisfies Partial<MSEnemy>)
    }
  }
  return d
}

/** รหัสด่านทั้งหมดที่มีศัตรู (สำหรับ emit ไฟล์รายด่าน) */
export const adventStageCodes = () => [...new Set(gameTable('advent_stage_ai').map(a => str(a.stageCode)))]
