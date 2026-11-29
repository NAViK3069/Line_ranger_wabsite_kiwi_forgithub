'use client'

// ====================================================
// GameBackground — พื้นหลังทั้งเว็บ = หน้าสเตจพิเศษของเกม (libgame 0x17603c0)
//   1. special_area_ui/specialstage_common_bg.png ขยาย 4/3 anchor กลางล่าง → สูงเต็มจอพอดี (480 px × 4/3 = 640)
//   2. special_area_effect/sp_bg_3 → sp_bg_2 → sp_bg_1 (.sam ท่า idle วนไปเรื่อยๆ) วางกลางจอ — กรอบ 1136×640 = เต็มจอ
//   สเกลเดียวกันทั้งหมด: 640 พิกเซลของไฟล์ = ความสูงจอ (จอกว้างมาก = ขยายให้ภาพพื้นเต็มความกว้างแทน)
//   ประหยัดเครื่อง: 30 fps · แท็บซ่อน = หยุด (requestAnimationFrame) · ผู้ใช้ตั้งลดการเคลื่อนไหว = ภาพนิ่ง
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '@/app/gear-options/tutorials/sam'

const BG = `${LERICO_ORIGIN}/res/special_area_ui/specialstage_common_bg.png`
/** ภาพพื้น 1040×480 px × 4/3 → หน่วยเดียวกับ .sam (640 = สูงจอ) */
const BG_W = 1040 * (4 / 3), BG_H = 480 * (4 / 3)
const EFFECTS = ['special_area_effect/sp_bg_3', 'special_area_effect/sp_bg_2', 'special_area_effect/sp_bg_1']

export default function GameBackground() {
  const cv = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  useEffect(() => {
    let live = true, raf = 0
    Promise.all(EFFECTS.map(p => loadSam(p).catch(() => null))).then(list => {
      const layers = list.filter((x): x is NonNullable<typeof x> => !!x).map(d => ({
        ...d, frames: d.sam.animations.idle?.length ? d.sam.animations.idle : Object.values(d.sam.animations).find(f => f?.length) ?? [],
      })).filter(l => l.frames.length)
      const c = cv.current
      if (!live || !c || !layers.length) return
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      let last = -1
      const draw = (now: number) => {
        const f = Math.floor(((now - t0) / 1000) * 30)
        if (f !== last || still) {
          last = f
          const dpr = Math.min(1.5, window.devicePixelRatio || 1)
          const W = window.innerWidth, H = window.innerHeight
          const cw = Math.round(W * dpr), ch = Math.round(H * dpr)
          if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch }
          const k = Math.max(H / BG_H, W / BG_W) * dpr   // พิกเซลจอ ต่อ พิกเซลไฟล์
          const ctx = c.getContext('2d')!
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, cw, ch)
          for (const l of layers) {
            const { w, h, x, y } = l.sam.canvas
            const i = still ? 0 : f % l.frames.length
            renderSAMFrame(ctx, l.frames[i], l.sam.images, l.sprites, (cw - w * k) / 2 - x * k, (ch - h * k) / 2 - y * k, k)
          }
        }
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      raf = requestAnimationFrame(draw)
    })
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [])

  // ภาพพื้น: กลางล่าง สูงเต็มจอ (หรือกว้างเต็มจอถ้าจอกว้างมาก)
  const k = size.h ? Math.max(size.h / BG_H, size.w / BG_W) : 0
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0d0618]">
      {k > 0 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={BG} alt="" draggable={false} className="absolute bottom-0 left-1/2 max-w-none -translate-x-1/2 select-none"
          style={{ width: BG_W * k, height: BG_H * k }} />
      )}
      <canvas ref={cv} className="absolute inset-0 block h-full w-full" />
      {/* หรี่ลงนิดหน่อย ให้เนื้อหาเด่นกว่าฉาก */}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  )
}
