'use client'

// ====================================================
// ชิ้นส่วนที่ใช้ร่วมกันของหน้า /spacetrain — ชื่อ/สี/ไอคอนของธาตุ ระดับ ไอเทม และของบนราง
// ====================================================

import { trT } from '@/i18n/ui'
import type { AtlasKey, TIcon } from '@/lib/infinityTower'
import type { StDiff, StKind, StPoolEntry } from '@/lib/spaceTrain'
import { GameIcon, langAtlas } from '../infinity-tower/atlas'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { Tfn } from '../main-stage/StageParts'
import { IMG_LANG, type Lang } from '@/i18n/langs'

export const ELEMENTS = ['fire', 'water', 'tree', 'light', 'dark'] as const
/** ธาตุที่ชนะทาง (ตาราง unit_elmt_cntrry ของเกม: โจมตีแรงขึ้น ×3) — ไฟ > ไม้ > น้ำ > ไฟ · แสง ↔ มืด */
export const COUNTER: Record<string, string> = { fire: 'water', tree: 'fire', water: 'tree', light: 'dark', dark: 'light' }
export const elIcon = (el: string) => `/tierlist/el-${el === 'tree' ? 'wood' : el}.png`
export const elName = (el: string, T: Tfn) => ({
  fire: T('ไฟ', 'Fire'), water: T('น้ำ', 'Water'), tree: T('ไม้', 'Wood'), light: T('แสง', 'Light'), dark: T('มืด', 'Dark'), none: T('ไม่มีธาตุ', 'No element'),
} as Record<string, string>)[el] ?? el
export const EL_TONE: Record<string, { ring: string; bg: string; text: string; bar: string }> = {
  fire: { ring: 'ring-rose-400/70', bg: 'bg-rose-500/15', text: 'text-rose-200', bar: 'bg-rose-400' },
  water: { ring: 'ring-sky-400/70', bg: 'bg-sky-500/15', text: 'text-sky-200', bar: 'bg-sky-400' },
  tree: { ring: 'ring-lime-400/70', bg: 'bg-lime-500/15', text: 'text-lime-200', bar: 'bg-lime-400' },
  light: { ring: 'ring-amber-300/70', bg: 'bg-amber-400/15', text: 'text-amber-100', bar: 'bg-amber-300' },
  dark: { ring: 'ring-fuchsia-400/70', bg: 'bg-fuchsia-500/15', text: 'text-fuchsia-200', bar: 'bg-fuchsia-400' },
  none: { ring: 'ring-slate-300/50', bg: 'bg-slate-400/15', text: 'text-slate-200', bar: 'bg-slate-400' },
}

export function ElIcon({ el, className = 'w-4 h-4' }: { el: string; className?: string }) {
  if (el === 'none') return <span className={`inline-block rounded-full bg-slate-400/60 ${className}`} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={elIcon(el)} alt={el} className={`inline-block ${className}`} draggable={false} />
}

// ── ดาเมจเมื่อชน (ยืนยันจาก libgame: ฟังก์ชันชนวัตถุของ Space Train) ──
//   ศัตรู: ดาเมจ = พลังโจมตีของศัตรู (objectHealth) × ตัวคูณธาตุ × (กำลังได้บัฟจากแผ่น ? 1 − BUFF_REDUCE_DMG_RATIO : 1) · ปัดเศษทิ้ง · ต่ำสุด 1
//   ตัวคูณธาตุ: ชนะทาง ELEMENT_DAMAGE_BUFF_RATIO (0.5) · แพ้ทาง ELEMENT_DAMAGE_DEBUFF_RATIO (1.2)
//     เรนเจอร์ไม่มีธาตุ ชนศัตรูมีธาตุ = แพ้ทางเสมอ · เรนเจอร์มีธาตุ ชนศัตรูไม่มีธาตุ = ×1 · แสง ↔ มืด ชนะทางกันและกัน
//   กรวย: หัก 20% / 50% / 100% ของพลังชีวิตสูงสุดของเรนเจอร์ (เล็ก/กลาง/ใหญ่) — ไม่ขึ้นกับธาตุหรือบัฟ
export const RANGER_ELS = ['fire', 'water', 'tree', 'light', 'dark', 'none'] as const
export const CONE_PCT: Record<string, number> = { obstacle_1: 20, obstacle_2: 50, obstacle_3: 100 }
export function hitRatio(ranger: string, enemy: string, rules: Record<string, number>): number {
  const good = rules.ELEMENT_DAMAGE_BUFF_RATIO ?? 0.5, bad = rules.ELEMENT_DAMAGE_DEBUFF_RATIO ?? 1.2
  if (ranger === 'none') return enemy === 'none' ? 1 : bad
  if (COUNTER[enemy] === ranger) return good
  if (COUNTER[ranger] === enemy) return bad
  return 1
}
export function hitDamage(atk: number, ranger: string, enemy: string, rules: Record<string, number>, padBuff = false): number {
  const d = atk * hitRatio(ranger, enemy, rules) * (padBuff ? 1 - (rules.BUFF_REDUCE_DMG_RATIO ?? 0.8) : 1)
  return Math.max(1, Math.trunc(d + 1e-6))
}

// ── ระดับความยาก ──
export const DIFF_NAME = (d: StDiff, T: Tfn) => ({ EASY: T('ง่าย', 'Easy'), NORMAL: T('ปกติ', 'Normal'), HARD: T('ยาก', 'Hard') })[d]
export const DIFF_TONE: Record<StDiff, string> = {
  EASY: 'text-lime-200 bg-lime-500/15 ring-lime-300/35',
  NORMAL: 'text-amber-200 bg-amber-500/15 ring-amber-300/35',
  HARD: 'text-rose-200 bg-rose-500/15 ring-rose-300/35',
}
/** ตัวคูณคะแนนตามระดับ (game_factor SPACE_TRAIN_<ระดับ>_STAGE_SCORE_RATE) */
export const diffRate = (rules: Record<string, number>, d: StDiff) => rules[`${d}_STAGE_SCORE_RATE`] ?? 1

// ── ไอคอนของเกม ──
export const IC = {
  train: { atlas: 'stui', frame: 'spacetrain_main_list_train.png' } as TIcon,
  trainSmall: { atlas: 'stui', frame: 'spacetrain_main_icon_train.png' } as TIcon,
  timer: { atlas: 'stui', frame: 'spacetrain_main_timer.png' } as TIcon,
  lock: { atlas: 'stui', frame: 'spacetrain_main_list_lock.png' } as TIcon,
  ticket: { atlas: 'popup', frame: 'pop_gift_icon_spacetrain_ticket.png' } as TIcon,
  power: { atlas: 'stui', frame: 'com_icon_combat_point.png' } as TIcon,
  buff: { atlas: 'stui', frame: 'spacetrain_main_icon_buff.png' } as TIcon,
  info: { atlas: 'stui', frame: 'spacetrain_main_icon_info.png' } as TIcon,
  infoSmall: { atlas: 'stui', frame: 'spacetrain_reward_icon_info.png' } as TIcon,
  gift: { atlas: 'stui', frame: 'spacetrain_main_btn_reward.png' } as TIcon,
  trainLevel: { atlas: 'stui', frame: 'spacetrain_popup_level_icon_train.png' } as TIcon,
  starNormal: { atlas: 'stbattle', frame: 'spacetrain_reward_icon_normal.png' } as TIcon,
  starRare: { atlas: 'stbattle', frame: 'spacetrain_reward_icon_rare.png' } as TIcon,
  starPoint: { atlas: 'stbattle', frame: 'spacetrain_battle_top_starpoint.png' } as TIcon,
  fever: { atlas: 'stbattle', frame: 'spacetrain_battle_fever_icon_gage.png' } as TIcon,
  location: { atlas: 'stbattle', frame: 'spacetrain_battle_progress_icon_location.png' } as TIcon,
  start: { atlas: 'stbattle', frame: 'spacetrain_start_point.png' } as TIcon,
  finish: { atlas: 'stbattle', frame: 'spacetrain_finish_point.png' } as TIcon,
  rank: (n: number) => ({ atlas: 'stui', frame: `spacetrain_top10_rank0${Math.min(4, n)}.png` }) as TIcon,
  /** เหรียญระดับความยาก (res/event_stage_img/event_stage_battle: eventbattle_result_level_img_<ระดับ> · ง่าย/ปกติ 62×74 · ยาก 90×74) */
  diffBadge: (d: StDiff) => ({ atlas: 'evbattle', frame: `eventbattle_result_level_img_${d.toLowerCase()}.png` }) as TIcon,
  level: (d: StDiff) => ({ atlas: 'stui', frame: `spacetrain_popup_level_${d.toLowerCase()}.png` }) as TIcon,
  floor: (el: string) => ({ atlas: 'stbattle', frame: `spacetrain_battle_element_floor_${el}.png` }) as TIcon,
}
export const titleIcon = (lang: Lang): TIcon => ({ atlas: langAtlas('stml', lang), frame: `ml_spacetrain_main_title_${IMG_LANG[lang]}.png` })
export const enemyThumb = (code: string): TIcon => ({ url: `${LERICO_ORIGIN}/res/${code}/${code}-thum.png` })
export const tutorialImg = (n: number) => `${LERICO_ORIGIN}/res/space_train_cutscene/spacetrain_tutorial_img_0${n}.png`
export const storyImg = (n: number) => `${LERICO_ORIGIN}/res/spacetrain_storycut/spacetrain_storycut_illust_0${n}.png`

/** ไอเทมในรบ (bi-31–34) — ไอคอนชุดเดียวกับไอเทมของสเตจอีเว้นท์ (res/event_stage_motion/getitem_*) · เกมมีชื่อเป็นภาษาเกาหลีเท่านั้น */
export const BATTLE_ITEM: Record<string, { sam: string; th: string; en: string }> = {
  'bi-31_atk': { sam: 'shelling', th: 'ยิงถล่ม', en: 'Shelling' },
  'bi-32_spd': { sam: 'speedup', th: 'เพิ่มความเร็ว', en: 'Speed up' },
  'bi-33_shield': { sam: 'shield', th: 'อมตะชั่วคราว', en: 'Invincible' },
  'bi-34_heal': { sam: 'heal', th: 'ฟื้นฟูพลังชีวิต', en: 'Heal' },
}
export const itemIcon = (code: string): TIcon | null => {
  const b = BATTLE_ITEM[code]
  return b ? { atlas: `evit_${b.sam}` as AtlasKey, frame: `getitem_${b.sam}_74x76.png` } : null
}
/** กรวย obstacle_1–3 → ภาพกรวย เล็ก/กลาง/ใหญ่ (3 ภาพขนาดกรอบเท่ากัน 76×122 · กรวยในภาพโตขึ้นเรื่อยๆ) · h = สูง px ตอนวาดบนราง */
export const CONE: Record<string, { frame: string; h: number }> = {
  obstacle_1: { frame: 'spacetrain_battle_pylon_76x122.png', h: 50 },
  obstacle_2: { frame: 'spacetrain_battle_pylon_76x122_2.png', h: 50 },
  obstacle_3: { frame: 'spacetrain_battle_pylon_76x122_3.png', h: 50 },
}
export const coneIcon = (code: string): TIcon => ({ atlas: 'stpylon', frame: (CONE[code] ?? CONE.obstacle_2).frame })

/** ชื่อของบนราง (ข้อความของเว็บ — เกมไม่มีชื่อของชิ้นเหล่านี้) */
export function objName(kind: StKind, code: string, T: Tfn, enemyEl?: string, pool?: StPoolEntry[]): string {
  switch (kind) {
    case 'n': return T('กล่องดาว (ธรรมดา)', 'Star Box (Normal)')
    case 'r': return T('กล่องดาว (หายาก)', 'Star Box (Rare)')
    case 'o': return T(`กรวยกีดขวาง ${code.slice(-1) === '1' ? 'เล็ก' : code.slice(-1) === '2' ? 'กลาง' : 'ใหญ่'}`, `Cone (${code.slice(-1) === '1' ? 'small' : code.slice(-1) === '2' ? 'medium' : 'large'})`)
    case 'u': return !enemyEl || enemyEl === 'none' ? T('ศัตรูไม่มีธาตุ', 'No-element enemy') : T(`ศัตรูธาตุ${elName(enemyEl, T)}`, `${elName(enemyEl, T)} enemy`)
    case 'i': return BATTLE_ITEM[code] ? trT(BATTLE_ITEM[code]) : code
    case 'b': return T(`แผ่นบัฟธาตุ${elName(code.replace('buff_', ''), T)}`, `${elName(code.replace('buff_', ''), T)} buff pad`)
    default: return ({
      enemy: T('จุดสุ่มศัตรู', 'Random enemy'), item: T('จุดสุ่มไอเทม', 'Random item'), buff: T('จุดสุ่มแผ่นบัฟ', 'Random buff pad'),
      mixed: T('จุดสุ่ม (กรวยหรือของ)', 'Random (cone or bonus)'),
    })[poolKind(pool)]
  }
}

/** ชนิดของกลุ่มสุ่ม (ใช้สี/ไอคอนของ "?") */
export function poolKind(pool: StPoolEntry[] | undefined): 'enemy' | 'item' | 'buff' | 'mixed' {
  if (!pool?.length) return 'mixed'
  const kinds = new Set(pool.map(p => p.kind))
  if (kinds.size === 1) return kinds.has('u') ? 'enemy' : kinds.has('i') ? 'item' : kinds.has('b') ? 'buff' : 'mixed'
  return 'mixed'
}
export const POOL_TONE = {
  enemy: 'bg-rose-500/85 ring-rose-200/70',
  item: 'bg-sky-500/85 ring-sky-200/70',
  buff: 'bg-violet-500/85 ring-violet-200/70',
  mixed: 'bg-amber-500/85 ring-amber-100/70',
} as const

/** ไอคอนเล็กของชิ้นในกลุ่มสุ่ม / รายการ */
export function ObjIcon({ kind, code, enemyEl, pool, size = 28 }: { kind: StKind; code: string; enemyEl?: string; pool?: StPoolEntry[]; size?: number }) {
  if (kind === 'u') {
    const tone = EL_TONE[enemyEl ?? 'none'] ?? EL_TONE.none
    return (
      <span className={`inline-flex shrink-0 overflow-hidden rounded-full bg-black/50 ring-2 ${tone.ring}`} style={{ width: size, height: size }}>
        <GameIcon icon={enemyThumb(code)} className="w-full h-full" fit="cover" />
      </span>
    )
  }
  if (kind === 'n' || kind === 'r') return <GameIcon icon={kind === 'r' ? IC.starRare : IC.starNormal} size={size} />
  if (kind === 'o') return <GameIcon icon={coneIcon(code)} size={size} />
  if (kind === 'i') return <GameIcon icon={itemIcon(code)} size={size} />
  if (kind === 'b') return <span className="inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}><ElIcon el={code.replace('buff_', '')} className="w-[80%] h-[80%]" /></span>
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-2 ${POOL_TONE[poolKind(pool)]}`} style={{ width: size, height: size, fontSize: size * 0.45 }}>?</span>
}
