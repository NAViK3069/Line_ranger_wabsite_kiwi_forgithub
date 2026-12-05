'use client'

// ====================================================
// LevelBadge — ป้ายเลเวลผู้เล่นแบบมุมซ้ายบนของหน้าล็อบบี้ในเกม (ชุดเดียวกับหน้า /lobby)
//   ใช้ตารางของ /lobby ตรงๆ: SCENE_DEFAULT (ตำแหน่งชิ้นส่วนกลุ่มโปรไฟล์) + applyProfile (สลับชิ้นตามระดับ)
//   วาดด้วย <img> ซ้อนกัน (หลอดยืดกลางวาดลง canvas — ดู Stretch) — รูปทั้งหมดอยู่บนเว็บเรา (/gacha/images) · รูปโปรไฟล์ = lerico ตรงๆ
//   พื้นที่วาด 170×126 (กรอบ 164×82 + ธงห้อยลงล่าง + เสาธงยื่นซ้าย) · size = ความกว้างที่แสดงจริง (px)
// ====================================================

import { useEffect, useMemo, useRef } from 'react'
import { SCENE_DEFAULT, expandScene, valueToRef, digitUrls, optionValue, PROFILE_IMG_OPTIONS, type ScenePart } from '../lobby/scene'
import { applyProfile, PROFILE_DEFAULT, type ProfileTier } from '../lobby/profile'

const BOX_W = 170, BOX_H = 126
/** badge = ป้ายเลเวลอย่างเดียว (เสาธง + ธง + หลอด + เลข) — ทุกชิ้นอยู่ในช่วง x 0–106 ของพื้นที่วาด (เสาธงกว้าง 106) */
const BADGE_W = 106
/** จุดกลางกรอบในพื้นที่วาด (เสาธงยื่นซ้าย 87 · ธงขึ้นบน 43) */
const OX = 87, OY = 43
/** รูปโปรไฟล์ที่มีสำเนาบนเว็บเรา (res-mirror.json) */
const DEFAULT_PIC = optionValue(PROFILE_IMG_OPTIONS, 'profile_img_001')

const urlOf = (v: string) => { const r = valueToRef(v); return r?.kind === 'image' ? r.url : '' }

// กลุ่มโปรไฟล์ของฉากล็อบบี้ (ตำแหน่ง/ลำดับชิ้นเหมือนกันทุกระดับ — applyProfile สลับแค่ไฟล์)
const PROFILE_UNITS = expandScene(SCENE_DEFAULT.filter(i => i.id === 'profile'))

/**
 * หลอด (ยืดกลาง): หัว | กลาง(ยืด) | ท้าย — วาดลง canvas ที่ความละเอียดจริงของจอ (ขนาดแสดง × dpr)
 * ไม่ใช้ CSS border-image: พอป้ายถูกย่อ/ขยาย (transform scale) รอยต่อสามท่อนตกเศษพิกเซล → เห็นเส้นตัดบางๆ
 * ที่นี่ปัดขอบทุกท่อนเป็นพิกเซลเต็ม แล้ววาดช่วงกลางเลยใต้หัว/ท้ายข้างละ 1px → ไม่มีช่องโหว่
 */
function Stretch({ url, x, y, w, cap, k }: { url: string; x: number; y: number; w: number; cap: number; k: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv || !url) return
    let live = true
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (!live) return
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      const z = k * dpr                                       // 1 px ของไฟล์ = z px ของ canvas
      const sw = img.naturalWidth, sh = img.naturalHeight
      const W = Math.max(1, Math.round(w * z)), H = Math.max(1, Math.round(sh * z))
      cv.width = W; cv.height = H
      const ctx = cv.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      const capSrc = Math.max(0, Math.min(cap, Math.floor(sw / 2)))
      const capDst = Math.min(Math.round(capSrc * z), Math.floor(W / 2))
      const midSrc = sw - capSrc * 2
      if (midSrc > 0 && W - capDst * 2 > 0) {
        const m0 = Math.max(0, capDst - 1), m1 = Math.min(W, W - capDst + 1)
        ctx.drawImage(img, capSrc, 0, midSrc, sh, m0, 0, m1 - m0, H)
      }
      if (capDst > 0) {
        ctx.drawImage(img, 0, 0, capSrc, sh, 0, 0, capDst, H)
        ctx.drawImage(img, sw - capSrc, 0, capSrc, sh, W - capDst, 0, capDst, H)
      }
    }
    img.src = url
    return () => { live = false }
  }, [url, w, cap, k])
  return <canvas ref={ref} aria-hidden className="absolute block" style={{ left: x, top: y - 8, width: w, height: 16 }} />
}

function Part({ p, k }: { p: ScenePart; k: number }) {
  const x = OX + p.dx, y = OY + p.dy
  if (p.kind === 'stretch') {
    // หลอด: ยึดขอบซ้าย ยืดเฉพาะช่วงกลาง (หัวท้าย cap px คงเดิม) — สูง 16 ตามไฟล์เกม
    const w = Math.max(1, ((p.w ?? 0) * Math.max(0, Math.min(100, p.pct ?? 100))) / 100)
    return <Stretch url={urlOf(p.option)} x={x} y={y} w={w} cap={p.cap ?? 0} k={k} />
  }
  if (p.kind === 'digits') {
    return (
      <span aria-hidden className="absolute flex" style={{ left: x, top: y, transform: `translate(-50%,-50%) scale(${p.scale})` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {digitUrls(p).map((u, i) => <img key={i} src={urlOf(u)} alt="" draggable={false} className="block max-w-none" />)}
      </span>
    )
  }
  const url = urlOf(p.option)
  if (!url) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" draggable={false} decoding="async" className="absolute block max-w-none" style={{
      left: x, top: y,
      transform: `translate(-50%,${p.anchor === 'top' ? '0' : '-50%'}) scale(${p.scale})`,
      transformOrigin: p.anchor === 'top' ? 'center top' : 'center',
    }} />
  )
}

export default function LevelBadge({ tier, level, gauge, size = 170, pic = DEFAULT_PIC, badge = false, className = '' }: {
  tier: ProfileTier
  level: number
  /** ความยาวหลอด % */
  gauge: number
  size?: number
  /** ค่าตัวเลือกรูปโปรไฟล์ (PROFILE_IMG_OPTIONS) */
  pic?: string
  /** ป้ายเลเวลอย่างเดียว ไม่มีกรอบ + รูปโปรไฟล์ (size = ความกว้างของป้าย) */
  badge?: boolean
  className?: string
}) {
  const parts = useMemo(() => {
    const st = { ...PROFILE_DEFAULT, img: pic, tier, level: String(level), gauge: Math.max(2, Math.min(100, gauge)) }
    const u = applyProfile(PROFILE_UNITS, st)[0]
    return (u?.parts ?? []).filter(p => p.visible && (p.option || p.kind === 'digits') && !(badge && (p.id === 'pic' || p.id === 'frame')))
      .sort((a, b) => a.order - b.order)
  }, [tier, level, gauge, pic, badge])
  const W = badge ? BADGE_W : BOX_W
  const k = size / W
  return (
    <div className={`relative shrink-0 select-none ${className}`} style={{ width: size, height: BOX_H * k }} role="img" aria-label={`${tier} level ${level}`}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: BOX_H, transform: `scale(${k})` }}>
        {parts.map(p => <Part key={p.id} p={p} k={k} />)}
      </div>
    </div>
  )
}
