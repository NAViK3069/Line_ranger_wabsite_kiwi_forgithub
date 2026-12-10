// ====================================================
// EXP Calculator (คำนวณ EXP ผู้เล่น) — ข้อมูลย่อจากข้อมูลเกมของเรา (Node-only, ใช้ตอน build)
//
// ตารางเกม:
//   level_figure_info  exp ของแถว level L = EXP ที่ต้องใช้จากเลเวล L → L+1 (ไม่ใช่ยอดสะสม)
//                      เลเวลรวม 1–594 = 6 ระดับ × 99 (Normal · Master · Super Master · Ultra · Legend · Super Legend)
//                      — ค่า exp กระโดดกลับที่ต้นระดับ Master (100) / Super Master (199) ตามไฟล์เกมจริง
//   game_factor        MAX_USER_LEVEL (เพดานเลเวลรวม) · DEFAULT_HEART_REGEN_DURATION (ขนนกฟื้น 1 อัน / ms)
//   ด่านที่ให้ EXP ผู้เล่น (needHeart = ขนนกต่อรอบ · rewardExp = EXP ต่อรอบก่อนบัฟ):
//     stage / area                 ด่านหลัก ปกติ / Hard / Extreme (ลำดับเดียวกับ /main-stage)
//     special_stage / special_area สเตจพิเศษ (ลำดับเดียวกับ /special-stage)
//     advent_stage / advent_area   สเตจจุติ (ลำดับเดียวกับ /advent-stage)
//   (สเตจอีเว้นท์ / เขาวงกต ไม่มี rewardExp ในไฟล์เกม → ไม่มีในเครื่องคิดนี้)
// ไฟล์ที่ได้: /data/exp-calculator.json (scripts/emit-data.ts)
// ====================================================

import { gameTable } from './gameData'
import { mainStageIndex } from './mainStage'
import { specialStageIndex } from './specialStage'
import { adventStageIndex } from './adventStage'
import type { TText } from './infinityTower'

export type ExpCat = 'normal' | 'hard' | 'extreme' | 'special' | 'advent'
export const EXP_CATS: ExpCat[] = ['normal', 'hard', 'extreme', 'special', 'advent']

/**
 * ด่าน: c = รหัสด่าน · l = ป้ายสั้น (main "37-12" · special/advent = ลำดับ 1..)
 * n = เลขด่านแบบในเกม (main st443 → 443) · d = ระดับความยาก (special 1–4 · advent very_easy..very_hard)
 * b = ด่านบอส (ปุ่มหัวกะโหลก — สเตจหลัก) · h = ขนนกต่อรอบ · e = EXP ต่อรอบ (ก่อนบัฟ) · x = เข้าได้กี่ครั้ง/วัน (special/advent · 999 = ไม่จำกัด)
 */
export interface ExpStage { c: string; l: string; n?: number; b?: 1; d?: string | number; h: number; e: number; x?: number
  /** เงิน (coin) ต่อรอบ — stage.rewardCoin (ไม่มี = 0) */
  g?: number }
/**
 * กลุ่มด่าน (พื้นที่ / ดาว / พื้นที่จุติ): no = ลำดับ · img = รูปปก (พาธใต้ lerico res/)
 * off = ปิดในเกม (special_area.useable = 0)
 * สเตจหลัก: land = ฉากพื้นที่ปกติเลขเดียวกัน (arNN) · tower = ตำแหน่งฉากบนแผนที่เกม · season = ชุดปุ่มด่าน (ภาพแบบหน้า /main-stage)
 * สเตจจุติ: el = ธาตุ · unit = เรนเจอร์จุติ (หรือบอส) · uname = ชื่อเรนเจอร์ (อังกฤษ) · stars = ดาวเกรด (วิหารแบบหน้า /advent-stage)
 */
export interface ExpGroup {
  code: string; no: number; name: TText; img: string; off?: boolean
  land?: string; tower?: [number, number]; season?: number
  el?: string; unit?: string; uname?: string; stars?: { set: number; n: number }
  /** สเตจพิเศษ: ตารางเปิด (special_area) — ให้หน้าเว็บคำนวณ เปิดอยู่ / วันนี้ไม่เปิด ด้วย statusOf ชุดเดียวกับ /special-stage */
  sch?: { open: string; days: boolean[] | null; period: [number, number] | null }
  stages: ExpStage[]
}
export interface ExpCalcData {
  /** levels[L-1] = EXP ที่ต้องใช้จากเลเวลรวม L → L+1 */
  levels: number[]
  /**
   * ruby[L-1] = รูบี้ที่ได้ตอนเลื่อนขึ้นถึงเลเวลรวม L (level_figure_info แถว L · reward*Type = RUBY)
   * — ข้อมูลรุ่นเก่าไม่มีฟิลด์นี้ (หน้าเว็บซ่อนรูบี้/เงินไว้จนกว่า Daily Data จะ emit ใหม่)
   */
  ruby?: number[]
  maxLevel: number
  /** ขนนกฟื้น 1 อันทุกกี่ ms (game_factor DEFAULT_HEART_REGEN_DURATION) */
  heartRegenMs: number
  cats: Record<ExpCat, ExpGroup[]>
}

const tryIdx = <T>(f: () => T): T | null => { try { return f() } catch { return null } }

export function expCalcData(): ExpCalcData {
  const rows = gameTable('level_figure_info')
    .map(r => ({
      level: Number(r.level), exp: Number(r.exp),
      ruby: [1, 2, 3].reduce((n, k) => n + (r[`reward${k}Type`] === 'RUBY' ? Number(r[`reward${k}Amount`]) || 0 : 0), 0),
    }))
    .filter(r => Number.isFinite(r.level) && Number.isFinite(r.exp))
    .sort((a, b) => a.level - b.level)
  const levels: number[] = []
  const ruby: number[] = []
  for (const r of rows) { levels[r.level - 1] = r.exp; ruby[r.level - 1] = r.ruby }
  const factors = new Map(gameTable('game_factor').map(r => [String(r.factor), String(r.val)]))
  const maxLevel = Number(factors.get('MAX_USER_LEVEL')) || levels.length
  const heartRegenMs = Number(factors.get('DEFAULT_HEART_REGEN_DURATION')) || 0

  const cats: Record<ExpCat, ExpGroup[]> = { normal: [], hard: [], extreme: [], special: [], advent: [] }

  const ms = mainStageIndex()
  for (const m of ['normal', 'hard', 'extreme'] as const) {
    cats[m] = ms.modes[m].map(a => ({
      code: a.code, no: a.no, name: a.name,
      img: `new_${a.land}/${a.land}-lm-body_ss.png`,
      land: a.land, tower: a.tower, season: a.season,
      stages: a.stages.map(s => ({ c: s.code, l: `${a.no}-${s.idx}`, n: s.no, ...(s.boss ? { b: 1 as const } : {}), h: s.needHeart, e: s.reward.exp, ...(s.reward.coin ? { g: s.reward.coin } : {}) })),
    }))
  }

  const sp = tryIdx(specialStageIndex)
  if (sp) {
    cats.special = sp.areas
      .filter(a => a.stages.some(s => s.reward.exp > 0))
      .map(a => ({
        code: a.code, no: a.order, name: a.name, img: `${a.code}/specialstage_badge_${a.code}.png`,
        ...(a.useable ? {} : { off: true }),
        sch: { open: a.open, days: a.days, period: a.period },
        stages: a.stages.map(s => ({ c: s.code, l: String(s.idx), d: s.tier ?? a.level, h: s.needHeart, e: s.reward.exp, x: s.entries, ...(s.reward.coin ? { g: s.reward.coin } : {}) })),
      }))
  }

  const adv = tryIdx(adventStageIndex)
  if (adv) {
    cats.advent = adv.areas.map(a => {
      const unit = a.unit ?? a.boss
      const it = a.unit ? adv.items[`UNIT:${a.unit}`] : undefined
      return {
      code: a.code, no: a.no, name: a.name,
      img: `${unit}/${unit}-thum.png`,
      el: a.element, unit,
      ...(it?.name?.en ? { uname: it.name.en } : {}),
      ...(it?.stars ? { stars: it.stars } : {}),
      stages: a.stages.map(s => ({ c: s.code, l: String(s.idx), d: s.diff, h: s.needHeart, e: s.reward.exp, x: s.entries, ...(s.reward.coin ? { g: s.reward.coin } : {}) })),
      }
    })
  }

  return { levels, ruby, maxLevel, heartRegenMs, cats }
}
