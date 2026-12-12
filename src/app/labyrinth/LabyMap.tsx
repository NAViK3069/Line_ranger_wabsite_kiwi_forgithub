'use client'

// ====================================================
// แผนที่เขาวงกต — ตาราง 6×6 แบบเพชร วาดด้วยชิ้นจาก atlas ของเกม (res/labyrinth)
//   ช่อง = ลูกบาศก์ labyrinth_area_block (248×312 · หน้าบน 248×122) · ทางเชื่อม labyrinth_area_bridge1/2
//   ของบนช่อง = labyrinth_landmark_* (188×160) · START = labyrinth_area_start · เขตปลอดภัย = labyrinth_area_freepass1
//   ช่องที่เลือก = labyrinth_area_block_select
// แนวนอน: START ซ้ายสุด → บอสขวาสุด · u (posX) ไปทางขวาล่าง · v (10 − posY) ไปทางขวาบน
//   วาดจากบนลงล่าง (แถวบน = อยู่หลัง) · ทางเชื่อมวาดก่อนลูกบาศก์ของช่องตัวเอง (ไม่งั้นด้านข้างลูกบาศก์บัง)
// ทุกอย่างวางเป็น % ของกรอบ → ย่อ/ขยายตามความกว้างจอเอง
// ====================================================

import { useMemo, useState } from 'react'
import type { TIcon } from '@/lib/infinityTower'
import type { LabyrinthIndex, LbMap, LbTile } from '@/lib/labyrinth'
import { useIconUrl } from '../infinity-tower/atlas'
import { tx, type L } from '../main-stage/StageParts'
import FxLayer, { landmarkFx, type FxItem } from './LabyFx'
import { SFX } from '@/contexts/SoundContext'
import { IMG_LANG } from '@/i18n/langs'

/** ระยะห่างระหว่างช่อง (พิกเซลของไฟล์) — กว้างกว่าหน้าบน 248 นิดหน่อย ให้เห็นช่องว่าง + ทางเชื่อม */
const SX = 172, SY = 80
const FACE_W = 248, FACE_H = 122, CUBE_H = 312
const MARK_W = 188, MARK_H = 160
/** ชั้นการวาด: ลูกบาศก์ + ทางเชื่อม (i × 4 + 1…3) < กรอบช่องที่เลือก (400) < START / คริสตัลเขตปลอดภัย (401–402) < ของบนช่อง < ปุ่มกด (999) */
const Z_SELECT = 400, Z_MARK = 500, Z_FRONT = 900
/** กรอบช่องที่เลือกต้องยกขึ้น 3px ให้ขอบตรงหน้าบนลูกบาศก์ (ภาพของเกมเลื่อนลงมานิดหนึ่ง) */
const SEL_DY = 3
/** เลขระดับบนดาวของแท่นคืนสภาพ (labyrinth_map_num_0N) — กึ่งกลางดาวในภาพ 188×160 */
const REV_STAR = { x: 94, y: 90 }, NUM_H = 22, NUM_W: Record<string, number> = { 0: 20, 1: 16, 4: 20, 8: 20 }, NUM_S = 1, NUM_KERN = 3
/** ฉากหลังแผนที่ของเกม: 10th_area_bg (เนบิวลา/ดาวตก — จอ 1386×640) + 10th_area_object (บันไดลอย/อุกกาบาต) ท่า idle */
const BG: FxItem[] = [{ base: '10th_area_bg', clip: 'idle', x: 0, y: 0 }]
const BG_VIEW = { x0: 0, y0: -120, w: 1386, h: 760 }
/**
 * บันไดลอยหน้าสุด (10th_area_object) — อยู่ชั้นบนสุดเหนือช่องทั้งหมด ตามภาพในเกม:
 *   หอบันไดซ้ายอยู่ใต้ START · โค้งบันไดโผล่ใต้ช่องล่างสุด (ส่วนล่างเลยขอบแผนที่ไป)
 *   เทียบกับภาพเกม: ลูกบาศก์ลอย (ชิ้น 20 กึ่งกลาง 310,239 ในไฟล์) อยู่ซ้ายบนของช่อง (0,1) = START + (30, −233)
 *   + เสาเอียงข้างโค้งบันได (ไฟล์ 1067,940) ซ้ายล่างของช่อง (6,4) ในแผนที่ 3-2 = START + (850, 539)
 *   วาดทั้งไฟล์เป็นชิ้นเดียว ขนาด 1.09 → จุด 0,0 ของไฟล์ = START + (−308, −524)
 */
const OBJ = (x: number, y: number): FxItem[] => [{ base: '10th_area_object', clip: 'idle', x: x - 308, y: y - 524, s: 1.09 }]

const L = (frame: string): TIcon => ({ atlas: 'laby', frame })
/** ภาพบนช่องตามชนิด */
export function landmarkOf(type: string): TIcon | null {
  if (/^B_(NORMAL|HALF|DUAL)$/.test(type)) return L('labyrinth_landmark_stage.png')
  if (type === 'B_BOSS') return L('labyrinth_landmark_boss.png')
  if (/^BOX(_BF|_DF)?_A$/.test(type)) return L('labyrinth_landmark_artifactbox1.png')
  if (/^BOX(_BF|_DF)?_B$/.test(type)) return L('labyrinth_landmark_artifactbox2.png')
  if (/^BOX(_BF|_DF)?_C$/.test(type)) return L('labyrinth_landmark_artifactbox3.png')
  if (type === 'EXCHANGE') return L('labyrinth_landmark_exchange.png')
  if (/^REVIVAL/.test(type)) return L('labyrinth_landmark_revivalstage.png')
  return null
}
/** ภาพหัวหน้าต่างเข้าช่อง (470×150) */
export function entryImgOf(type: string): TIcon {
  if (type === 'B_NORMAL') return L('labyrinth_landmark_stage_img1.png')
  if (type === 'B_HALF') return L('labyrinth_landmark_stage_img2.png')
  if (type === 'B_DUAL') return L('labyrinth_landmark_stage_img3.png')
  if (type === 'B_BOSS') return L('labyrinth_landmark_boss_img.png')
  if (/^BOX(_BF|_DF)?_A$/.test(type)) return L('labyrinth_landmark_artifactbox_img1.png')
  if (/^BOX(_BF|_DF)?_B$/.test(type)) return L('labyrinth_landmark_artifactbox_img2.png')
  if (/^BOX(_BF|_DF)?_C$/.test(type)) return L('labyrinth_landmark_artifactbox_img3.png')
  if (type === 'EXCHANGE') return L('labyrinth_landmark_exchange_img.png')
  if (/^REVIVAL/.test(type)) return L('labyrinth_landmark_revival_img.png')
  return L('labyrinth_landmark_freepass_img.png')
}
/** ไอคอนห้ามออกรบ (atlas ใช้ power = STR) */
export const restrictIcon = (r: string): TIcon => ({ atlas: 'laby', frame: `labyrinth_icon_no_${r === 'STR' ? 'power' : r.toLowerCase()}.png` })

function Sprite({ icon, x, y, w, h, box, z, className = '' }: { icon: TIcon | null; x: number; y: number; w: number; h: number; box: Box; z: number; className?: string }) {
  const url = useIconUrl(icon)
  if (!url) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" draggable={false} className={`pointer-events-none absolute max-w-none select-none ${className}`}
      style={{ left: `${((x - box.x0) / box.w) * 100}%`, top: `${((y - box.y0) / box.h) * 100}%`, width: `${(w / box.w) * 100}%`, height: `${(h / box.h) * 100}%`, zIndex: z }} />
  )
}

interface Box { x0: number; y0: number; w: number; h: number }
const pos = (t: LbTile) => ({ X: (t.u + t.v) * SX, Y: (t.u - t.v) * SY })

export default function LabyMap({ map, level, data, sel, onSelect, label, info = false, lang = 'en' }: {
  map: LbMap; level: number; data: LabyrinthIndex; sel: string | null; onSelect: (c: string) => void
  label: (t: LbTile) => string
  /** ปุ่ม "ข้อมูล" เปิดอยู่ → ป้ายชื่อเหนือทุกช่อง (+ ข้อห้ามธาตุ/ชนิด) แบบในเกม */
  info?: boolean; lang?: L
}) {
  const li = level - 1
  const { box, order, bridges, byCode } = useMemo(() => {
    const byCode = new Map(map.tiles.map(t => [t.c, t]))
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const t of map.tiles) {
      const { X, Y } = pos(t)
      x0 = Math.min(x0, X - FACE_W / 2); x1 = Math.max(x1, X + FACE_W / 2)
      y0 = Math.min(y0, Y - MARK_H + 10); y1 = Math.max(y1, Y - FACE_H / 2 + CUBE_H)
    }
    const pad = 20
    // ด้านบนเผื่อที่ให้ป้ายชื่อ 2 บรรทัด (ปุ่ม "ข้อมูล") ของช่องแถวบนสุด
    const top = 50
    const box: Box = { x0: x0 - pad, y0: y0 - top, w: x1 - x0 + pad * 2, h: y1 - y0 + pad + top }
    // หลัง → หน้า
    const order = map.tiles.slice().sort((a, b) => a.u - a.v - (b.u - b.v) || a.u + a.v - (b.u + b.v))
    // ทางเชื่อมต้องทับลูกบาศก์ช่องหลัง (แถวบน) แต่อยู่ใต้ลูกบาศก์ช่องหน้า (แถวล่าง) → ผูกกับช่องหน้า แล้ววาดก่อนลูกบาศก์ของช่องนั้น
    const bridges = new Map<string, { x: number; y: number; frame: string }[]>(map.tiles.map(t => [t.c, []]))
    for (const t of map.tiles) {
      const a = pos(t)
      for (const n of t.next) {
        const b = byCode.get(n)
        if (!b) continue
        const p = pos(b)
        // ไปขวาบน (v + 1) = แนว / = bridge2 · ขวาล่าง (u + 1) = แนว \ = bridge1
        const front = p.Y > a.Y ? b : t
        bridges.get(front.c)!.push({ x: (a.X + p.X) / 2, y: (a.Y + p.Y) / 2, frame: b.v > t.v ? 'labyrinth_area_bridge2.png' : 'labyrinth_area_bridge1.png' })
      }
    }
    return { box, order, bridges, byCode }
  }, [map])

  const selTile = sel ? byCode.get(sel) : null
  // ภาพนิ่งแสดงระหว่างโหลดอนิเมชัน แล้วซ่อนเมื่อแคนวาสพร้อม
  const [fxReady, setFxReady] = useState(false)
  const obj = useMemo(() => {
    const st = map.tiles.find(t => t.t[li] === 'START') ?? map.tiles[0]
    const { X, Y } = pos(st)
    return OBJ(X, Y)
  }, [map, li])
  const marks = useMemo<FxItem[]>(() => order.flatMap(t => {
    const base = landmarkFx(t.t[li])
    if (!base) return []
    const { X, Y } = pos(t)
    return [{ base, clip: 'start', x: X - MARK_W / 2, y: Y - MARK_H + 34 }]
  }), [order, li])

  return (
    <div className="relative isolate overflow-hidden rounded-xl bg-[#0b0820] ring-1 ring-white/10">
      <Sprite icon={L('labyrinth_map_space_bg.png')} x={box.x0} y={box.y0} w={box.w} h={box.h} box={box} z={0} className="object-cover opacity-90" />
      {/* ฉากหลังอนิเมชัน: เนบิวลา + บันไดลอย (ขยายเต็มกรอบ) */}
      <FxLayer items={BG} view={BG_VIEW} fit="cover" z={0} />
      <div className="relative w-full" style={{ aspectRatio: `${box.w} / ${box.h}`, containerType: 'inline-size' }}>
        {order.map((t, i) => {
          const { X, Y } = pos(t)
          const type = t.t[li]
          const z = i * 4 + 1
          const mark = landmarkOf(type)
          return (
            <div key={t.c} className="contents">
              {bridges.get(t.c)!.map((b, k) => (
                <Sprite key={k} icon={L(b.frame)} x={b.x - 46} y={b.y - 29 + 6} w={92} h={58} box={box} z={z} />
              ))}
              <Sprite icon={L('labyrinth_area_block.png')} x={X - FACE_W / 2} y={Y - FACE_H / 2} w={FACE_W} h={CUBE_H} box={box} z={z + 1} />
              {type === 'START' && <Sprite icon={L('labyrinth_area_start.png')} x={X - FACE_W / 2} y={Y - FACE_H / 2} w={FACE_W} h={FACE_H} box={box} z={Z_SELECT + 1} />}
              {/* เขตปลอดภัย: เกล็ดคริสตัลบนหน้าบน labyrinth_area_freepass%d (248×122 เท่าหน้าบน · วางทับพอดีแบบ START) — เกมเลือก 1 ใน 3 */}
              {type === 'PASS' && <Sprite icon={L(`labyrinth_area_freepass${((t.u * 7 + t.v * 3) % 3) + 1}.png`)} x={X - FACE_W / 2} y={Y - FACE_H / 2} w={FACE_W} h={FACE_H} box={box} z={Z_SELECT + 2} />}
              {mark && <Sprite icon={mark} x={X - MARK_W / 2} y={Y - MARK_H + 34} w={MARK_W} h={MARK_H} box={box} z={Z_MARK + i}
                className={`transition-opacity duration-300 ${fxReady && landmarkFx(type) ? 'opacity-0' : ''}`} />}
              {/^REVIVAL_\d+$/.test(type) && <RevivalNum n={type.slice(8)} x={X - MARK_W / 2 + REV_STAR.x} y={Y - MARK_H + 34 + REV_STAR.y} box={box} z={Z_MARK + 100 + i} />}
            </div>
          )
        })}
        {selTile && (() => {
          const { X, Y } = pos(selTile)
          return <Sprite icon={L('labyrinth_area_block_select.png')} x={X - FACE_W / 2} y={Y - FACE_H / 2 - SEL_DY} w={FACE_W} h={FACE_H} box={box} z={Z_SELECT} className="animate-pulse" />
        })()}
        <FxLayer items={marks} view={box} z={Z_MARK} onReady={() => setFxReady(true)} />
        <FxLayer items={obj} view={box} z={Z_FRONT} />
        {info && <TileLabels tiles={map.tiles} li={li} data={data} lang={lang} box={box} />}
        {/* ปุ่มกด + ป้าย (ชั้นบนสุด) */}
        {map.tiles.map(t => {
          const { X, Y } = pos(t)
          const type = t.t[li]
          const st = data.stages[t.s[li]]
          const hitW = 190, hitH = 170
          return (
            <button key={t.c} type="button" data-sound={SFX.select} onClick={() => onSelect(t.c)} aria-label={label(t)} aria-pressed={sel === t.c}
              className="group absolute z-[999] rounded-full outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              style={{ left: `${((X - hitW / 2 - box.x0) / box.w) * 100}%`, top: `${((Y - hitH + FACE_H / 2 - box.y0) / box.h) * 100}%`, width: `${(hitW / box.w) * 100}%`, height: `${(hitH / box.h) * 100}%` }}>
              {st?.restrict && !info && <RestrictDot r={st.restrict} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** เลขระดับมินิเกมคืนสภาพบนดาว (เหมือนในเกม) — ตัวเลขขาวขอบเข้มจาก atlas labyrinth.16 */
function RevivalNum({ n, x, y, box, z }: { n: string; x: number; y: number; box: Box; z: number }) {
  const ws = [...n].map(d => (NUM_W[d] ?? 18) * NUM_S)
  const h = NUM_H * NUM_S
  // ภาพตัวเลขมีขอบใสข้างละ 1–2px + ขอบดำหนา → วางชิดกันตรงๆ แล้วดูห่าง · เกมเรียงซ้อนกันเข้าไป (เหมือนรูปในเกม "10")
  const step = ws.map((w, k) => (k < ws.length - 1 ? w - NUM_KERN * NUM_S : w))
  let cx = x - step.reduce((a, b) => a + b, 0) / 2
  return (
    <>
      {[...n].map((d, k) => {
        const left = cx
        cx += step[k]
        return <Sprite key={k} icon={{ atlas: 'laby16', frame: `labyrinth_map_num_0${d}.png` }} x={left} y={y - h / 2} w={ws[k]} h={h} box={box} z={z}
          className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
      })}
    </>
  )
}

function RestrictDot({ r }: { r: string }) {
  const url = useIconUrl(restrictIcon(r))
  if (!url) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="absolute left-[14%] top-[20%] h-[26%] w-auto drop-shadow" />
}

// ── ป้ายชื่อช่อง (ปุ่ม "ข้อมูล") ──
//   กล่องขาวขอบเทาเข้ม (วาดด้วย CSS — ยืดภาพ com_balloon01_bg แบบ 9 ส่วนแล้วเห็นรอยต่อ) + หางชี้ลง com_balloon01_arrow (12×14) จาก atlas labyrinth
//   ขนาดตัวอักษรเป็นพิกเซลของแผนที่ (cqw) → ย่อ/ขยายไปพร้อมแผนที่
const LABEL_FS = 19
/** ปลายหางป้ายอยู่เหนือจุดกึ่งกลางหน้าบนของช่องกี่พิกเซล (ของบนช่องสูง ~126 เหนือจุดนี้) */
const labelLift = (type: string) => (type === 'START' ? 64 : type === 'PASS' ? 70 : /^REVIVAL/.test(type) ? 104 : 118)
/** ข้อห้ามแบบสั้น (ในเกมเขียน "ห้ามธาตุไฟ") */
const shortRestrict = (s: string, lang: L) => (lang === 'th' ? s.replace(/ออกปฏิบัติการ$/, '') : s.replace(/ Rangers?$/, ''))

function TileLabels({ tiles, li, data, lang, box }: { tiles: LbTile[]; li: number; data: LabyrinthIndex; lang: L; box: Box }) {
  const arrow = useIconUrl({ atlas: 'laby', frame: 'com_balloon01_arrow.png' })
  const u = (px: number) => `${(px / box.w) * 100}cqw`
  if (!arrow) return null
  return (
    <>
      {tiles.map(t => {
        const type = t.t[li]
        const name = tx(data.ui[`TILE_${type}`], lang) || type
        const r = data.stages[t.s[li]]?.restrict
        const { X, Y } = pos(t)
        const tip = Y - FACE_H / 2 + FACE_H / 2 - labelLift(type)
        return (
          <span key={t.c} aria-hidden className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
            style={{ left: `${((X - box.x0) / box.w) * 100}%`, top: `${((tip - box.y0) / box.h) * 100}%`, zIndex: Z_FRONT + 10 }}>
            <span className="flex flex-col items-center whitespace-nowrap bg-[#f4f4f6] font-bold leading-[1.25] text-[#2a2a3a]"
              style={{ fontSize: u(LABEL_FS), padding: `${u(5)} ${u(12)} ${u(6)}`, borderRadius: u(12), boxShadow: `0 0 0 ${u(2.5)} #3d4450, inset 0 ${u(-3)} 0 #d6d8de` }}>
              <span className="block">{name}</span>
              {r && (
                <span className="flex items-center" style={{ gap: u(4), marginTop: u(2) }}>
                  <RestrictImg r={r} size={u(22)} />{shortRestrict(tx(data.ui[`RESTRICT_${r}`], lang), lang)}
                </span>
              )}
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={arrow} alt="" className="block" style={{ width: u(14), height: u(16), marginTop: u(-1) }} />
          </span>
        )
      })}
    </>
  )
}

function RestrictImg({ r, size }: { r: string; size: string }) {
  const url = useIconUrl(restrictIcon(r))
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" style={{ width: size, height: size }} /> : <span style={{ width: size, height: size }} />
}

// ── ปุ่ม "ข้อมูล" มุมขวาล่างของแผนที่ (เหมือนในเกม) ──
//   ปิด: labyrinth_map_resert_btn_bg01 (40×58) + ml_labyrinth_map_info01_btn_<ภาษา> (106×38)
//   เปิด: labyrinth_map_resert_btn_bg02 (58×76 = กรอบเดิม + แสงรอบ 9px) + ml_labyrinth_map_info02_btn_<ภาษา> (112×42)
const BTN_K = 0.66
export function MapInfoButton({ on, onToggle, lang, label }: { on: boolean; onToggle: () => void; lang: L; label: string }) {
  const lg = IMG_LANG[lang]
  const bg = useIconUrl({ atlas: 'laby16', frame: `labyrinth_map_resert_btn_bg0${on ? 2 : 1}.png` })
  const txt = useIconUrl({ atlas: 'laby16', frame: `ml_labyrinth_map_info0${on ? 2 : 1}_btn_${lg}.png` })
  const k = BTN_K, edge = 18 * k
  return (
    <button type="button" onClick={onToggle} aria-pressed={on} aria-label={label} title={label}
      className="relative flex items-center justify-center outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 rounded-xl"
      style={{ height: 58 * k, minWidth: 106 * k + edge * 2 + 4, padding: `0 ${edge}px` }}>
      {bg && <span aria-hidden className="absolute inset-0" style={{
        borderStyle: 'solid', borderWidth: edge,
        borderImage: `url(${bg}) ${on ? 27 : 18} fill / ${on ? 27 * k : edge}px / ${on ? 9 * k : 0}px stretch`,
      }} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {txt && <img src={txt} alt="" draggable={false} className="relative" style={{ height: (on ? 42 : 38) * k, width: (on ? 112 : 106) * k }} />}
    </button>
  )
}
