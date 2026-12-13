'use client'

// ====================================================
// ลีโอนาร์ดจากฉากสอนเล่น (res/hd/tutorial/tutorial-leonard) — ประดับแบนเนอร์หน้า Update History
// เล่น loop-idle วนไปเรื่อย ๆ แล้วสลับเป็น text-idle (ท่าพูด) เป็นช่วง ๆ · กลับด้านให้หันไปทางขวา
// หยุดวาดเมื่อเลื่อนพ้นจอ · ผู้ใช้ที่ตั้งลดภาพเคลื่อนไหว = ภาพนิ่งเฟรมแรก
// ====================================================

import { useEffect, useRef } from 'react'
import { SAMParser } from '@/lib/animation/samParser'
import { animBBoxLoose, disposeSprites, loadSprites, renderSAMFrame } from '@/lib/animation/samRenderer'
import { localResUrl } from '@/lib/gameRes'

const BASE = 'hd/tutorial/tutorial-leonard/tutorial-leonard'
const IDLE = 'loop-idle'
const TALK = 'text-idle'
/** เล่นท่ายืน 3–5 รอบ แล้วพูด 1 รอบ */
const idleRounds = () => 3 + Math.floor(Math.random() * 3)

export default function LeonardMascot({ className = '', onTalk }: { className?: string; onTalk?: (talking: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const talkCb = useRef(onTalk)
  useEffect(() => { talkCb.current = onTalk }, [onTalk])

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    let alive = true, raf = 0, visible = true
    let sprites: Awaited<ReturnType<typeof loadSprites>> | null = null
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(cv)
    ;(async () => {
      const [samBuf, plistBuf, png] = await Promise.all([
        fetch(localResUrl(`${BASE}.sam`)).then(r => { if (!r.ok) throw new Error('sam'); return r.arrayBuffer() }),
        fetch(localResUrl(`${BASE}.plist`)).then(r => { if (!r.ok) throw new Error('plist'); return r.arrayBuffer() }),
        fetch(localResUrl(`${BASE}.png`)).then(r => { if (!r.ok) throw new Error('png'); return r.blob() }),
      ])
      if (!alive) return
      const sam = new SAMParser(samBuf)
      sprites = await loadSprites(plistBuf, png)
      if (!alive) { disposeSprites(sprites); return }
      const sp = sprites
      const anims = [IDLE, TALK].filter(n => sam.animations[n]?.length)
      if (!anims.length) return
      // กรอบรวมของทั้งสองท่า → ขนาด/ตำแหน่งคงที่ ไม่กระตุกตอนสลับท่า
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const n of anims) {
        const b = animBBoxLoose(sam, sp, n)
        if (b) { x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); y0 = Math.min(y0, b.y0); y1 = Math.max(y1, b.y1) }
      }
      if (x0 === Infinity) return
      const pivot = (x0 + x1) / 2
      const fps = sam.animRate || 24
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const ctx = cv.getContext('2d')
      if (!ctx) return

      let anim = sam.animations[IDLE]?.length ? IDLE : anims[0], frame = 0, rounds = idleRounds()
      const draw = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const w = cv.clientWidth, h = cv.clientHeight
        if (!w || !h) return
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, cv.width, cv.height)
        const zoom = Math.min((cv.width * 0.96) / (x1 - x0), (cv.height * 0.96) / (y1 - y0))
        // ยืนชิดขอบล่าง กึ่งกลางแนวนอน (กลับด้านรอบแกนกลางตัว จึงไม่ขยับที่)
        const ox = cv.width / 2 - pivot * zoom
        const oy = cv.height - y1 * zoom - cv.height * 0.01
        const f = sam.animations[anim][frame]
        if (f) renderSAMFrame(ctx, f, sam.images, sp, ox, oy, zoom, undefined, true, pivot)
      }
      if (still) { draw(); return }
      const step = 1000 / fps
      let next = performance.now()
      const tick = (now: number) => {
        if (!alive) return
        raf = requestAnimationFrame(tick)
        if (!visible || now < next) return
        next = Math.max(next + step, now - step)
        draw()
        frame++
        if (frame >= sam.animations[anim].length) {
          frame = 0
          if (anim === IDLE && --rounds <= 0 && sam.animations[TALK]?.length) { anim = TALK; talkCb.current?.(true) }
          else if (anim === TALK) { anim = IDLE; rounds = idleRounds(); talkCb.current?.(false) }
        }
      }
      raf = requestAnimationFrame(tick)
    })().catch(() => { /* โหลดไม่ได้ = ไม่แสดง (แบนเนอร์ยังใช้ได้ตามปกติ) */ })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      io.disconnect()
      if (sprites) disposeSprites(sprites)
    }
  }, [])

  return <canvas ref={ref} className={className} aria-hidden />
}
