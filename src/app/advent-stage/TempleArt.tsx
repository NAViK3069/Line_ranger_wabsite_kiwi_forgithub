'use client'

// ====================================================
// วิหารของพื้นที่แบบหน้าหลักสเตจจุติในเกม (res/advent_select) — ใช้ในการ์ดพื้นที่
//   ชั้นจากหลังไปหน้า: เอฟเฟกต์ธาตุ fx81-adventstage0N-b (ฉากในช่องระหว่างเสา) → วิหาร advent_main_temple
//   → เรนเจอร์จุติ (รูป <unit>-thum.png) + ดาวเกรดบนแท่นฐาน → fx81-adventstage0N-f (กรอบเรืองแสง + ตราธาตุมีปีกบนหลังคา)
//   เกมเลือกไฟล์ fx ตามธาตุ (libgame: "advent_select/fx81-adventstage0%d-b.sam"): 01 ไม้ · 02 ไฟ · 03 น้ำ
//   ไฟล์ b/f ใช้เวทีเดียวกัน 280×380 → วาดด้วยการแปลงพิกัดชุดเดียวกัน ภาพจึงซ้อนตรงกับวิหารพอดี
//   อนิเมชันเล่นเฉพาะตอนอยู่บนจอ (โหลดไฟล์เมื่อเลื่อนมาใกล้ครั้งแรก)
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'
import { GameIcon, useIconUrl } from '../infinity-tower/atlas'
import { thumbOf } from '../main-stage/StageParts'

/** fx ตามธาตุของพื้นที่ */
const FX_NO: Record<string, number> = { tree: 1, fire: 2, water: 3 }

/**
 * มุมซ้ายบนของวิหาร (310×434 ในภาพ) บนเวทีของไฟล์ fx (280×380) — หน่วยเดียวกับพิกเซลของ atlas
 * วัดจากไฟล์: กรอบเรืองแสง fx-f (198×248 กลางที่ 140,227 · ขอบเรือง ~12) = ช่องระหว่างเสาของวิหาร
 * (x 70–240 · y 145–370 กลางที่ 155,257) → เลื่อน (−15, −30) · ตราธาตุมีปีก (กลาง 141,7) จึงลงยอดหลังคาพอดี
 */
const STAGE = { x0: -15, y0: -30, w: 310, h: 434 }
/**
 * ฉากธาตุ (fx-b) เห็นเฉพาะในช่องระหว่างเสา — ละอองน้ำบางเม็ดเกิดไกลนอกเวที (x > 1000) แล้วลอยเข้ามา
 * เป็น % ของ canvas (กว้าง 2 เท่า สูง 1.6 เท่าของวิหาร): x = (0.5 + x/310)/2 · y = (y/434 + 0.4)/1.6
 */
const OPENING_CLIP = 'inset(45.9% 36.3% 21.4% 36.3%)'

/** เล่นท่า start ของ .sam โดยยึดพิกัดเวทีของไฟล์ (ไม่ย่อให้พอดีภาพ) — กล่องแม่ = วิหาร */
function StageFx({ base, play, clip }: { base: string; play: boolean; clip?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true, raf = 0
    loadSam(base).then(({ sam, sprites }) => {
      const cv = ref.current
      const name = sam.animations.start?.length ? 'start' : Object.keys(sam.animations).find(k => !k.startsWith('_') && sam.animations[k]?.length) ?? ''
      const frames = sam.animations[name]
      if (!live || !cv || !frames?.length) return
      const still = !play || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      const fps = sam.animRate || 30
      const draw = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr)
        if (!W || !H) { if (live && !still) raf = requestAnimationFrame(draw); return }
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
        // canvas กว้าง 2 เท่า สูง 1.6 เท่าของวิหาร (เผื่อตราธาตุ/แสงที่ล้นขอบ) — วิหารอยู่กลางแนวนอน ขอบล่างวิหารสูงจากก้น canvas 0.2 เท่า
        const zoom = W / 2 / STAGE.w
        const ox = W / 4 - STAGE.x0 * zoom
        const oy = H - STAGE.h * 1.2 * zoom - STAGE.y0 * zoom
        const i = still ? 30 % frames.length : Math.floor(((performance.now() - t0) / 1000) * fps) % frames.length
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, W, H)
        renderSAMFrame(ctx, frames[i], sam.images, sprites, ox, oy, zoom)
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      draw()
    }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [base, play])
  return <canvas ref={ref} aria-hidden style={clip ? { clipPath: clip } : undefined}
    className="pointer-events-none absolute left-[-50%] w-[200%] bottom-[-20%] h-[160%]" />
}

/** ดาวเกรดบนแท่นฐานวิหาร (y ≈ 398/434) ใต้เรนเจอร์ (hd/common/star_layer) — ≥ 6 = ภาพดาวมีปีก 94–198 × 50 · น้อยกว่า = ดาวดวงเดียวเรียงกัน */
const WINGED_W: Record<number, number> = { 6: 94, 7: 128, 8: 164, 9: 198 }
function TempleStars({ stars }: { stars: { set: number; n: number } }) {
  const star = (n: number) => ({ atlas: 'starlayer' as const, frame: `com_level0${stars.set}_star0${n}.png` })
  // ความกว้างเทียบกับวิหาร (310): ดาว 3 ดวงมีปีก (164 px) = 56% ของวิหาร — กว้างเกือบเต็มแท่นฐาน
  const scale = 0.56 / 164
  if (WINGED_W[stars.n]) {
    return (
      <span className="absolute left-1/2 top-[91.7%] -translate-x-1/2 -translate-y-1/2 flex" style={{ width: `${WINGED_W[stars.n] * scale * 100}%`, aspectRatio: `${WINGED_W[stars.n]} / 50` }}>
        <GameIcon icon={star(stars.n)} className="w-full h-full" />
      </span>
    )
  }
  return (
    <span className="absolute left-1/2 top-[91.7%] -translate-x-1/2 -translate-y-1/2 flex justify-center -space-x-[3%] w-[80%]">
      {Array.from({ length: Math.min(5, stars.n) }, (_, i) => <GameIcon key={i} icon={star(1)} className="w-[20%] aspect-square" />)}
    </span>
  )
}

/** ชื่อธาตุภาษาอังกฤษตามเกม (lang PROPERTIES UNIT_ELEMENT_FIRE / WATER / TREE) + สีตัวหนังสือ */
const ELEMENT_LABEL: Record<string, { name: string; color: string }> = {
  tree: { name: 'WOOD', color: '#9be55a' },
  water: { name: 'WATER', color: '#6fd6ff' },
  fire: { name: 'FIRE', color: '#ff9a52' },
}

/** ขนาดป้ายธาตุ (เทียบความกว้างวิหาร) — ป้ายแคปซูลยาว PILL_W × สูง PILL_H */
const PILL_W = 40, PILL_H = 12

/**
 * พื้นป้าย = advent_leonard_point_bg.png (40×34 แคปซูล) ยืดเฉพาะช่วงกลาง ปลายมนคงรูป
 * วาดลง canvas เป็นภาพเดียวครั้งเดียว (ไม่ใช้ border-image ที่แบ่ง 9 ช่องแล้วเห็นรอยต่อระหว่างช่อง)
 */
let pillPromise: Promise<string | null> | null = null
function pillImage(src: string): Promise<string | null> {
  if (!pillPromise) {
    pillPromise = new Promise(res => {
      const img = new Image()
      img.onload = () => {
        const sw = img.naturalWidth, sh = img.naturalHeight, cap = Math.floor(sh / 2)   // ปลายมน = ครึ่งความสูง
        const Z = 3   // วาด 3 เท่า ให้คมตอนแสดงบนการ์ดใหญ่
        const W = Math.round(sh * (PILL_W / PILL_H)) * Z, H = sh * Z
        const cv = document.createElement('canvas')
        cv.width = W; cv.height = H
        const ctx = cv.getContext('2d')!
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, cap, sh, 0, 0, cap * Z, H)                                // ปลายซ้าย
        ctx.drawImage(img, cap, 0, sw - cap * 2, sh, cap * Z, 0, W - cap * Z * 2, H)       // ช่วงกลาง (ยืด)
        ctx.drawImage(img, sw - cap, 0, cap, sh, W - cap * Z, 0, cap * Z, H)               // ปลายขวา
        res(cv.toDataURL('image/png'))
      }
      img.onerror = () => { pillPromise = null; res(null) }
      img.src = src
    })
  }
  return pillPromise
}

/** ป้ายธาตุบนหน้าจั่ว — y ≈ 80/434 ของภาพวิหาร (ใต้ตราธาตุ ชิดคานบน — แบบป้าย MY ของเกม) */
function ElementPill({ element }: { element: string }) {
  const src = useIconUrl({ atlas: 'advent', frame: 'advent_leonard_point_bg.png' })
  const [bg, setBg] = useState<string | null>(null)
  useEffect(() => {
    if (!src) return
    let live = true
    pillImage(src).then(u => { if (live) setBg(u) })
    return () => { live = false }
  }, [src])
  const lb = ELEMENT_LABEL[element]
  if (!lb) return null
  return (
    <span aria-hidden className="absolute left-1/2 top-[18.4%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
      style={{
        width: `${PILL_W}cqw`, height: `${PILL_H}cqw`,
        ...(bg ? { backgroundImage: `url(${bg})`, backgroundSize: '100% 100%' } : { background: 'rgba(60,45,40,.55)', borderRadius: 999 }),
      }}>
      <span className="font-[family-name:var(--font-line)] leading-none tracking-wide [text-shadow:0_1px_0_rgba(0,0,0,0.6)]"
        style={{ fontSize: '7.4cqw', color: lb.color }}>{lb.name}</span>
    </span>
  )
}

/**
 * ชื่อเรนเจอร์ (อังกฤษ) บนคานหน้าวิหาร — ตำแหน่งเดียวกับ "TIME 02:08:13" ของเกม (แถบคาน y 100–140 ของภาพวิหาร)
 * สีน้ำตาลเข้ม · ชื่อยาวย่อขนาดตัวหนังสือให้พอดีคาน (กว้าง ~84% ของวิหาร)
 */
function NameBand({ name }: { name: string }) {
  const color = '#4a3020'
  const size = Math.min(8, 84 / Math.max(1, name.length * 0.58))
  return (
    <span aria-hidden className="absolute left-1/2 top-[27.9%] -translate-x-1/2 -translate-y-1/2 w-[86%] text-center whitespace-nowrap overflow-hidden font-[family-name:var(--font-line)] leading-none [text-shadow:0_1px_0_rgba(255,255,255,0.55)]"
      style={{ fontSize: `${size}cqw`, color }}>{name}</span>
  )
}

export default function TempleArt({ element, unit, alt, name, stars, className = '' }: { element: string; unit: string; alt: string; name?: string; stars?: { set: number; n: number } | null; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { setInView(e.isIntersecting); if (e.isIntersecting) setSeen(true) }, { rootMargin: '150px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const fx = `advent_select/fx81-adventstage0${FX_NO[element] ?? 1}`
  return (
    <div ref={ref} className={`relative aspect-[310/434] ${className}`} style={{ containerType: 'inline-size' }}>
      {seen && <StageFx base={`${fx}-b`} play={inView} clip={OPENING_CLIP} />}
      <GameIcon icon={{ atlas: 'advent', frame: 'advent_main_temple.png' }} className="absolute inset-0 w-full h-full" />
      {/* เรนเจอร์จุติ = รูป <unit>-thum.png (รูปเดียวกับในรายการรางวัล) เต็มความกว้างช่องระหว่างเสา (x 23–77%) ยืนชิดพื้นช่อง (y 85%) */}
      <span className="absolute left-[21%] right-[21%] bottom-[15%] aspect-square">
        <GameIcon icon={thumbOf(unit)} alt={alt} className="w-full h-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]" />
      </span>
      {stars && stars.n > 0 && <TempleStars stars={stars} />}
      <ElementPill element={element} />
      {name && <NameBand name={name} />}
      {seen && <StageFx base={`${fx}-f`} play={inView} />}
    </div>
  )
}
