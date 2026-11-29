'use client'

// ====================================================
// MiniMap — มินิแมพของหน้าต่างเข้าด่านพิเศษแบบในเกม
//   แถบตาราง + ป้อมเรา (เหลือง) / ป้อมศัตรู (แดง) = hd/special/effect/ui-minimap.sam (ท่า loop) — ไม่วาดกรอบโลหะรอบแถบ
//   พิกัดในไฟล์ (พิกเซล .sam, กรอบ 400×80): ป้อมเรา x 86.5 · ป้อมศัตรู x 312.5 · แถวไอคอน y 15.5
//   ป้อมกลางสนาม = hd/special/special_stage_entry_ui specialstage_minimap_icon_0N (ธนู 02 · น้ำ 01 · แร่ 03)
//   ตำแหน่งบนแถบ = ระยะของป้อม ÷ ระยะสนาม (0 = ป้อมเรา → 1 = ป้อมศัตรู) — ตรงกับภาพเกม
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'
import { GameIcon } from '../infinity-tower/atlas'
import type { StageTower } from './towers'

/** ชิ้นที่ไม่วาด (กรอบโลหะ/ฐานรอบแถบ — เกะกะบนเว็บ) */
const SKIP = new Set(['ui-minimap_67x29_2.png', 'ui-minimap_67x29.png', 'ui-minimap_236x20.png',
  'ui-minimap_352x43.png', 'ui-minimap_380x41.png', 'ui-minimap_382x71.png'])
/** พื้นที่วาด (พิกเซล .sam) = แค่แถบตาราง 272×35 ที่ x 64–336, y −1.5–33.5 (เผื่อขอบ 1 px) */
const X0 = 63, W = 274, Y0 = -2.5, H = 37
const ALLY_X = 86.5, ENEMY_X = 312.5, ROW_Y = 15.5
/** ไอคอนป้อมกลางสนาม 12×14 px ในไฟล์ — ขยาย 1.5 เท่าให้สูงพอๆ กับป้อมเรา/ศัตรู (21 px) อ่านง่ายบนเว็บ */
const TOWER_W = 18
/** ไอคอนมินิแมพของแต่ละชนิดป้อม */
export const MINIMAP_ICON: Record<number, number> = { 1: 2, 2: 1, 3: 3 }

export default function MiniMap({ towers, distance, className = '' }: { towers: StageTower[] | null; distance: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true, raf = 0
    loadSam('hd/special/effect/ui-minimap').then(({ sam, sprites }) => {
      const cv = ref.current
      const frames = sam.animations.loop?.length ? sam.animations.loop : sam.animations.intro
      if (!live || !cv || !frames?.length) return
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      let shown = false
      const draw = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const cw = Math.round(cv.clientWidth * dpr), ch = Math.round(cv.clientHeight * dpr)
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch }
        const zoom = cw / W
        const i = still ? frames.length - 1 : Math.floor(((performance.now() - t0) / 1000) * 30) % frames.length
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, cw, ch)
        const frame = frames[i].filter(([, r]) => !SKIP.has(sam.images[r]?.name ?? ''))
        renderSAMFrame(ctx, frame, sam.images, sprites, (-sam.canvas.x - X0) * zoom, (-sam.canvas.y - Y0) * zoom, zoom)
        if (!shown) { shown = true; setReady(true) }
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      draw()
    }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [])

  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${W} / ${H}` }}>
      <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block w-full h-full" style={{ opacity: ready ? 1 : 0, transition: 'opacity .3s' }} />
      {ready && towers?.map((t, i) => (
        <span key={i} className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${((ALLY_X + (ENEMY_X - ALLY_X) * Math.min(1, t.loc / Math.max(1, distance)) - X0) / W) * 100}%`, top: `${((ROW_Y - Y0) / H) * 100}%`, width: `${(TOWER_W / W) * 100}%`, aspectRatio: '12 / 14' }}>
          <GameIcon icon={{ atlas: 'specialentry', frame: `specialstage_minimap_icon_0${MINIMAP_ICON[t.type] ?? t.type}.png` }} className="absolute inset-0 w-full h-full" />
        </span>
      ))}
    </div>
  )
}
