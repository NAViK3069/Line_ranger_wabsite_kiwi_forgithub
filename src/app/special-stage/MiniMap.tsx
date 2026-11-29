'use client'

// ====================================================
// MiniMap — มินิแมพของหน้าต่างเข้าด่านพิเศษแบบในเกม
//   กรอบ + แถบตาราง + ป้อมเรา (เหลือง) / ป้อมศัตรู (แดง) = hd/special/effect/ui-minimap.sam (ท่า loop)
//   พิกัดในไฟล์ (พิกเซล .sam, กรอบ 400×80): ป้อมเรา x 86.5 · ป้อมศัตรู x 312.5 · แถวไอคอน y 15.5
//   ป้อมกลางสนาม = hd/special/special_stage_entry_ui specialstage_minimap_icon_0N (ธนู 02 · น้ำ 01 · แร่ 03)
//   at = ตำแหน่งบนแถบ 0 (ป้อมเรา) → 1 (ป้อมศัตรู)
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'
import { GameIcon } from '../infinity-tower/atlas'
import type { StageTower } from './towers'

/** พื้นที่วาด (พิกเซล .sam): กรอบโลหะยื่นเหนือกรอบไฟล์ขึ้นไป 13 px → เริ่มที่ y = −14 ถึง 60 */
const W = 400, Y0 = -14, H = 74
const ALLY_X = 86.5, ENEMY_X = 312.5, ROW_Y = 15.5
/** ไอคอนมินิแมพของแต่ละชนิดป้อม */
export const MINIMAP_ICON: Record<number, number> = { 1: 2, 2: 1, 3: 3 }

export default function MiniMap({ towers, className = '' }: { towers: StageTower[] | null; className?: string }) {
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
        renderSAMFrame(ctx, frames[i], sam.images, sprites, -sam.canvas.x * zoom, (-sam.canvas.y - Y0) * zoom, zoom)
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
          style={{ left: `${((ALLY_X + (ENEMY_X - ALLY_X) * t.at) / W) * 100}%`, top: `${((ROW_Y - Y0) / H) * 100}%`, width: `${(12 / W) * 100}%`, aspectRatio: '12 / 14' }}>
          <GameIcon icon={{ atlas: 'specialentry', frame: `specialstage_minimap_icon_0${MINIMAP_ICON[t.type] ?? t.type}.png` }} className="absolute inset-0 w-full h-full" />
        </span>
      ))}
    </div>
  )
}
