'use client'
// ====================================================
// อนิเมชันบนแผนที่เขาวงกต (res/labyrinth_effect/*.sam) — แคนวาสเดียววาดทุกชิ้นในลูปเดียว
//   ของบนช่อง  labyrinth_landmark_<ชนิด>_m (ท่า start) — พิกัดเดียวกับภาพนิ่ง labyrinth_landmark_*.png (188×160, มุมซ้ายบน = 0,0)
//              หีบแห่งพร/หีบต้องสาป = artifactbox<n>_m_buff / _debuff
//   ฉากหลัง    10th_area_bg (เนบิวลา/ดาวตก) + 10th_area_object (บันไดลอย/อุกกาบาต) ท่า idle
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'

export const FX = 'labyrinth_effect/'
/** ชิ้นที่วาด: base = ชื่อไฟล์ใน labyrinth_effect · x,y = ตำแหน่งจุด 0,0 ของไฟล์ (พิกเซลของแผนที่) · s = ย่อ/ขยาย */
export interface FxItem { base: string; clip: string; x: number; y: number; s?: number; alpha?: number }
type Loaded = Awaited<ReturnType<typeof loadSam>>

/** ภาพอนิเมชันบนช่องตามชนิด (null = ไม่มี) */
export function landmarkFx(type: string): string | null {
  if (/^B_(NORMAL|HALF|DUAL)$/.test(type)) return 'labyrinth_landmark_stage_m'
  if (type === 'B_BOSS') return 'labyrinth_landmark_boss_m'
  const box = type.match(/^BOX(_BF|_DF)?_([ABC])$/)
  if (box) return `labyrinth_landmark_artifactbox${({ A: 1, B: 2, C: 3 } as const)[box[2] as 'A']}_m${box[1] === '_BF' ? '_buff' : box[1] === '_DF' ? '_debuff' : ''}`
  if (type === 'EXCHANGE') return 'labyrinth_landmark_exchange_m'
  if (/^REVIVAL/.test(type)) return 'labyrinth_landmark_revivalstage_m'
  return null
}

/**
 * แคนวาสเต็มกรอบ — view = กรอบพิกัดที่เห็น (x0,y0,w,h) · fit 'fill' = ยืดตามกรอบ (แผนที่ใช้ % อยู่แล้ว) · 'cover' = ฉากหลัง
 * onReady = โหลดครบทุกไฟล์แล้ว (ให้ผู้เรียกซ่อนภาพนิ่งที่ใช้แทนระหว่างโหลด)
 */
export default function FxLayer({ items, view, fit = 'fill', z, className = '', filter, onReady }: {
  items: FxItem[]; view: { x0: number; y0: number; w: number; h: number }; fit?: 'fill' | 'cover'; z?: number; className?: string; filter?: string
  onReady?: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const key = items.map(i => `${i.base}:${i.clip}:${i.x}:${i.y}:${i.s ?? 1}:${i.alpha ?? 1}`).join('|')
  const readyRef = useRef(onReady)
  useEffect(() => { readyRef.current = onReady })

  useEffect(() => {
    let live = true, raf = 0
    const bases = [...new Set(items.map(i => i.base))]
    Promise.all(bases.map(b => loadSam(FX + b).then(d => [b, d] as const))).then(list => {
      const cv = ref.current
      if (!live || !cv) return
      const lib = new Map<string, Loaded>(list)
      setReady(true); readyRef.current?.()
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      const draw = () => {
        if (!cv.offsetParent) { if (live && !still) raf = requestAnimationFrame(draw); return }
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr)
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, W, H)
        const zoom = fit === 'cover' ? Math.max(W / view.w, H / view.h) : W / view.w
        const ox = fit === 'cover' ? (W - view.w * zoom) / 2 - view.x0 * zoom : -view.x0 * zoom
        const oy = fit === 'cover' ? (H - view.h * zoom) / 2 - view.y0 * zoom : -view.y0 * zoom
        const tick = Math.floor(((performance.now() - t0) / 1000) * 30)
        for (const it of items) {
          const d = lib.get(it.base)
          const frames = d?.sam.animations[it.clip]
          if (!d || !frames?.length) continue
          const s = it.s ?? 1
          renderSAMFrame(ctx, frames[still ? 0 : tick % frames.length], d.sam.images, d.sprites,
            ox + it.x * zoom, oy + it.y * zoom, zoom * s, undefined, false, 0, 0, it.alpha ?? 1)
        }
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      draw()
    }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, view.x0, view.y0, view.w, view.h, fit])

  return (
    <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ zIndex: z, filter, opacity: ready ? 1 : 0, transition: 'opacity .4s' }} />
  )
}
