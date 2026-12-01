// ====================================================
// skillEffectIcon — ไอคอนผลสกิลเหนือหัวยูนิต (แบบเดียวกับเกม)
//
// ข้อมูล: skill.attackedEffect = ชื่อเฟรมในชีต res/skill_effect_icon/skill_effect_icon.plist
//         skill.skillEffectIconType = ท่าของไอคอน
// libgame (v12.4.2):
//   enum (0xd387a0): FLASH 1 · TINT 2 · MOVE 3 · SCALE 4 · ROTATE 5 · SHAKE 6 · อื่นๆ 0
//   SkillEffectIcon (0xcc053c): สไปรต์ "%s.png" กลางโหนด 2×2 pt → ท่าวนตลอด
//     RepeatForever(EaseElastic(seq, 0.3)) — CCEaseElastic ตัวฐานของ cocos2d-x 2 ไม่แปลงเวลา (เชิงเส้น)
//     MOVE / SHAKE : MoveBy(0.231, (0, −10pt)) → MoveBy(0.231, (0, +10pt))
//     SCALE        : ScaleTo(0.231, 1.15) → ScaleTo(0.231, 1.0)
//     ROTATE       : RotateBy(1.0, 360°)
//     TINT         : TintBy(0.363, −100,−100,−100) → TintBy(0.363, +100,+100,+100)
//     FLASH / อื่นๆ : นิ่ง
//   วางบนยูนิต (UnitNode ทุกจุดที่สร้าง เช่น 0xcd20ec): ลบไอคอนเดิม (tag 0x1be9fe) ก่อน → ยูนิตละ 1 ไอคอน
//     จุดยึด (0.5, 0) ที่ (0, ความสูงยูนิต + 5pt) จากตำแหน่งยูนิต (= กลางกรอบไฟล์ .sam = จุดยืน)
//     ความสูงยูนิต (UnitNode slot 0x7b8 = 0xd0a1b8) = UnitData ความสูง (0xd5c15c) × สเกลยูนิต
//       UnitData ความสูง = ความสูงรูป res/<id>/<id>-thum.png (CCSprite::create → contentSize.height, แคชไว้)
//       ถ้าได้ 0 → ใช้ contentSize ของโหนดยูนิตแทน · ไอคอนถูก setScale ตามสเกลยูนิตด้วย (ยูนิตปกติ = 1)
//   ระยะแสดง: ฟังก์ชันแสดงไอคอนให้ยูนิต (0xbc62ec) ใช้ DelayTime(2.0) → RemoveSelf เป็นค่าตั้งต้น
// ====================================================

import { proxyFile, corsImage, loadResDir } from '@/lib/staticApi'

import { parsePlist } from './plistParser'

export const SKILL_ICON_SECONDS = 2.0
/** ช่วงเฟดหายก่อนครบเวลา (เว็บเพิ่มเอง — ในเกมไอคอนหายทันที) */
export const ICON_FADE_SECONDS = 0.2
/** ขนาดโหนด 2×2 pt — กลางสไปรต์อยู่สูงกว่าจุดยึด 1pt */
const NODE_HALF_PT = 1
const LIFT_PT = 5

export interface SkillIconSpec { name: string; type: string }
/** ไอคอนของสกิล 1 ช่อง: ฝั่งศัตรูที่โดน + ฝั่งตัวเอง (ผลที่ targetType = SELF) */
export interface SkillIconSet { enemy: SkillIconSpec | null; self: SkillIconSpec | null }

export interface IconSheet {
  img: HTMLImageElement
  frames: Map<string, { x: number; y: number; w: number; h: number; rotated: boolean }>
}

const BASE = 'https://rangers.lerico.net/res/skill_effect_icon/skill_effect_icon'
const thumbH = new Map<string, Promise<number>>()

/** ความสูงยูนิตแบบเกม (world px = px ของรูป hd) จาก -thum.png · โหลดไม่ได้ = 0 (ให้ผู้เรียกใช้กรอบไฟล์แทน) */
export function loadUnitIconHeight(unitId: string): Promise<number> {
  let p = thumbH.get(unitId)
  if (!p) {
    p = new Promise<number>(resolve => {
      const img = new Image()
      img.onload = () => resolve(img.naturalHeight || 0)
      img.onerror = () => { thumbH.delete(unitId); resolve(0) }
      img.src = `https://rangers.lerico.net/res/${unitId}/${unitId}-thum.png`
    })
    thumbH.set(unitId, p)
  }
  return p
}
let pending: Promise<IconSheet | null> | null = null
let cached: { version: string; sheet: IconSheet } | null = null
let nextCheck = 0

export function loadSkillIconSheet(): Promise<IconSheet | null> {
  if (pending) return pending
  if (cached && Date.now() < nextCheck) return Promise.resolve(cached.sheet)
  pending = (async () => {
    const entries = await loadResDir('skill_effect_icon')
    const revisions = ['plist', 'png'].map(ext => {
      const file = entries.find(e => e.name === `skill_effect_icon.${ext}`)
      if (!file) throw new Error(`Missing icon atlas ${ext}`)
      return file.date + '-' + file.size
    })
    const version = revisions.join('_')
    if (cached?.version !== version) {
      const url = (ext: string) => proxyFile(`${BASE}.${ext}?v=${encodeURIComponent(version)}`)
      const res = await fetch(url('plist'))
      if (!res.ok) throw new Error(`Icon atlas HTTP ${res.status}`)
      const plist = parsePlist(await res.arrayBuffer())
      type Entry = { textureRect: string; textureRotated?: boolean; aliases?: string[] }
      const frames: IconSheet['frames'] = new Map()
      for (const [name, entry] of Object.entries<Entry>(plist.frames)) {
        const rect = entry.textureRect?.match(/\d+/g)?.map(Number)
        if (!rect || rect.length !== 4) continue
        const [x, y, w, h] = rect
        const frame = { x, y, w, h, rotated: !!entry.textureRotated }
        for (const key of [name, ...(entry.aliases ?? [])]) frames.set(key.replace(/\.png$/i, ''), frame)
      }
      if (!frames.size) throw new Error('Empty skill icon atlas')
      const img = new Image()
      const src = url('png')
      corsImage(img, src)
      img.src = src
      await img.decode()
      cached = { version, sheet: { img, frames } }
    }
    nextCheck = Date.now() + 300_000
    return cached.sheet
  })().catch(() => cached?.sheet ?? null).finally(() => { pending = null })
  return pending
}

/** สถานะท่าของไอคอน ณ เวลา t วินาทีหลังขึ้น — dy เป็น pt (บวก = ลง), rot เป็นองศา */
export function iconPose(type: string, t: number): { dyPt: number; scale: number; rot: number; bright: number } {
  const tri = (period: number) => {
    const half = period / 2
    const p = t % period
    return p < half ? p / half : 1 - (p - half) / half   // 0 → 1 → 0
  }
  switch (type) {
    case 'MOVE':
    case 'SHAKE':
      return { dyPt: 10 * tri(0.462), scale: 1, rot: 0, bright: 1 }
    case 'SCALE':
      return { dyPt: 0, scale: 1 + 0.15 * tri(0.462), rot: 0, bright: 1 }
    case 'ROTATE':
      return { dyPt: 0, scale: 1, rot: (t % 1) * 360, bright: 1 }
    case 'TINT':
      return { dyPt: 0, scale: 1, rot: 0, bright: 1 - (100 / 255) * tri(0.726) }
    default:
      return { dyPt: 0, scale: 1, rot: 0, bright: 1 }
  }
}

/**
 * วาดไอคอนเหนือยูนิต
 *   nodeX/nodeY = ตำแหน่งยูนิตบนจอ (กลางกรอบไฟล์ = จุดยืน) · heightPx = ความสูงกรอบไฟล์ (world px) · z = ซูม
 *   world px = pt × 2 (ไฟล์ hd) → ไอคอน 43 px ในชีต = 43 world px
 */
export function drawSkillIcon(
  ctx: CanvasRenderingContext2D, sheet: IconSheet, spec: SkillIconSpec,
  nodeX: number, nodeY: number, heightPx: number, z: number, t: number,
): void {
  const f = sheet.frames.get(spec.name)
  if (!f) return
  const pose = iconPose(spec.type, t)
  const PX = 2   // world px ต่อ pt
  const cx = nodeX
  const cy = nodeY - (heightPx + (LIFT_PT + NODE_HALF_PT) * PX) * z + pose.dyPt * PX * z
  const w = (f.rotated ? f.h : f.w) * z * pose.scale
  const h = (f.rotated ? f.w : f.h) * z * pose.scale
  ctx.save()
  ctx.translate(cx, cy)
  if (pose.rot) ctx.rotate((pose.rot * Math.PI) / 180)
  if (pose.bright < 1) ctx.filter = `brightness(${pose.bright})`
  if (f.rotated) {
    // TexturePacker หมุนเฟรมตามเข็ม 90° ในชีต → หมุนกลับตอนวาด
    ctx.rotate(-Math.PI / 2)
    ctx.drawImage(sheet.img, f.x, f.y, f.h, f.w, -h / 2, -w / 2, h, w)
  } else {
    ctx.drawImage(sheet.img, f.x, f.y, f.w, f.h, -w / 2, -h / 2, w, h)
  }
  ctx.restore()
}

/** ไอคอนของสกิลจากต้นไม้ผล (หลัก + ย่อย) — ผลที่มาทีหลังทับของก่อน (เกมมีไอคอนได้ทีละ 1 ต่อยูนิต) */
interface IconNode { attackedEffect?: string; effectIconType?: string; targetType: string; subs?: IconNode[] }
export function iconSetOfSkill(root?: IconNode): SkillIconSet | null {
  const out: SkillIconSet = { enemy: null, self: null }
  function visit(n: IconNode) {
    if (n.attackedEffect) {
      const spec = { name: n.attackedEffect, type: n.effectIconType ?? '' }
      if (n.targetType === 'SELF') out.self = spec
      else out.enemy = spec
    }
    n.subs?.forEach(visit)
  }
  if (root) visit(root)
  return out.enemy || out.self ? out : null
}
