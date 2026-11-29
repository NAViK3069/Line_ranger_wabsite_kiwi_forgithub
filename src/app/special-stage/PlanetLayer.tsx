'use client'

// ====================================================
// PlanetLayer — หน้าต่างดาวของ Special Stage แบบในเกม (SpecialStagePlanetLayer · libgame 0x1770f00 / 0x177184c)
//
// พิกัดทั้งหมด = pt ของเกม จุดเริ่ม (0,0) = กลางดาว, y ขึ้นบน:
//   ดาว        res/<sa>/sp_planet_<sa>.sam ท่า idle — กลางกรอบ .sam อยู่เหนือ (0,0) ขึ้นไป 14 pt
//   ปุ่มด่าน   special_stage.buttonPointX/Y — anchor กลางปุ่ม (SpecialStageButton 0x1767080)
//              ด่านปกติ = specialstage_btn_normal + เลขด่าน (หลักที่ 5–6 ของรหัส sp16|01 → 1) ตรงกลางปุ่ม
//              ด่านสุดท้าย = specialstage_btn_final (ไม่มีเลข) · เข้าครบแล้วเกมใช้ *_01 (สีเทา)
//   ป้ายชื่อ   res/<sa>/ml_specialstage_star_<sa>_txt_<ภาษา>.png ที่ special_area.name_point
//   ธงอีเวนต์  specialstage_icon_event + ml_specialstage_icon_event_txt_<ภาษา> ที่ evt_flag_point (ดาวที่ exps_evt_badge = 1)
// ขนาดภาพ: วัดจากภาพหน้าจอเกม (เหมืองแร่ลึกลับ — 1.46 px ต่อ pt) → ภาพทุกชิ้นในหน้าต่างนี้ = 0.36 pt ต่อพิกเซลของไฟล์
//   (วงปุ่ม 27 pt · ป้ายชื่อกว้าง 110 pt) · ดาว .sam ใหญ่กว่า = 0.45 pt ต่อพิกเซล (กว้าง ~125 pt) ตำแหน่งปุ่ม/ป้ายชื่อตรงกับข้อมูลเกมทุกจุด
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { TIcon } from '@/lib/infinityTower'
import type { SpArea } from '@/lib/specialStage'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'
import { GameIcon } from '../infinity-tower/atlas'

/** pt ต่อพิกเซลของไฟล์ภาพ (วัดจากภาพหน้าจอเกม) */
const PX = 0.36
/** ดาว: pt ต่อพิกเซลของไฟล์ .sam (ในภาพเกม ดาวกว้าง ~0.78 เท่าของระยะปุ่ม 1→5) · อยู่สูงกว่าจุดกลางปุ่ม (pt) */
const PLANET_PX = 0.45
const PLANET_Y = 14
/** กรอบของหน้าต่างดาว (pt) — ครอบปุ่ม (±88 + ครึ่งปุ่ม), ดาว, ป้ายชื่อ และธง */
const BOX = { left: 110, right: 110, top: 104, bottom: 84 }
export const PLANET_W = BOX.left + BOX.right
export const PLANET_H = BOX.top + BOX.bottom
/** ปุ่มของเกม 102×102 px · เลข 42×48 px · ธง 102×90 px */
const BTN = 102 * PX

const ui = (frame: string): TIcon => ({ atlas: 'specialui', frame })
const BTN_IMG = { normal: ui('specialstage_btn_normal.png'), final: ui('specialstage_btn_final.png') }
const num = (n: number): TIcon => ui(`specialstage_btn_press_num_0${Math.min(5, Math.max(1, n))}.png`)

/** pt ของเกม → px บนหน้า (y กลับด้าน) */
const at = (x: number, y: number, s: number) => ({ left: (BOX.left + x) * s, top: (BOX.top - y) * s })

export default function PlanetLayer({ a, lang, open, onToggle, scale = 1 }: {
  a: SpArea; lang: 'th' | 'en'; open: string | null; onToggle: (code: string) => void; scale?: number
}) {
  const s = scale
  const [nameOk, setNameOk] = useState(true)
  const nameImg = `${LERICO_ORIGIN}/res/${a.code}/ml_specialstage_star_${a.code}_txt_${lang === 'th' ? 'th' : 'en'}.png`
  const showFlag = a.eventBadge && a.open === 'PERIOD'

  return (
    <div className="relative shrink-0 mx-auto select-none" style={{ width: PLANET_W * s, height: PLANET_H * s }}>
      <PlanetSam code={a.code} s={s} />

      {/* ป้ายชื่อดาว (ภาพของเกม · โหลดไม่ได้ = ข้อความ) — ภาพ 2x → ครึ่งขนาดไฟล์ */}
      <span className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={at(a.namePt[0], a.namePt[1], s)}>
        {nameOk ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={nameImg} alt="" draggable={false} onError={() => setNameOk(false)}
            onLoad={e => { const im = e.currentTarget; im.style.width = `${im.naturalWidth * PX * s}px` }}
            className="max-w-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]" />
        ) : null}
      </span>

      {/* ธงอีเวนต์ */}
      {showFlag && (
        <span className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ ...at(a.flagPt[0], a.flagPt[1], s), width: 102 * PX * s, height: 90 * PX * s }}>
          <GameIcon icon={ui('specialstage_icon_event.png')} className="absolute inset-0 w-full h-full" />
          <GameIcon icon={ui(`ml_specialstage_icon_event_txt_${lang === 'th' ? 'th' : 'en'}.png`)}
            className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2" size={56 * PX * s} />
        </span>
      )}

      {/* ปุ่มด่าน */}
      {a.stages.map((st, i) => {
        // ปุ่มหัวกะโหลก = ด่านสุดท้ายของดาว (ภาพเกม: เหมืองแร่ลึกลับ bossType ด่าน 5 = 1 แต่ปุ่ม 5 ยังเป็นปุ่มปกติ)
        const final = i === a.stages.length - 1
        const on = open === st.code
        const dim = open != null && !on
        return (
          <button key={st.code} id={`st-${st.code}`} onClick={() => onToggle(st.code)}
            aria-label={`${final ? 'BOSS' : st.idx}`} aria-pressed={on}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-[transform,filter] duration-200
              ${on ? 'z-10 scale-[1.18] brightness-125 drop-shadow-[0_0_10px_rgba(232,121,249,0.9)]' : dim ? 'brightness-[.55] hover:brightness-90' : 'hover:scale-110'}`}
            style={{ ...at(st.pt[0], st.pt[1], s), width: BTN * s, height: BTN * s }}>
            <GameIcon icon={final ? BTN_IMG.final : BTN_IMG.normal} className="absolute inset-0 w-full h-full" />
            {!final && (
              <GameIcon icon={num(Number(st.code.slice(4, 6)) || st.idx)}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" size={48 * PX * s} />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** อนิเมชันดาว — วางกลางกรอบ .sam ที่ (0,0) ขนาดตามเกม (ไม่ย่อให้พอดีกรอบ) · เล่นเฉพาะตอนอยู่บนจอ */
function PlanetSam({ code, s }: { code: string; s: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '200px 0px' })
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
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      let shown = false
      const draw = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = Math.round(PLANET_W * s * dpr), H = Math.round(PLANET_H * s * dpr)
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
        const k = s * dpr                     // pt → px ของ canvas
        const zoom = PLANET_PX * k            // 1 px ของไฟล์ = PLANET_PX pt
        const { w, h, x, y } = sam.canvas
        const ox = (BOX.left - (w * PLANET_PX) / 2) * k - x * zoom
        const oy = (BOX.top - PLANET_Y - (h * PLANET_PX) / 2) * k - y * zoom
        const i = still ? 0 : Math.floor(((performance.now() - t0) / 1000) * 30) % frames.length
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, W, H)
        renderSAMFrame(ctx, frames[i], sam.images, sprites, ox, oy, zoom)
        if (!shown) { shown = true; setReady(true) }
        if (live && !still) raf = requestAnimationFrame(draw)
      }
      draw()
    }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [code, s, visible])
  return (
    <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block w-full h-full pointer-events-none"
      style={{ opacity: ready ? 1 : 0, transition: 'opacity .3s' }} />
  )
}
