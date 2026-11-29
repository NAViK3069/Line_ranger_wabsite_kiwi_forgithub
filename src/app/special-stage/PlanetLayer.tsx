'use client'

// ====================================================
// PlanetLayer — หน้าของดาวหนึ่งดวงในหน้าสเตจพิเศษของเกม (SpecialStagePlanetLayer · libgame 0x1770f00 / 0x177184c)
//
// ดาวในเกมเรียงเป็นหน้าๆ ต่อกันในแนวนอน — หน้าละ 224 pt กว้าง × 320 pt สูง (สูงเต็มจอ)
// พิกัด = pt จากมุมซ้ายล่างของหน้า (y ขึ้นบน) · ภาพทุกชิ้น 1 พิกเซลของไฟล์ = 0.5 pt (ภาพ HD)
//   ดาว        res/<sa>/sp_planet_<sa>.sam ท่า idle — กลางกรอบ .sam ที่ special_area.point_x / point_y (= P)
//   ปุ่มด่าน   P + special_stage.buttonPointX/Y — anchor กลางปุ่ม (SpecialStageButton 0x1767080)
//              ปุ่มปกติ specialstage_btn_normal + เลขม่วง specialstage_btn_normal_num_0N (หลักที่ 5–6 ของรหัส sp16|01)
//              ด่านสุดท้าย specialstage_btn_final (ไม่มีเลข) · ดาวที่ยังไม่เปิด = ชุดสีเทา *_01
//   ป้ายชื่อ   ml_specialstage_star_<sa>_txt_<ภาษา>.png กลางภาพที่ (115, 92) ของหน้า (ไม่ใช้ name_point)
//   ระดับดาว   specialstage_difficulty_icon_<สี> + ข้อความ ง่าย/ปกติ/ยาก ใต้ชื่อ (special_area.difficulty)
//   ป้ายพิเศษ  res/<sa>/specialstage_badge_<sa>.png ที่ P + (30, −52) anchor กลางล่าง (มีบางดาว เช่น 100M)
//   ธงอีเวนต์  specialstage_icon_event + ml_specialstage_icon_event_txt มุมซ้ายล่างที่ P + evt_flag_point (exps_evt_badge = 1)
// ตรวจกับภาพหน้าจอเกมจริง (เหรียญทองยักษ์ / หอสมุดลึกลับ / ลูกบาศก์เวทมนตร์ / กะโหลกหินอมตะ):
//   ปุ่ม ดาว ชื่อ และป้ายระดับ ตรงตำแหน่งข้างบนทุกจุด (คลาดไม่เกิน ~2 pt)
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { TIcon, TText } from '@/lib/infinityTower'
import type { SpArea } from '@/lib/specialStage'
import { renderSAMFrame } from '@/lib/animation/samRenderer'
import { loadSam } from '../gear-options/tutorials/sam'
import { GameIcon } from '../infinity-tower/atlas'
import { LEVEL_COLOR } from './levels'

/** pt ต่อพิกเซลของไฟล์ภาพ */
const PX = 0.5
/** หน้าของดาว (pt) — ตัดขอบบน/ล่างที่ว่างออก: แสดง y ตั้งแต่ BOTTOM ถึง TOP */
export const PAGE_W = 224
const TOP = 292, BOTTOM = 36
export const PAGE_H = TOP - BOTTOM
/** ป้ายชื่อ / ป้ายระดับ (pt จากมุมซ้ายล่างของหน้า) */
const NAME_AT: [number, number] = [115, 92]
const LEVEL_AT: [number, number] = [115, 55]
const BTN = 102 * PX
/** ขนาดภาพข้อความบนธง (px ของไฟล์ — special_stage_area_ui.plist) */
const EVENT_TXT: Record<'th' | 'en', [number, number]> = { th: [58, 34], en: [54, 28] }

const ui = (frame: string): TIcon => ({ atlas: 'specialui', frame })
const ui16 = (frame: string): TIcon => ({ atlas: 'specialui16', frame })
const LEVEL_RING: Record<string, string> = { gr: 'ring-emerald-400/70', yl: 'ring-amber-300/70', or: 'ring-orange-400/70', red: 'ring-rose-500/70' }
const LEVEL_TEXT: Record<string, string> = { gr: 'text-emerald-300', yl: 'text-amber-200', or: 'text-orange-300', red: 'text-rose-300' }

/** pt ของหน้า → px บนเว็บ (y กลับด้าน) */
const at = (x: number, y: number, s: number) => ({ left: x * s, top: (TOP - y) * s })

export default function PlanetLayer({ a, lang, open, onToggle, scale = 1, lit, levelName }: {
  a: SpArea; lang: 'th' | 'en'; open: string | null; onToggle: (code: string) => void; scale?: number
  /** ดาวที่เปิดอยู่ตอนนี้ = ปุ่มม่วง · ไม่เปิด = ปุ่มเทา (แบบในเกม) */
  lit: boolean
  levelName: TText | null
}) {
  const s = scale
  const [px, py] = a.pagePt
  const [nameOk, setNameOk] = useState(true)
  const [badgeOk, setBadgeOk] = useState(true)
  const L = lang === 'th' ? 'th' : 'en'
  const color = LEVEL_COLOR[a.level]
  const showFlag = a.eventBadge && a.open === 'PERIOD'

  return (
    <div className="relative shrink-0 select-none" style={{ width: PAGE_W * s, height: PAGE_H * s }}>
      <PlanetSam code={a.code} s={s} cx={px} cy={py} dim={!lit} />

      {/* ป้ายชื่อดาว (ภาพของเกม) */}
      <span className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={at(NAME_AT[0], NAME_AT[1], s)}>
        {nameOk && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${LERICO_ORIGIN}/res/${a.code}/ml_specialstage_star_${a.code}_txt_${L}.png`} alt="" draggable={false}
            onError={() => setNameOk(false)}
            onLoad={e => { const im = e.currentTarget; im.style.width = `${im.naturalWidth * PX * s}px` }}
            className="max-w-none" />
        )}
      </span>

      {/* ระดับความยากของดาว */}
      {color && levelName && (
        <span className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-md bg-black/70 pr-2 ring-1 ${LEVEL_RING[color]}`}
          style={{ ...at(LEVEL_AT[0], LEVEL_AT[1], s), height: 18 * s }}>
          <GameIcon icon={ui(`specialstage_difficulty_icon_${color}.png`)} className="-ml-1.5 shrink-0" size={22 * s} />
          <span className={`font-[family-name:var(--font-line)] leading-none whitespace-nowrap ${LEVEL_TEXT[color]}`} style={{ fontSize: 10.5 * s }}>{levelName[lang] || levelName.en}</span>
        </span>
      )}

      {/* ป้ายพิเศษของดาว (บางดาว) */}
      {badgeOk && (
        <span className="absolute -translate-x-1/2 -translate-y-full pointer-events-none" style={at(px + 30, py - 52, s)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${LERICO_ORIGIN}/res/${a.code}/specialstage_badge_${a.code}.png`} alt="" draggable={false}
            onError={() => setBadgeOk(false)}
            onLoad={e => { const im = e.currentTarget; im.style.width = `${im.naturalWidth * PX * s}px` }}
            className="max-w-none" />
        </span>
      )}

      {/* ธงอีเวนต์ */}
      {showFlag && (
        // anchor มุมซ้ายล่างของธง (ภาพเกม เหรียญทองยักษ์: จุด (−54, −67) → กลางธงอยู่ (−29, −37))
        <span className="absolute -translate-y-full pointer-events-none" style={{ ...at(px + a.flagPt[0], py + a.flagPt[1], s), width: 102 * PX * s, height: 90 * PX * s }}>
          <GameIcon icon={ui('specialstage_icon_event.png')} className="absolute inset-0 w-full h-full" />
          {/* ข้อความ = ลูกของธง กลางภาพที่ (25, 30) pt จากมุมซ้ายล่างของธง ไม่หมุน (ภาพเอียงมาเอง) — libgame 0x1767a58 */}
          <span className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: 25 * s, top: (45 - 30) * s, width: EVENT_TXT[L][0] * PX * s, height: EVENT_TXT[L][1] * PX * s }}>
            <GameIcon icon={ui(`ml_specialstage_icon_event_txt_${L}.png`)} className="absolute inset-0 w-full h-full" />
          </span>
        </span>
      )}

      {/* ปุ่มด่าน */}
      {a.stages.map((st, i) => {
        // ปุ่มหัวกะโหลก = ด่านสุดท้ายของดาว (ข้อมูลบางดาวตั้ง bossType ด่าน 5 ด้วย แต่ในเกมปุ่ม 5 ยังเป็นเลข)
        const final = i === a.stages.length - 1
        const on = open === st.code
        const n = Math.min(5, Math.max(1, Number(st.code.slice(4, 6)) || st.idx))
        return (
          <button key={st.code} id={`st-${st.code}`} onClick={() => onToggle(st.code)}
            aria-label={`${final ? 'BOSS' : n}`} aria-pressed={on}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-[transform,filter] duration-200
              ${on ? 'z-10 scale-[1.15] brightness-125 drop-shadow-[0_0_10px_rgba(232,121,249,0.95)]' : 'hover:scale-110 hover:brightness-110'}`}
            style={{ ...at(px + st.pt[0], py + st.pt[1], s), width: BTN * s, height: BTN * s }}>
            <GameIcon icon={ui(`specialstage_btn_${final ? 'final' : 'normal'}${lit ? '' : '01'}.png`)} className="absolute inset-0 w-full h-full" />
            {!final && (
              <GameIcon icon={ui16(`specialstage_btn_normal${lit ? '' : '01'}_num_0${n}.png`)}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" size={48 * PX * s} />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** อนิเมชันดาว — กลางกรอบ .sam ที่ (cx, cy) ของหน้า ขนาดตามเกม · เล่นเฉพาะตอนอยู่บนจอ */
function PlanetSam({ code, s, cx, cy, dim }: { code: string; s: number; cx: number; cy: number; dim: boolean }) {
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
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const t0 = performance.now()
      let shown = false
      const draw = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const W = Math.round(PAGE_W * s * dpr), H = Math.round(PAGE_H * s * dpr)
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
        const k = s * dpr                     // pt → px ของ canvas
        const zoom = PX * k                   // 1 px ของไฟล์ = PX pt
        const { w, h, x, y } = sam.canvas
        const ox = (cx - (w * PX) / 2) * k - x * zoom
        const oy = (TOP - cy - (h * PX) / 2) * k - y * zoom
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
  }, [code, s, cx, cy, visible])
  return (
    <canvas ref={ref} aria-hidden="true" className={`absolute inset-0 block w-full h-full pointer-events-none ${dim ? 'brightness-75 saturate-50' : ''}`}
      style={{ opacity: ready ? 1 : 0, transition: 'opacity .3s' }} />
  )
}
