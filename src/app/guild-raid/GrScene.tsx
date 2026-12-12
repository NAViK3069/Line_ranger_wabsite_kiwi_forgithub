'use client'

// ====================================================
// GrScene — หน้าหลักกิลด์เหรดแบบในเกม (GuildRaidMainLayer) วางทุกชิ้นตามพิกัดจริง ไม่ใช่ย่อ/ขยายให้พอดีกล่อง
//
// จาก libgame.so (ฉากหลัก 0x1221a00 · ประตู/ผู้พิทักษ์ 0x121ea80):
//   จอ = 568 × 320 pt (แกน y ขึ้นบน) · cx = กึ่งกลางจอ
//   guild_raid_main_bg.png                 กลางจอ · scale 4/3 (1040×480 px = 520×240 pt → 693×320)
//   guild_raid_gate/guildraid_main_tower   (cx − 244, 160 + 59) · ท่า "loop"
//   guild_raid_gate/guildraid_main_gate_b  (cx, 144) · ท่า "<ธาตุ>_loop" (fire / water / tree)
//   หน้าต่างผู้พิทักษ์                         clip 100×100 (gacha_main_frame_mask ขอบมน 14) กลางที่ (cx, 144)
//     ผู้พิทักษ์ (UnitNode)                   (cx, 103) · scale = min(88 / กว้าง, 82 / สูง) ของกรอบ .sam
//   guild_raid_main_portal.png (บันได)      (cx, 41) anchor กลาง
//   guild_raid_main_portal_normal / _event  (cx, 144) anchor กลาง
//   ml_guild_raid_main_event (อีเวนต์เท่านั้น) (cx, 183)
//   guild_raid_gate/guildraid_main_gate_f  (cx, 144) — ชั้นหน้าสุด
//   โหนด .sam ทุกตัว anchor (0.5, 0.5) = กึ่งกลางกรอบไฟล์ · ภาพไฟล์ 2 px ต่อ pt
// ====================================================

import { useEffect, useRef, useState } from 'react'
import type { SAMParser } from '@/lib/animation/samParser'
import { renderSAMFrame, type SpriteMap } from '@/lib/animation/samRenderer'
import type { TIcon } from '@/lib/infinityTower'
import { loadSam } from '../gear-options/tutorials/sam'
import { GameIcon } from '../infinity-tower/atlas'
import type { L } from '../main-stage/StageParts'
import { IC } from './GrParts'
import { SFX } from '@/contexts/SoundContext'
import { IMG_LANG } from '@/i18n/langs'

const SW = 568, SH = 320, CX = SW / 2
const BG_W = (1040 / 2) * (4 / 3)
const GATE_CLIP: Record<string, string> = { fire: 'fire_loop', water: 'water_loop', tree: 'tree_loop' }

interface Sam { sam: SAMParser; sprites: SpriteMap }
interface Layer { d: Sam; clip: string; x: number; y: number; k: number; mask?: boolean }

/** วาดโหนด .sam: จุด (x, y) pt แกนขึ้น = กึ่งกลางกรอบไฟล์ · k = scale ของโหนด */
function drawSam(ctx: CanvasRenderingContext2D, l: Layer, s: number, t: number) {
  const frames = l.d.sam.animations[l.clip]
  if (!frames?.length) return
  const fr = frames[Math.floor(t * 30) % frames.length]
  const c = l.d.sam.canvas
  const zoom = 0.5 * s * l.k
  renderSAMFrame(ctx, fr, l.d.sam.images, l.d.sprites, l.x * s - (c.x + c.w / 2) * zoom, (SH - l.y) * s - (c.y + c.h / 2) * zoom, zoom)
}

function useSam(base: string | null) {
  const [d, setD] = useState<Sam | null>(null)
  useEffect(() => {
    let live = true
    setD(null)
    if (base) loadSam(base).then(x => { if (live) setD(x) }).catch(() => {})
    return () => { live = false }
  }, [base])
  return d
}

/** ชิ้นภาพจาก atlas ที่จุด (x, y) pt anchor กลาง · w×h = ขนาดไฟล์ (px) */
function Piece({ icon, x, y, w, h, alt = '' }: { icon: TIcon; x: number; y: number; w: number; h: number; alt?: string }) {
  return (
    <span className="absolute" style={{ left: `${((x - w / 4) / SW) * 100}%`, top: `${((SH - y - h / 4) / SH) * 100}%`, width: `${(w / 2 / SW) * 100}%`, height: `${(h / 2 / SH) * 100}%` }}>
      <GameIcon icon={icon} alt={alt} className="h-full w-full" fit="cover" />
    </span>
  )
}

export interface GrSlot { guardian: string | null; element: string; label?: string }
/** ระยะห่างจากกลางจอเมื่อมี 2 ประตู (เว็บจัดเอง — ในเกมมีประตูเดียวแล้วสลับ A/B) */
const PAIR_DX = 136
/** ขยายแท่นทั้งชุด (ประตู · ผู้พิทักษ์ · บันได · ป้ายอีเวนต์) — ขยายจากพื้น (y = 0) */
const PAIR_K = 1.2
/**
 * ป้ายชื่อ = ส่วนล่างของภาพวงประตู guild_raid_main_portal_normal (298×328 px): แถบกว้าง 176 px ที่ y 272–312 px
 *   → กลางป้ายต่ำกว่ากลางประตู (164 px) 128 px = 64 pt → y = 144 − 64 = 80 pt · กว้าง 88 pt สูง 20 pt
 */
const NAME_Y = 80
/** ขนาดตัวอักษรชื่อ (pt) — ย่อเมื่อชื่อยาวให้อยู่ในป้าย 88 pt (สระ/วรรณยุกต์ไทยไม่นับความกว้าง) */
const nameSize = (label: string) => {
  const n = label.replace(/[ัิ-ฺ็-๎]/g, '').length
  return Math.min(13, 72 / Math.max(1, n * 0.6))
}

export default function GrScene({ slots, selected = 0, onSelect, event = false, lang, children, className = '' }: {
  slots: GrSlot[]; selected?: number; onSelect?: (i: number) => void; event?: boolean; lang: L; children?: React.ReactNode; className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  const tower = useSam(visible ? 'guild_raid_gate/guildraid_main_tower' : null)
  const gateB = useSam(visible ? 'guild_raid_gate/guildraid_main_gate_b' : null)
  const gateF = useSam(visible ? 'guild_raid_gate/guildraid_main_gate_f' : null)
  const g0 = slots[0]?.guardian ?? null, g1 = slots[1]?.guardian ?? null
  const unit0 = useSam(visible && g0 ? `${g0}/${g0}-body` : null)
  const unit1 = useSam(visible && g1 ? `${g1}/${g1}-body` : null)
  const xs = slots.length > 1 ? [CX - PAIR_DX, CX + PAIR_DX] : [CX]
  const K = PAIR_K
  const els = slots.map(s => s.element).join(',')

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '200px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const b = back.current, f = front.current
    if (!visible || !b || !f) return
    let raf = 0, live = true
    const backs: Layer[] = [], fronts: Layer[] = []
    if (tower) backs.push({ d: tower, clip: 'loop', x: CX - 244, y: SH / 2 + 59, k: 1 })
    const units = [unit0, unit1]
    els.split(',').forEach((el, i) => {
      const x = xs[i], gate = GATE_CLIP[el] ?? 'fire_loop', unit = units[i], uc = unit?.sam.canvas
      if (x == null) return
      if (gateB) backs.push({ d: gateB, clip: gate, x, y: 144 * K, k: K })
      if (unit && uc?.w && uc.h) {
        const clip = unit.sam.animations.idle?.length ? 'idle' : Object.keys(unit.sam.animations).find(k => !k.startsWith('_')) ?? 'idle'
        backs.push({ d: unit, clip, x, y: 103 * K, k: K * Math.min(88 / (uc.w / 2), 82 / (uc.h / 2)), mask: true })
      }
      if (gateF) fronts.push({ d: gateF, clip: gate, x, y: 144 * K, k: K })
    })
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now()
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const W = Math.round(b.clientWidth * dpr), H = Math.round(b.clientHeight * dpr)
      if (W && H) {
        const s = W / SW, t = still ? 0 : (performance.now() - t0) / 1000
        for (const [cv, layers] of [[b, backs], [f, fronts]] as const) {
          if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
          const ctx = cv.getContext('2d')!
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, W, H)
          for (const l of layers) {
            if (l.mask) {
              ctx.save()
              ctx.beginPath()
              ctx.roundRect((l.x - 50 * K) * s, (SH - (144 + 50) * K) * s, 100 * K * s, 100 * K * s, 14 * K * s)
              ctx.clip()
              // ผู้พิทักษ์หันซ้าย (ไฟล์ตัวละครหันขวา) — กลับด้านรอบกลางประตู
              ctx.translate(2 * l.x * s, 0)
              ctx.scale(-1, 1)
              drawSam(ctx, l, s, t)
              ctx.restore()
            } else drawSam(ctx, l, s, t)
          }
        }
      }
      if (live && !still) raf = requestAnimationFrame(draw)
    }
    draw()
    return () => { live = false; cancelAnimationFrame(raf) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, tower, gateB, gateF, unit0, unit1, els, xs.length, K])

  const pick = slots.length > 1 && onSelect
  return (
    <div className={className}>
      <div ref={box} className="relative overflow-hidden bg-[#3b2414]" style={{ aspectRatio: `${SW} / ${SH}`, containerType: 'inline-size' }}>
        {/* พื้นหลังของเกม — กลางจอ scale 4/3 (ล้นซ้ายขวาเท่ากัน) */}
        <span className="absolute top-0 h-full" style={{ left: `${((CX - BG_W / 2) / SW) * 100}%`, width: `${(BG_W / SW) * 100}%` }}>
          <GameIcon icon={{ atlas: 'grbg', frame: 'guild_raid_main_bg.png' }} className="h-full w-full" fit="cover" />
        </span>
        <canvas ref={back} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
        {xs.map(x => <Piece key={`s${x}`} icon={IC.stairs} x={x} y={41 * K} w={392 * K} h={160 * K} />)}
        {xs.map(x => <Piece key={`p${x}`} icon={event ? IC.portalEvent : IC.portalNormal} x={x} y={144 * K} w={298 * K} h={328 * K} />)}
        {event && <Piece icon={{ atlas: 'grmain', frame: `ml_guild_raid_main_event_${IMG_LANG[lang]}.png` }} x={CX} y={183 * K} w={240 * K} h={58 * K} />}
        <canvas ref={front} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
        {/* ชื่อบอสบนป้ายของแท่น (แบบในเกม — ตัวอักษรสีม่วงเข้มบนป้ายหิน ใต้ประตู) */}
        {xs.map((x, i) => slots[i]?.label && (
          <span key={`n${x}`} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-center font-[family-name:var(--font-line)] font-bold leading-[1.35] text-[#3d2c63]"
            style={{ left: `${(x / SW) * 100}%`, top: `${((SH - NAME_Y * K) / SH) * 100}%`, fontSize: `${(nameSize(slots[i].label!) * K / SW) * 100}cqw` }}>
            {slots[i].label}
          </span>
        ))}
        {/* แตะประตูเพื่อเลือก (ปุ่มโปร่งใส) */}
        {pick && xs.map((x, i) => (
          <button key={`b${x}`} type="button" data-sound={SFX.tab} onClick={() => onSelect(i)} aria-label={slots[i]?.label} aria-pressed={selected === i}
            className="absolute rounded-[28%]"
            style={{ left: `${((x - 74 * K) / SW) * 100}%`, top: `${((SH - 226 * K) / SH) * 100}%`, width: `${(148 * K / SW) * 100}%`, height: `${(185 * K / SH) * 100}%` }} />
        ))}
        {children}
      </div>
    </div>
  )
}
