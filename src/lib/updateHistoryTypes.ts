// ====================================================
// updateHistoryTypes — ชนิดข้อมูลของ Update History (/update-history) ใช้ได้ทั้งฝั่ง browser และ emit
//
// ที่มา: สคริปต์ส่วนตัวของผู้ดูแล diff ไฟล์ข้อมูลเกมทุกรุ่นที่ถอดได้ (ตารางต่อตาราง เรียงตามเวลา)
//   → .gamedata/history/ (branch gamedata) → scripts/emit-data.ts → public/data/update-history/
// เผยแพร่เฉพาะค่าที่ได้จากการเทียบ (ฟิลด์ที่เปลี่ยน ก่อน/หลัง) — ไม่มีไฟล์ดิบ / กุญแจ / ตารางเต็ม
// วันที่ = เวลาที่ไฟล์ข้อมูลรุ่นนั้นปรากฏ (timestamp ในชื่อไฟล์) ไม่ใช่วันประกาศอัปเดตอย่างเป็นทางการ
// ====================================================

export type UhKind = 'buff' | 'nerf' | 'adjust' | 'new' | 'removed' | 'resource' | 'technical'
export type UhRangerKind = UhKind | 'mixed'
export type UhConf = 'confirmed' | 'inferred' | 'needs_review'
export type UhOp = 'ins' | 'del' | 'mod' | 'modrow' | 'sum' | 'schema' | 'meta' | 'res-first' | 'res-update'

export interface UhSource {
  /** ไฟล์รุ่นใหม่ (เช่น skill_1796795430873.db) */
  file: string
  /** ไฟล์รุ่นก่อนหน้าที่ใช้เทียบ (null = เป็นไฟล์แรกของทรัพยากรนั้น) */
  prev: string | null
  ts: number
  prevTs?: number
  /** sha256 16 ตัวแรกของไฟล์ดิบ (ตรวจย้อนได้) */
  sha?: string
  prevSha?: string
  /** มีรุ่นระหว่างทางที่โหลด/ถอดไม่ได้กี่รุ่น (เทียบข้ามรุ่น) */
  missingBetween?: number
  /** เวลามาจากชื่อไฟล์แบบ yyyymmddHHMMSS (ไม่ทราบโซนเวลา) */
  stamp?: boolean
}

export interface UhSummary {
  inserted: number
  deleted: number
  modified: number
  fields: Record<string, number>
  keyCols: string[] | null
  groups: Record<string, number>
  groupCount: number
  sampleInserted: string[]
  sampleDeleted: string[]
}

export interface UhRecord {
  id: string
  ts: number
  update: string
  op: UhOp
  table: string
  folder?: string
  cat: string
  kind: UhKind
  conf: UhConf
  /** กฎที่ใช้จัดประเภท (ตรวจสอบได้) */
  rule: string
  key: string
  entity: string
  rangers: string[]
  /** ผู้ใช้สกิล/ความสามารถที่ไม่ใช่เรนเจอร์ (ศัตรู / ผู้พิทักษ์ / บอส) — เพื่อแสดงรูปเท่านั้น */
  owners?: string[]
  /** ชื่อในเกม (ไอเทม/เกียร์) ต่อภาษา — ใส่ตอนคัดลอกข้อมูลจาก .gamedata/lang */
  names?: Record<string, string>
  /** พรสวรรค์หลัก: ผลทั้งชุดก่อน/หลัง (แถวหลัก + ผลย่อยตามลำดับรหัส) — null = ไม่มีแถวหลักในรุ่นนั้น */
  /** ความสามารถ: ค่าก่อนของทุกช่องที่เปลี่ยนในอัปเดตเดียวกัน (ใช้สรุปผลก่อน → หลัง) */
  prev?: Record<string, unknown>
  /** ช่องที่เป็นรายการรหัส (subSkills / subAbilities): รายละเอียดของแต่ละรหัสที่อยู่ในรายการก่อน/หลัง */
  refRows?: Record<string, Record<string, unknown>>
  tal?: { root: string; before: UhTalEff[] | null; after: UhTalEff[] | null }
  src: UhSource
  v: number
  field?: string
  before?: unknown
  after?: unknown
  row?: Record<string, unknown>
  changes?: Record<string, [unknown, unknown]>
  lang?: string
  ctx?: Record<string, unknown>
  summary?: UhSummary
  res?: {
    folder: string; size: number; prevSize: number | null; ext: string
    /** แพ็กเกจรูป: ไฟล์ที่เพิ่ม/เปลี่ยนเทียบรุ่นก่อน (จากรายชื่อไฟล์ + CRC ในแพ็กเกจ) · ตัดที่ 120 ชื่อ */
    files?: { new: string[]; changed: string[]; nNew: number; nChanged: number; nRemoved: number }
  }
  /** แก้ไขด้วยมือ (content/update-history/overrides.json) */
  override?: { note?: string; by?: string; was?: { kind: UhKind; conf: UhConf } }
}

export interface UhUpdate {
  id: string
  start: number
  end: number
  /** วันที่ (เวลาไทย) */
  date: string
  /** true = ชุดไฟล์ทรัพยากรที่เวลามาจากชื่อไฟล์ (ไม่ทราบโซนเวลา) */
  stamp: boolean
  n: number
  /** จำนวนรายการ ต่อหมวด ต่อชนิด */
  c: Record<string, Partial<Record<UhKind, number>>>
  /** เรนเจอร์ที่ได้รับผล → ชนิดรวมของอัปเดตนี้ (buff+nerf = mixed) */
  r: Record<string, UhRangerKind>
  tables: Record<string, { file: string; prev: string | null; ts: number; sha?: string }>
  /** เรนเจอร์ใหม่ (แถว unit ที่เพิ่ม) / เกียร์ใหม่ (game_item_equip ที่เพิ่ม) ของอัปเดตนี้ */
  x?: { newRangers: string[]; newGears: string[] }
}

export interface UhManifest {
  schema: number
  generatedAt: string
  lastCheck: string | null
  latestUpdate: { id: string; start: number; date: string } | null
  dbCoverageStart: number | null
  years: Record<string, { updates: number; records: number; months: Record<string, number> }>
  totals: Partial<Record<UhKind, number>>
  updates: number
  dbUpdates: number
  records: number
  rangersWithHistory: number
  coverage: { complete: boolean; gaps: number }
  overrides?: number
}

export interface UhCoverageTable {
  versionsListed: number | null
  firstListed: string | null
  lastListed: string | null
  decryptable: number | null
  baseline: { file: string; ts: number } | null
  examined: number
  failed: number
  problems: number
}
export interface UhCoverage {
  tables: Record<string, UhCoverageTable>
  gaps: { table: string; reason: string; files?: string[]; undecodable?: number; before?: string }[]
  complete: boolean
  note: string
  resources?: { folders: number; files: number; first: string | null; last: string | null }
}

/** rangers.json: เรนเจอร์ → [อัปเดต, ชนิด, จำนวนรายการ] + เห็นครั้งแรกในข้อมูล (ms) */
export type UhRangerIndex = Record<string, { u: [string, UhRangerKind, number][]; first: number | null }>

export const UH_KINDS: UhKind[] = ['buff', 'nerf', 'adjust', 'new', 'resource', 'removed']

export interface UhTalEff { code: string; type: string; amount: number; apply: string; sec: number; p?: number }
