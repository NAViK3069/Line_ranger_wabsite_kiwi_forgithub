// ====================================================
// updateHistory — ตัวโหลด + ป้ายของหน้า Update History (ฝั่ง browser)
//   /data/update-history/manifest.json            สรุป (โหลดตอนเปิดหน้า)
//   /data/update-history/indexes/updates-YYYY.json รายการอัปเดตของปีนั้น (โหลดทีละปีตามที่เลื่อน/กรอง)
//   /data/update-history/patches/YYYY/<id>.json    รายละเอียดทุกรายการของอัปเดตเดียว (โหลดตอนกางการ์ด)
//   /data/update-history/indexes/rangers.json      เรนเจอร์ → อัปเดตที่เกี่ยว (แท็บในหน้าเรนเจอร์ / ตัวกรองเรนเจอร์)
//   /data/update-history/metadata/coverage.json    ช่วงข้อมูลที่ตรวจได้ + ช่องว่าง
// ไม่โหลดประวัติทั้งหมดตอนเปิดหน้า
// ====================================================

import { tr, trT } from '@/i18n/ui'
import type { Lang } from '@/i18n/langs'
import { DATA_BASE } from './staticApi'
import { skillEffectLabel, statLabel } from './skillDetail'
import type { SkillGame } from './rangerGameCalc'
import type { UhCoverage, UhKind, UhManifest, UhRangerIndex, UhRangerKind, UhRecord, UhUpdate } from './updateHistoryTypes'

const BASE = `${DATA_BASE}/update-history`
const cache = new Map<string, Promise<unknown>>()

function getJson<T>(rel: string): Promise<T> {
  let p = cache.get(rel) as Promise<T> | undefined
  if (!p) {
    p = fetch(`${BASE}/${rel}`).then(r => (r.ok ? r.json() as Promise<T> : Promise.reject(new Error(`${r.status} ${rel}`))))
    p.catch(() => cache.delete(rel))
    cache.set(rel, p)
  }
  return p
}

export const loadManifest = () => getJson<UhManifest>('manifest.json')
export const loadYear = (y: string) => getJson<UhUpdate[]>(`indexes/updates-${y}.json`)
export const loadPatch = (id: string) => getJson<{ id: string; records: UhRecord[] }>(`patches/${yearOf(id)}/${id}.json`)
export const loadRangerIndex = () => getJson<UhRangerIndex>('indexes/rangers.json')
export const loadCoverage = () => getJson<UhCoverage>('metadata/coverage.json')
/** ชื่อ/คำอธิบายในเกมของความสามารถ+สกิลในประวัติ (ภาษาที่เกมไม่มี เช่น id → อังกฤษ) */
export type UhGameText = Record<string, { n?: string; d?: string }>
export const loadGameText = (lang: string) =>
  getJson<UhGameText>(`text/${['th', 'en', 'ko', 'zh', 'ja'].includes(lang) ? lang : 'en'}.json`).catch(() => ({}) as UhGameText)

/** หาประโยคในคำอธิบายเกมที่มีตัวเลขนี้ + หน่วยที่ตามหลัง (วินาที / %) — ใช้บอกว่าค่าที่เปลี่ยนคืออะไรในเกม */
const SEC_WORD = /^\s*(วินาที|วิ\b|seconds?|secs?\b|s\b|秒|초|detik)/i
export function findInDesc(desc: string, v: unknown, pctFirst = false): { line: string; at: number; len: number; unit: 'sec' | '%' | null; scale: 1 | 100 } | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || !desc) return null
  // ตัวคูณในตาราง (10) = ค่า % ในคำอธิบาย (1000%) — ต้องมี % ตามหลังจริงเท่านั้น
  const pcHit = () => { const pc = Math.abs(v) <= 100 ? findNum(desc, +(v * 100).toFixed(4)) : null; return pc && pc.unit === '%' ? { ...pc, scale: 100 as const } : null }
  const plainHit = () => { const p = findNum(desc, v); return p && !(pctFirst && p.unit === 'sec') ? { ...p, scale: 1 as const } : null }
  return pctFirst ? (pcHit() ?? plainHit()) : (plainHit() ?? pcHit())
}
function findNum(desc: string, v: number): { line: string; at: number; len: number; unit: 'sec' | '%' | null } | null {
  const num = String(v)
  const re = new RegExp(`(?<![\\d.,])${num.replace('.', '\\.')}(?![\\d]|[.,]\\d)`)
  for (const raw of desc.replace(/\\n/g, '\n').split(/\n|(?<=[.!?。])\s+/)) {
    const line = raw.replace(/^[\s*・]+/, '').trim()
    const m = re.exec(line)
    if (!m) continue
    const rest = line.slice(m.index + num.length)
    return { line, at: m.index, len: num.length, unit: SEC_WORD.test(rest) ? 'sec' : /^\s*%/.test(rest) ? '%' : null }
  }
  return null
}

/** ไอคอนของสกิลที่ช่องต่าง ๆ อ้างถึง (skillCode / iconSkillCode …) */
export const loadSkillRefIcons = () => getJson<Record<string, string>>('text/icons.json').catch(() => ({}) as Record<string, string>)
/** รหัสกลุ่ม → รหัสความสามารถที่ใช้แทนชื่อ/ไอคอน */
export const loadRefAlias = () => getJson<Record<string, string>>('text/alias.json').catch(() => ({}) as Record<string, string>)
/** ช่องที่ค่าเป็นรหัสสกิล / รหัสความสามารถ */
export const SKILL_REF_FIELD = /[sS]kill(Code)?\d*$/
export const ABILITY_REF_FIELD = /[aA]bility(Category)?(Code|Icon)\d*$|^ability_cd$|^awakeAbilityGroup$/
/** ค่าที่เป็นรายชื่อเรนเจอร์คั่นด้วยจุลภาค (u1450e-sg,u1450h-sg,…) */
export const isRangerList = (v: unknown): v is string => typeof v === 'string' && /^(u\d|g\d)[\w-]*(,\s*(u\d|g\d)[\w-]*)+$/.test(v.trim())
/** ไอคอนค่าพลัง (รูปเดียวกับหน้ารายละเอียดเรนเจอร์) */
export function statImg(field: string): string | null {
  if (/^maxLeonardPoint$/.test(field)) return '/gacha/images/leonardpoint.png'
  if (/^(summonEnergy|energyReward|needEnergy|maxEnergy|mineral)/i.test(field)) return '/gacha/images/mineral.png'
  if (/(^|[a-z])(hp|Hp)(IncreaseAmount|$)|^(initial|final)Hp|^hp$|HpMax$/.test(field) && !/Rate$|HitPoint/.test(field)) return '/gacha/images/hp.png'
  if (/[dD]efen[cs]e/.test(field)) return '/gacha/images/def.png'
  if (/^(initial|final)Attack$|^attack(IncreaseAmount(Max)?)?$|^specialAttack(Delta(Max)?)?$|^attackDelta(Max)?$/.test(field)) return '/gacha/images/atk.png'
  if (/^(maxTalentGrade|talentGroup)$/.test(field)) return '/gacha/images/tlt4.png'
  return null
}
/** ไฟล์ไอคอนจาก text/icons.json ("skill_icon/x.png" / "ability_icon/x.png") → URL */
export const resUrl = (p: string) => `${RES}/${p}`

export const loadEntities = () => getJson<Record<string, string[]>>('indexes/entities.json')

/** u20261209-1530 / r20140211-0000 → 2026 */
export const yearOf = (updateId: string) => updateId.slice(1, 5)

// ── เวลา: แสดงเป็นเวลาไทยเสมอ (Asia/Bangkok) ตามรูปแบบของภาษา ──
const LOCALE: Record<string, string> = { th: 'th-TH', en: 'en-GB', id: 'id-ID', ko: 'ko-KR', zh: 'zh-TW', ja: 'ja-JP' }
export const localeOf = (lang: Lang | string) => LOCALE[lang] ?? 'en-GB'

export function fmtDate(ms: number, lang: Lang | string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat(localeOf(lang), { timeZone: 'Asia/Bangkok', ...opts }).format(ms)
}
export function fmtDateTime(ms: number, lang: Lang | string) {
  return fmtDate(ms, lang, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
}
export function fmtMonth(ym: string, lang: Lang | string, style: 'long' | 'short' = 'long') {
  const [y, m] = ym.split('-').map(Number)
  return new Intl.DateTimeFormat(localeOf(lang), { timeZone: 'UTC', month: style, year: 'numeric' }).format(Date.UTC(y, m - 1, 15))
}
export function fmtNum(v: number, lang: Lang | string, max = 4) {
  return new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: max }).format(v)
}

// ── ชนิดการเปลี่ยนแปลง ──
export const KIND_STYLE: Record<UhRangerKind, { th: string; en: string; text: string; bg: string; ring: string; dot: string; hex: string; icon: string }> = {
  buff: { th: 'บัฟ', en: 'Buff', text: 'text-emerald-200', bg: 'bg-emerald-500/15', ring: 'ring-emerald-400/40', dot: 'bg-emerald-400', hex: '#34d399', icon: 'trending_up' },
  nerf: { th: 'เนิร์ฟ', en: 'Nerf', text: 'text-rose-200', bg: 'bg-rose-500/15', ring: 'ring-rose-400/40', dot: 'bg-rose-400', hex: '#fb7185', icon: 'trending_down' },
  adjust: { th: 'ปรับ', en: 'Adjustment', text: 'text-amber-100', bg: 'bg-amber-400/15', ring: 'ring-amber-300/40', dot: 'bg-amber-300', hex: '#fcd34d', icon: 'tune' },
  new: { th: 'ใหม่', en: 'New', text: 'text-sky-100', bg: 'bg-sky-500/15', ring: 'ring-sky-400/40', dot: 'bg-sky-400', hex: '#38bdf8', icon: 'fiber_new' },
  resource: { th: 'ทรัพยากร', en: 'Resources', text: 'text-violet-100', bg: 'bg-violet-500/15', ring: 'ring-violet-400/40', dot: 'bg-violet-400', hex: '#a78bfa', icon: 'perm_media' },
  removed: { th: 'ถูกลบ', en: 'Removed', text: 'text-gray-200', bg: 'bg-gray-500/20', ring: 'ring-gray-400/40', dot: 'bg-gray-400', hex: '#9ca3af', icon: 'remove_circle_outline' },
  mixed: { th: 'ผสม', en: 'Mixed', text: 'text-orange-100', bg: 'bg-gradient-to-r from-emerald-500/20 to-rose-500/20', ring: 'ring-orange-300/40', dot: 'bg-orange-300', hex: '#fdba74', icon: 'swap_vert' },
  technical: { th: 'เทคนิค', en: 'Technical', text: 'text-slate-300', bg: 'bg-slate-500/15', ring: 'ring-slate-400/30', dot: 'bg-slate-400', hex: '#94a3b8', icon: 'build' },
}
export const kindLabel = (k: UhRangerKind) => trT(KIND_STYLE[k])

export const CONF_STYLE: Record<UhRecord['conf'], { th: string; en: string; cls: string; icon: string }> = {
  confirmed: { th: 'ยืนยันแล้ว', en: 'Confirmed', cls: 'text-emerald-200 bg-emerald-500/10 ring-emerald-400/30', icon: 'verified' },
  inferred: { th: 'อนุมาน', en: 'Inferred', cls: 'text-sky-200 bg-sky-500/10 ring-sky-400/30', icon: 'psychology' },
  needs_review: { th: 'รอตรวจสอบ', en: 'Needs Review', cls: 'text-amber-200 bg-amber-500/10 ring-amber-400/30', icon: 'help_outline' },
}

// ── หมวด ──
export const CATEGORIES: { id: string; th: string; en: string; icon: string; hex: string }[] = [
  { id: 'rangers', th: 'เรนเจอร์', en: 'Rangers', icon: 'person', hex: '#f472b6' },
  { id: 'ranger_stats', th: 'ค่าสถานะเรนเจอร์', en: 'Ranger Stats', icon: 'insights', hex: '#fb7185' },
  { id: 'skills', th: 'สกิล', en: 'Skills', icon: 'bolt', hex: '#facc15' },
  { id: 'abilities', th: 'ความสามารถ', en: 'Abilities', icon: 'auto_fix_high', hex: '#a3e635' },
  { id: 'talent', th: 'ศักยภาพ / พรสวรรค์', en: 'Potential / Talent', icon: 'stars', hex: '#c084fc' },
  { id: 'equipment', th: 'เกียร์', en: 'Equipment', icon: 'shield', hex: '#60a5fa' },
  { id: 'equipment_skills', th: 'สกิลเกียร์', en: 'Equipment Skills', icon: 'offline_bolt', hex: '#38bdf8' },
  { id: 'guardians', th: 'ผู้พิทักษ์', en: 'Guardians', icon: 'security', hex: '#f59e0b' },
  { id: 'enemies', th: 'ศัตรู', en: 'Enemies', icon: 'pest_control', hex: '#ef4444' },
  { id: 'main_stage', th: 'ด่านหลัก', en: 'Main Stage', icon: 'map', hex: '#22d3ee' },
  { id: 'special_stage', th: 'สเตจพิเศษ', en: 'Special Stage', icon: 'public', hex: '#2dd4bf' },
  { id: 'advent_stage', th: 'สเตจจุติ', en: 'Advent Stage', icon: 'local_fire_department', hex: '#f97316' },
  { id: 'event_stage', th: 'สเตจอีเวนต์', en: 'Event Stage', icon: 'celebration', hex: '#e879f9' },
  { id: 'infinity_tower', th: 'หอคอยอนันต์', en: 'Infinity Tower', icon: 'castle', hex: '#818cf8' },
  { id: 'guild_raid', th: 'กิลด์เรด', en: 'Guild Raid', icon: 'groups', hex: '#fb923c' },
  { id: 'guild_war', th: 'กิลด์วอร์', en: 'Guild War', icon: 'sports_kabaddi', hex: '#f87171' },
  { id: 'pvp', th: 'PvP', en: 'PvP', icon: 'sports_mma', hex: '#f43f5e' },
  { id: 'labyrinth', th: 'เขาวงกต', en: 'Labyrinth', icon: 'grid_view', hex: '#a78bfa' },
  { id: 'space_train', th: 'รถไฟอวกาศ', en: 'Space Train', icon: 'train', hex: '#8b5cf6' },
  { id: 'materials', th: 'วัตถุดิบ / ไอเทม', en: 'Materials', icon: 'science', hex: '#34d399' },
  { id: 'rewards', th: 'รางวัล', en: 'Rewards', icon: 'redeem', hex: '#fde047' },
  { id: 'gacha', th: 'กาชา', en: 'Gacha', icon: 'casino', hex: '#f0abfc' },
  { id: 'profile_images', th: 'รูปโปรไฟล์', en: 'Profile Images', icon: 'account_circle', hex: '#93c5fd' },
  { id: 'tower_skins', th: 'สกินปราสาท', en: 'Tower Skins', icon: 'fort', hex: '#fca5a5' },
  { id: 'animations', th: 'แอนิเมชันเรนเจอร์', en: 'Animations', icon: 'animation', hex: '#c4b5fd' },
  { id: 'sound', th: 'เสียง', en: 'Sound', icon: 'music_note', hex: '#67e8f9' },
  { id: 'localization', th: 'ข้อความ / แปลภาษา', en: 'Localization', icon: 'translate', hex: '#cbd5e1' },
  { id: 'game_system', th: 'ระบบเกม', en: 'Game System', icon: 'settings', hex: '#94a3b8' },
  { id: 'other', th: 'อื่น ๆ', en: 'Other', icon: 'more_horiz', hex: '#64748b' },
]
const CAT_MAP = new Map(CATEGORIES.map(c => [c.id, c]))
export const catOf = (id: string) => CAT_MAP.get(id) ?? CAT_MAP.get('other')!
export const catLabel = (id: string) => trT(catOf(id))

// ── ชื่อฟิลด์แบบที่ผู้เล่นเข้าใจ (สวิตช์ "ชื่อดิบ" แสดงชื่อคอลัมน์จริง) ──
type L2 = { th: string; en: string }
export const FIELD_LABEL: Record<string, L2> = {
  // unit
  initialAttack: { th: 'ATK เริ่มต้น', en: 'Base ATK' }, initialHp: { th: 'HP เริ่มต้น', en: 'Base HP' },
  finalAttack: { th: 'ATK สูงสุด (ตามตาราง)', en: 'Max ATK (table)' }, finalHp: { th: 'HP สูงสุด (ตามตาราง)', en: 'Max HP (table)' },
  specialAttack: { th: 'พลังเวทโจมตี', en: 'Magic ATK' }, defence: { th: 'พลังป้องกันกาย', en: 'Physical DEF' },
  specialDefence: { th: 'พลังป้องกันเวท', en: 'Magic DEF' }, criticalProbability: { th: 'อัตราคริติคอล', en: 'Critical Rate' },
  criticalRatio: { th: 'ดาเมจคริติคอล', en: 'Critical Damage' }, avoidProbability: { th: 'อัตราหลบหลีก', en: 'Evade Rate' },
  skillAvoidProbability: { th: 'อัตราหลบสกิล', en: 'Skill Evade Rate' }, skillResistance: { th: 'การต้านสกิล', en: 'Skill Resistance' },
  antiAvoidProb: { th: 'อัตราความแม่นยำ', en: 'Hit Rate' }, antiSkillAvoidProb: { th: 'ความแม่นยำของสกิล', en: 'Skill Hit Rate' },
  antiStunProb: { th: 'ต้านสตัน', en: 'Stun Resistance' }, antiKnockbackProb: { th: 'ต้านกระแทกถอยหลัง', en: 'Knockback Resistance' },
  antiSilenceProb: { th: 'ต้านห้ามใช้สกิล', en: 'Silence Resistance' }, attackRange: { th: 'ระยะโจมตี', en: 'ATK Range' },
  movingSpeed: { th: 'ความเร็วเคลื่อนที่', en: 'Move Speed' }, summonEnergy: { th: 'ค่าเรียก (แร่)', en: 'Summon Cost' },
  productionSpeed: { th: 'เวลาผลิต (วินาที)', en: 'Production Time (s)' }, attackDelay: { th: 'ดีเลย์โจมตี', en: 'ATK Delay' },
  attackScope: { th: 'จำนวนเป้าโจมตี', en: 'ATK Targets' }, knockbacks: { th: 'จำนวนกระแทกถอย', en: 'Knockbacks' },
  maxLevel: { th: 'เลเวลสูงสุด', en: 'Max Level' }, maxGrade: { th: 'ดาวสูงสุด', en: 'Max Grade' },
  maxLeonardPoint: { th: 'แต้มเลโอนาร์ดสูงสุด', en: 'Max Leonard Points' }, maxTalentGrade: { th: 'ระดับพรสวรรค์สูงสุด', en: 'Max Talent Grade' },
  skillCode: { th: 'สกิล 1', en: 'Skill 1' }, skillCode2: { th: 'สกิล 2', en: 'Skill 2' }, skillCode3: { th: 'สกิล 3', en: 'Skill 3' },
  iconSkillCode: { th: 'ไอคอนสกิล 1', en: 'Skill 1 icon' }, iconSkillCode2: { th: 'ไอคอนสกิล 2', en: 'Skill 2 icon' }, iconSkillCode3: { th: 'ไอคอนสกิล 3', en: 'Skill 3 icon' },
  passiveSkillCode: { th: 'สกิลติดตัว', en: 'Passive skill' },
  abilityCode: { th: 'ความสามารถ 1', en: 'Ability 1' }, abilityCode2: { th: 'ความสามารถ 2', en: 'Ability 2' },
  unitElement: { th: 'ธาตุ', en: 'Element' }, elementOpen: { th: 'เปิดธาตุแล้ว', en: 'Element unlocked' }, unitType: { th: 'บทบาท', en: 'Role' }, unitCategoryType: { th: 'สาย', en: 'Type' },
  grade: { th: 'ดาว', en: 'Grade' }, attackType: { th: 'ท่าโจมตี', en: 'Attack type' }, unitSize: { th: 'ขนาด', en: 'Size' },
  energyReward: { th: 'แร่ที่ศัตรูได้', en: 'Mineral reward' }, unitSpecialAbilityType: { th: 'คุณลักษณะพิเศษ', en: 'Special trait' },
  awakeAbilityGroup: { th: 'กลุ่มปลุกพลัง', en: 'Awakening group' }, awakeYn: { th: 'ปลุกพลังได้', en: 'Awakening' },
  talentGroup: { th: 'กลุ่มพรสวรรค์', en: 'Talent group' }, potentialStatGroup: { th: 'กลุ่มศักยภาพ', en: 'Potential group' },
  unitCodeAfterEvolution: { th: 'ร่างถัดไป', en: 'Next form' }, unitCodeAfterHyper: { th: 'ร่างไฮเปอร์', en: 'Hyper form' },
  // unit_reinforce_rate
  hpIncreaseAmount: { th: 'HP ต่อเลเวล', en: 'HP per level' }, attackIncreaseAmount: { th: 'ATK ต่อเลเวล', en: 'ATK per level' },
  hpIncreaseAmountMax: { th: 'HP ต่อเลเวล (หลังเลเวลตัน)', en: 'HP per level (past cap)' },
  attackIncreaseAmountMax: { th: 'ATK ต่อเลเวล (หลังเลเวลตัน)', en: 'ATK per level (past cap)' },
  specialAttackDelta: { th: 'พลังเวทต่อเลเวล', en: 'Magic ATK per level' }, generalDefenceDelta: { th: 'DEF กายต่อเลเวล', en: 'Phys DEF per level' },
  specialDefenceDelta: { th: 'DEF เวทต่อเลเวล', en: 'Magic DEF per level' },
  // skill
  factor: { th: 'ค่าหลัก (ดาเมจ/ผล)', en: 'Main factor' }, subFactor: { th: 'ค่ารอง (ระยะเวลา)', en: 'Sub factor (duration)' },
  buffFactor: { th: 'ค่าบัฟ / จำนวนเป้า', en: 'Buff factor / targets' }, probability: { th: 'โอกาสใช้สกิล', en: 'Skill chance' },
  preSuccessProbability: { th: 'โอกาสสำเร็จก่อนใช้', en: 'Pre-success chance' }, range: { th: 'ระยะ / พื้นที่', en: 'Range / area' },
  skillDelayTime: { th: 'ดีเลย์สกิล', en: 'Skill delay' }, targetType: { th: 'ชนิดเป้าหมาย', en: 'Target type' },
  skillType: { th: 'ชนิดผล', en: 'Effect type' }, itemType: { th: 'ชนิดไอเทม', en: 'Item type' }, skillTargetConditionType: { th: 'เงื่อนไขเป้า', en: 'Target condition' },
  factorType: { th: 'ชนิดค่าหลัก', en: 'Factor type' }, factorApplyType: { th: 'วิธีคิดค่าหลัก', en: 'Factor apply' },
  subFactorType: { th: 'ชนิดค่ารอง', en: 'Sub factor type' }, subFactorApplyType: { th: 'วิธีคิดค่ารอง', en: 'Sub factor apply' },
  buffFactorType: { th: 'ค่าพลังที่บัฟ', en: 'Buffed stat' }, buffFactorApplyType: { th: 'วิธีคิดบัฟ', en: 'Buff apply' },
  subSkills: { th: 'สกิลย่อย', en: 'Sub skills' }, rsearchRatio: { th: 'ตัวคูณเป้าด้านหลัง', en: 'Rear-target ratio' },
  skillProbCnt: { th: 'จำนวนครั้งต่อโอกาส', en: 'Proc count' }, timeSkillProb: { th: 'โอกาสสกิลตามเวลา', en: 'Timed skill chance' },
  timeSkillCnt: { th: 'จำนวนสกิลตามเวลา', en: 'Timed skill count' }, timeSkillDelay: { th: 'รอบสกิลตามเวลา', en: 'Timed skill interval' },
  affectEventStage: { th: 'มีผลกับ Event Stage', en: 'Affects Event Stage' }, affectGuardian: { th: 'มีผลกับผู้พิทักษ์', en: 'Affects Guardians' },
  affectColossus: { th: 'มีผลกับเรนเจอร์ไซส์ยักษ์', en: 'Affects Super Giants' }, summonRange: { th: 'ระยะอัญเชิญ', en: 'Summon range' },
  skillApplyTargetType: { th: 'ใช้กับเป้า', en: 'Applies to' }, objectUnitCode: { th: 'ยูนิตที่อัญเชิญ', en: 'Summoned unit' },
  // ability
  activeProbability: { th: 'โอกาสทำงาน', en: 'Activation chance' }, subBuffFactor: { th: 'ค่ารอง', en: 'Sub value' },
  actionType: { th: 'ชนิดการกระทำ', en: 'Action type' }, aptitudeType: { th: 'คุณลักษณะ', en: 'Aptitude' },
  activeOnType: { th: 'ทำงานในโหมด', en: 'Active in' }, activeWhenType: { th: 'ทำงานเมื่อ', en: 'Active when' },
  activeCondition1Type: { th: 'เงื่อนไข 1', en: 'Condition 1' }, activeCondition1Value: { th: 'ค่าเงื่อนไข 1', en: 'Condition 1 value' },
  activeCondition2Type: { th: 'เงื่อนไข 2', en: 'Condition 2' }, activeCondition2Value: { th: 'ค่าเงื่อนไข 2', en: 'Condition 2 value' },
  subAbilities: { th: 'ความสามารถย่อย', en: 'Sub abilities' }, activeSkillCode: { th: 'สกิลที่ใช้', en: 'Triggered skill' },
  // talent / potential / gear
  enhanceVal: { th: 'ค่าเสริม', en: 'Enhance value' }, enhanceType: { th: 'ชนิดการเสริม', en: 'Enhance type' },
  grth_val1: { th: 'ค่าเพิ่ม 1', en: 'Growth 1' }, grth_val2: { th: 'ค่าเพิ่ม 2', en: 'Growth 2' }, grth_cost: { th: 'ค่าอัป', en: 'Upgrade cost' },
  minValue: { th: 'ค่าต่ำสุด', en: 'Min value' }, maxValue: { th: 'ค่าสูงสุด', en: 'Max value' },
  maxEnchant: { th: 'เสริมแกร่งสูงสุด', en: 'Max enchant' }, equipGrade: { th: 'เกรดเกียร์', en: 'Gear grade' }, equipType: { th: 'ชนิดเกียร์', en: 'Gear type' },
  specialOptionCode: { th: 'ออปชันพิเศษ', en: 'Special option' }, msg: { th: 'ข้อความ', en: 'Text' },
  awakeAbilityRate1: { th: 'อัตราออปชันปลุกพลัง 1', en: 'Awakening rate 1' },
  registered: { th: 'วันที่ลงทะเบียน (เทคนิค)', en: 'Registered (technical)' }, modified: { th: 'วันที่แก้ไข (เทคนิค)', en: 'Modified (technical)' },
  created: { th: 'วันที่สร้าง (เทคนิค)', en: 'Created (technical)' },
}
export function fieldLabel(field: string, raw: boolean): string {
  if (raw) return field
  if (field === '__table__') return tr('ตาราง', 'Table')
  if (field === '__file__') return tr('ชื่อไฟล์', 'File name')
  if (field === '__pk__') return tr('คีย์หลักของตาราง', 'Primary key')
  const l = FIELD_LABEL[field]
  if (l) return trT(l)
  // ชื่อที่มีเลขลำดับ (reward4Code / stageCodeLv5 / artifactId12) → ป้ายตามรูปแบบ + เลข
  const n = field.match(/\d+/)?.[0] ?? ''
  const p = PATTERN_LABEL[field.replace(/\d+/g, '')]
  if (p) { const t = trT(p); return t.includes('{n}') ? t.replace('{n}', n).replace(/\s+$/, '') : n ? `${t} ${n}` : t }
  return humanize(field)
}
/** ป้ายตามรูปแบบชื่อคอลัมน์ (ตัดตัวเลขออกก่อนเทียบ) · {n} = ตัวเลขในชื่อ */
const PATTERN_LABEL: Record<string, { th: string; en: string }> = {
  itemName: { th: 'ชื่อไอเทม', en: 'Item name' }, itemDescription: { th: 'คำอธิบายไอเทม', en: 'Item description' },
  attack: { th: 'พลังโจมตี', en: 'Attack' }, hp: { th: 'HP', en: 'HP' }, maxEnergy: { th: 'พลังงานสูงสุด', en: 'Max energy' },
  needEnergy: { th: 'พลังงานที่ต้องใช้', en: 'Energy needed' }, data: { th: 'ข้อมูลด่าน', en: 'Stage data' }, point: { th: 'แต้ม', en: 'Points' },
  towerBossDamageDecrease: { th: 'ลดดาเมจที่บอสป้อมได้รับ', en: 'Tower boss damage reduction' }, stageName: { th: 'ชื่อด่านภายใน (ทีมพัฒนา)', en: 'Internal stage name (dev)' },
  stageCodeLv: { th: 'ด่าน เลเวล {n}', en: 'Stage (level {n})' }, stageTypeLv: { th: 'ประเภทด่าน เลเวล {n}', en: 'Stage type (level {n})' },
  rewardCode: { th: 'รางวัล {n}', en: 'Reward {n}' }, rewardType: { th: 'ประเภทรางวัล {n}', en: 'Reward {n} type' },
  rewardAmount: { th: 'จำนวนรางวัล {n}', en: 'Reward {n} amount' }, rewardCount: { th: 'จำนวนรางวัล {n}', en: 'Reward {n} count' },
  rewardWeight: { th: 'โอกาสสุ่มรางวัล {n} (น้ำหนัก)', en: 'Reward {n} weight' },
  firstRewardCode: { th: 'รางวัลเคลียร์ครั้งแรก {n}', en: 'First-clear reward {n}' }, firstRewardType: { th: 'ประเภทรางวัลเคลียร์ครั้งแรก {n}', en: 'First-clear reward {n} type' },
  firstRewardAmount: { th: 'จำนวนรางวัลเคลียร์ครั้งแรก {n}', en: 'First-clear reward {n} amount' },
  isDisplayFirstRewardUI: { th: 'แสดงรางวัลเคลียร์ครั้งแรก', en: 'Show first-clear reward' },
  artifactReward: { th: 'อาร์ติแฟกต์รางวัล {n}', en: 'Artifact reward {n}' }, artifactId: { th: 'อาร์ติแฟกต์ {n}', en: 'Artifact {n}' },
  rate: { th: 'อัตรา {n}', en: 'Rate {n}' }, rewardCoin: { th: 'เหรียญรางวัล', en: 'Coin reward' }, reward_info: { th: 'ข้อมูลรางวัล', en: 'Reward info' },
  shadowCenterX: { th: 'ตำแหน่งเงา X', en: 'Shadow X' }, shadowCenterY: { th: 'ตำแหน่งเงา Y', en: 'Shadow Y' },
  faceCenterX: { th: 'ตำแหน่งใบหน้า X', en: 'Face X' }, faceCenterY: { th: 'ตำแหน่งใบหน้า Y', en: 'Face Y' },
  bgRsourceId: { th: 'ฉากหลัง', en: 'Background' }, needHeart: { th: 'หัวใจที่ใช้ต่อการเล่น 1 ครั้ง', en: 'Hearts per play' },
  admissionRestrictionCount: { th: 'เข้าได้ต่อวัน', en: 'Entries per day' }, enemyTowerHp: { th: 'HP ป้อมศัตรู', en: 'Enemy tower HP' },
  buttonPointX: { th: 'ตำแหน่งปุ่ม X', en: 'Button X' }, buttonPointY: { th: 'ตำแหน่งปุ่ม Y', en: 'Button Y' },
  distance: { th: 'ระยะทางด่าน', en: 'Stage distance' }, stageDistance: { th: 'ระยะทางด่าน', en: 'Stage distance' },
  enemyTowerCode: { th: 'ป้อมศัตรู', en: 'Enemy tower' }, pointCond: { th: 'แต้มที่ต้องได้ {n}', en: 'Points needed {n}' },
  difficulty: { th: 'ความยาก', en: 'Difficulty' }, nextTileCode: { th: 'ช่องถัดไป {n}', en: 'Next tile {n}' },
  start_ymdt: { th: 'เวลาเริ่ม', en: 'Start' }, end_ymdt: { th: 'เวลาสิ้นสุด', en: 'End' }, timeLimit: { th: 'เวลาจำกัด', en: 'Time limit' },
  posX: { th: 'ตำแหน่ง X', en: 'Position X' }, posY: { th: 'ตำแหน่ง Y', en: 'Position Y' }, tileType: { th: 'ประเภทช่อง', en: 'Tile type' },
  stat_inc_amt: { th: 'ค่าที่เพิ่มต่อขั้น', en: 'Increase per step' }, bossLevel: { th: 'เลเวลบอส', en: 'Boss level' },
  generalDefenceDeltaMax: { th: 'DEF กายต่อเลเวล (สูงสุด)', en: 'Phys DEF per level (max)' },
  specialDefenceDeltaMax: { th: 'DEF เวทต่อเลเวล (สูงสุด)', en: 'Magic DEF per level (max)' },
  specialAttackDeltaMax: { th: 'พลังเวทต่อเลเวล (สูงสุด)', en: 'Magic ATK per level (max)' },
  spcl_area_nm: { th: 'ชื่อพื้นที่พิเศษ', en: 'Special area name' },
  iconAbilityCode: { th: 'ไอคอนความสามารถ {n}', en: 'Ability {n} icon' }, abilityCategoryCode: { th: 'ชนิดความสามารถ {n}', en: 'Ability {n} category' },
  awakeAbilityCode: { th: 'ความสามารถปลุกพลัง {n}', en: 'Awakening ability {n}' },
  awakeAbilityCategoryCode: { th: 'ชนิดความสามารถปลุกพลัง {n}', en: 'Awakening ability {n} category' },
  awakeAbilityIcon: { th: 'ไอคอนความสามารถปลุกพลัง {n}', en: 'Awakening ability {n} icon' },
  awakeAbilityRate: { th: 'โอกาสได้ความสามารถปลุกพลัง {n}', en: 'Awakening ability {n} chance' },
  awakeAbilityGroup: { th: 'ชุดความสามารถปลุกพลัง', en: 'Awakening ability set' },
  rangers: { th: 'เรนเจอร์ในกลุ่ม', en: 'Rangers in group' }, ability_cd: { th: 'ความสามารถของกลุ่ม', en: 'Group ability' },
  skillProjectileMoveSpeed: { th: 'ความเร็วกระสุนสกิล {n}', en: 'Skill {n} projectile speed' },
  projectileMoveSpeed: { th: 'ความเร็วกระสุน', en: 'Projectile speed' }, skillAttackType: { th: 'ประเภทการโจมตีสกิล {n}', en: 'Skill {n} attack type' },
  skillHitPointRate: { th: 'อัตราตำแหน่งโดนสกิล {n}', en: 'Skill {n} hit point rate' },
  potentialStatGroup: { th: 'กลุ่มค่าพลังศักยภาพ', en: 'Potential stat group' },
}
/** ชื่อคอลัมน์ที่ไม่มีในตาราง → คำอ่านได้ (rewardItemCode → Reward item code · grth_val1 → Grth val 1) */
function humanize(f: string): string {
  const w = f.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/_/g, ' ').trim().toLowerCase()
  return w ? w[0].toUpperCase() + w.slice(1) : f
}
/** ค่าที่เป็นรหัสชนิดของเกม → ป้ายที่ผู้เล่นเข้าใจ (เฉพาะที่แน่ใจ · ที่เหลือแสดงตามเดิม) */
const TARGET_TYPE: Record<string, L2> = {
  SELF: { th: 'ตนเอง', en: 'Self' }, SEARCH: { th: 'ศัตรูด้านหน้า', en: 'Front enemy' }, RSEARCH: { th: 'ศัตรูด้านหลัง', en: 'Rear enemy' },
}
const FACTOR_TYPE: Record<string, L2> = {
  NONE: { th: 'ไม่มี', en: 'None' }, FIXED: { th: 'ค่าคงที่', en: 'Fixed' }, ATTACK: { th: 'ตาม ATK', en: 'By ATK' }, HP: { th: 'ตาม HP', en: 'By HP' },
  GRADE: { th: 'ตามดาว', en: 'By grade' }, LEVEL: { th: 'ตามเลเวล', en: 'By level' },
}
const APPLY_TYPE: Record<string, L2> = {
  NONE: { th: 'ไม่มี', en: 'None' }, ADD: { th: 'บวก', en: 'Add' }, SUB: { th: 'ลบ', en: 'Subtract' }, MUL: { th: 'คูณ', en: 'Multiply' }, DIV: { th: 'หาร', en: 'Divide' },
}
/** ชนิดไอเทม (game_item.itemType) */
const ITEM_TYPE: Record<string, [string, string]> = {
  PROFILE_IMAGE: ['รูปโปรไฟล์', 'Profile image'], ET_GACHA: ['ตั๋วกาชาอีเวนต์', 'Event gacha ticket'], EV_MTRL: ['วัตถุดิบวิวัฒนาการ', 'Evolution material'],
  PUZZLE: ['ชิ้นส่วนปริศนา', 'Puzzle piece'], T_SKIN: ['สกินปราสาท', 'Castle skin'], RUBY: ['รูบี้', 'Ruby'], GEM: ['เจม', 'Gem'],
  GRDN_STONE: ['หินผู้พิทักษ์', 'Guardian stone'], COIN: ['เหรียญ', 'Coin'], EXP: ['ค่าประสบการณ์', 'EXP'],
}

function enumLabel(field: string, v: string, row?: Record<string, unknown>): string | null {
  if (field === 'itemType' && ITEM_TYPE[v]) return tr(...ITEM_TYPE[v])
  if (/^(sub)?[fF]actorType$|^subFactorType$/.test(field) && FACTOR_TYPE[v]) return trT(FACTOR_TYPE[v])
  if (/ApplyType$/.test(field) && APPLY_TYPE[v]) return trT(APPLY_TYPE[v])
  if (field === 'skillType') {
    // ชนิดผลที่ขึ้นกับค่าพลัง (บัฟ/ดีบัฟ) ต้องรู้ buffFactorType ของแถวเดียวกัน — ไม่มี = ตัดคำ NONE ทิ้ง
    const bf = typeof row?.buffFactorType === 'string' ? row.buffFactorType : 'NONE'
    const l = skillEffectLabel({ skillType: v, buffFactorType: bf } as SkillGame, '')
    return l && l !== v ? l.replace(/\s*NONE\s*/g, ' ').trim() : null
  }
  if (field === 'buffFactorType') return v === 'NONE' ? tr('ไม่มี', 'None') : statLabel(v) ?? null
  if (field === 'targetType' && TARGET_TYPE[v]) return trT(TARGET_TYPE[v])
  if (ELEMENT_FIELD.test(field) && ELEMENT_NAME[v.toLowerCase()]) return tr(...ELEMENT_NAME[v.toLowerCase()])
  if (field === 'equipType') {
    const E: Record<string, [string, string]> = { WEAPON: ['อาวุธ', 'Weapon'], ARMOR: ['ชุดเกราะ', 'Armor'], ACC: ['เครื่องประดับ', 'Accessory'] }
    return E[v] ? tr(...E[v]) : null
  }
  return null
}

/** ฟิลด์ที่ค่าเป็นจริง/เท็จ (0/1) → แสดงเป็นไอคอน + ใช่/ไม่ใช่ */
export const BOOL_FIELDS = new Set(['affectEventStage', 'affectGuardian', 'affectColossus', 'awakeYn', 'flightYn', 'isHyperUnit',
  'isTranscendentUnit', 'isAdventUnit', 'useYn', 'advanceAbleYn', 'goodGearYn', 'purchaseableYn', 'randomGetYn', 'elementOpen'])
/** ฟิลด์ที่เป็นสัดส่วน 0–1 (แสดงเป็น %) */
export const PCT_FIELDS = new Set(['probability', 'activeProbability', 'criticalProbability', 'avoidProbability', 'skillAvoidProbability',
  'skillResistance', 'antiAvoidProb', 'antiSkillAvoidProb', 'antiStunProb', 'antiKnockbackProb', 'antiSilenceProb', 'preSuccessProbability',
  'timeSkillProb'])

// ── ตัวเลขก่อน → หลัง (ไม่แสดง Infinity / NaN: ค่าเดิม 0 = แสดงแค่ผลต่าง) ──
export function numDelta(before: unknown, after: unknown): { d: number; pct: number | null } | null {
  if (typeof before !== 'number' || typeof after !== 'number' || !Number.isFinite(before) || !Number.isFinite(after)) return null
  const d = after - before
  const pct = before !== 0 ? (d / Math.abs(before)) * 100 : null
  return { d, pct: pct !== null && Number.isFinite(pct) ? pct : null }
}

export function fmtValue(field: string, v: unknown, lang: Lang | string, row?: Record<string, unknown>): string {
  if (field === 'talentGroup') return v ? tr('มีพรสวรรค์', 'Has talent') : tr('ไม่มีพรสวรรค์', 'No talent')
  if (v === null || v === undefined) return tr('(ไม่มีค่า)', '(none)')
  if (v === '') return tr('(ข้อความว่าง)', '(empty)')
  if (BOOL_FIELDS.has(field) && (v === 0 || v === 1 || typeof v === 'boolean')) return v ? tr('ใช่', 'Yes') : tr('ไม่ใช่', 'No')
  if (typeof v === 'number') {
    if (PCT_FIELDS.has(field) && Math.abs(v) <= 1.5) return `${fmtNum(+(v * 100).toFixed(3), lang)}%`
    return fmtNum(v, lang)
  }
  if (typeof v === 'string') return enumLabel(field, v, row) ?? v.replace(/\\n/g, '\n')
  return String(v)
}

export function fmtDelta(field: string, d: number, lang: Lang | string): string {
  const sign = d > 0 ? '+' : d < 0 ? '−' : '±'
  const a = Math.abs(d)
  if (PCT_FIELDS.has(field)) return `${sign}${fmtNum(+(a * 100).toFixed(3), lang)} pp`
  return `${sign}${fmtNum(a, lang)}`
}

// ── รูปเกม ──
const RES = 'https://rangers.lerico.net/res'
export const rangerThumb = (id: string) => `${RES}/${id}/${id}-thum.png`
export const skillIcon = (iconPath?: unknown, code?: string) =>
  typeof iconPath === 'string' && iconPath ? `${RES}/skill_icon/${iconPath}` : code ? `${RES}/skill_icon/skill_icon_${code}.png` : null
export const abilityIcon = (iconPath?: unknown, code?: string) =>
  typeof iconPath === 'string' && iconPath ? `${RES}/ability_icon/${iconPath}` : code ? `${RES}/ability_icon/${abilityBase(code)}_icon.png` : null
/** ผลย่อยของความสามารถ (ab231_bloodlust_a / _X) → รหัสความสามารถหลัก */
export const abilityBase = (code: string) => code.replace(/_X$/, '').replace(/_[a-z]$/, '')
export const gearIcon = (itemCode: string) => `${RES}/gear_icon/${itemCode}_icon.png`
/** ช่องที่เก็บธาตุ (unitElement / element / …Element) */
export const ELEMENT_FIELD = /^(unit)?[eE]lement$|Element$/
export const ELEMENT_NAME: Record<string, [string, string]> = {
  fire: ['ไฟ', 'Fire'], water: ['น้ำ', 'Water'], tree: ['ไม้', 'Wood'], wood: ['ไม้', 'Wood'], light: ['แสง', 'Light'], dark: ['มืด', 'Dark'], none: ['ไร้ธาตุ', 'No element'],
}
export const ELEMENT_IMG: Record<string, string> = {
  fire: '/gacha/images/Fire.png', water: '/gacha/images/Water.png', tree: '/gacha/images/Tree.png', wood: '/gacha/images/Tree.png',
  light: '/gacha/images/Light.png', dark: '/gacha/images/Dark.png',
}
export const TYPE_IMG: Record<string, string> = { AGI: '/gacha/images/Agi.png', STR: '/gacha/images/Str.png', INT: '/gacha/images/Int.png' }
export function starImg(grade: number, id: string) {
  const evo = /^u\d+h-/.test(id) ? 'hyper' : /^u\d+u-/.test(id) ? 'ultra' : 'normal'
  if (evo === 'hyper') return `/gacha/images/${grade}%23star.png`
  if (evo === 'ultra') return `/gacha/images/${grade}+star.png`
  return `/gacha/images/${grade}star.png`
}
/** รหัสเรนเจอร์ → ร่าง (e = ปกติ, u = อัลตร้า, h = ไฮเปอร์) */
export function evoOf(id: string): 'normal' | 'ultra' | 'hyper' | null {
  const m = id.match(/^u\d+([euh])-/)
  return m ? (m[1] === 'h' ? 'hyper' : m[1] === 'u' ? 'ultra' : 'normal') : null
}

export type { UhKind }
