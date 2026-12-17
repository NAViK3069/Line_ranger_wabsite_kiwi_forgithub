'use client'

import { useEffect, useRef, useState } from 'react'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'

/**
 * ดาวของสเตจพิเศษ — อนิเมชันท่า idle ของ res/<sa>/sp_planet_<sa>.sam (ชุดเดียวกับ /special-stage แต่ไม่มีปุ่มด่าน/ป้ายชื่อ)
 * กรอบ .sam มีที่ว่างรอบดาวเยอะ → ตอนโหลด วาดบางเฟรมลง canvas ชั่วคราว หาขอบภาพจริง (alpha · รวมหลายเฟรมกันขอบหลุดตอนขยับ)
 * แล้วเล่นทุกเฟรมโดยขยายช่วงนั้นให้เต็มกล่อง · เล่นเฉพาะตอนอยู่บนจอ · ผู้ใช้ลดการเคลื่อนไหว = ภาพนิ่ง
 */
export default function PlanetStill({ code, dim }: { code: string; dim: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!visible) return
    let live = true, raf = 0
    loadSam(`${code}/sp_planet_${code}`).then(({ sam, sprites }) => {
      const cv = ref.current
      const clip = sam.animations.idle?.length ? 'idle' : Object.keys(sam.animations).find(k => !k.startsWith('_') && sam.animations[k]?.length)
      const frames = clip ? sam.animations[clip] : null
      if (!live || !cv || !frames?.length) return
      // หาขอบภาพจริง (หน่วยพิกัดของไฟล์ .sam)
      const { w, h, x, y } = sam.canvas
      const z0 = Math.min(1, 400 / Math.max(w, h))
      const off = document.createElement('canvas')
      off.width = Math.ceil(w * z0); off.height = Math.ceil(h * z0)
      const octx = off.getContext('2d', { willReadFrequently: true })!
      let x0 = off.width, y0 = off.height, x1 = -1, y1 = -1
      try {
        const step = Math.max(1, Math.floor(frames.length / 8))
        for (let f = 0; f < frames.length; f += step) {
          octx.clearRect(0, 0, off.width, off.height)
          renderSAMFrame(octx, frames[f], sam.images, sprites, -x * z0, -y * z0, z0)
          const px = octx.getImageData(0, 0, off.width, off.height).data
          for (let j = 0; j < off.height; j++) for (let i = 0; i < off.width; i++) {
            if (px[(j * off.width + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j }
          }
        }
      } catch { /* รูปข้ามโดเมนอ่านพิกเซลไม่ได้ → ใช้ทั้งกรอบ */ }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = off.width - 1; y1 = off.height - 1 }
      const bx = x0 / z0 + x, by = y0 / z0 + y, bw = (x1 - x0 + 1) / z0, bh = (y1 - y0 + 1) / z0
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      let shown = false
      const draw = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = Math.max(1, Math.round(cv.clientWidth * dpr)), H = Math.max(1, Math.round(cv.clientHeight * dpr))
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
        const Z = Math.min(W / bw, H / bh) * 0.9
        const i = still ? 0 : Math.floor(((performance.now() - t0) / 1000) * 30) % frames.length
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, W, H)
        renderSAMFrame(ctx, frames[i], sam.images, sprites, (W - bw * Z) / 2 - bx * Z, (H - bh * Z) / 2 - by * Z, Z)
        if (!shown) { shown = true; setReady(true) }
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      draw()
    }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [code, visible])
  return (
    <canvas ref={ref} aria-hidden className={`absolute inset-0 w-full h-full ${dim ? 'brightness-75 saturate-50' : ''}`}
      style={{ opacity: ready ? 1 : 0, transition: 'opacity .3s' }} />
  )
}
