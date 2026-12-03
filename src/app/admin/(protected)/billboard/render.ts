// ====================================================
// วาดป้ายราคาแพ็คลง canvas 1920×1080 (ตัวอย่างบนจอ = ไฟล์ที่เซฟ — วาดชุดเดียวกัน)
//   จัดเรียงอัตโนมัติ: การ์ดอีเวนต์สูง 2 แถวอยู่ซ้ายบน · แถว 1–2 วางสินค้าข้างการ์ดอีเวนต์ · แถวล่างเต็มความกว้าง
//   เลือกจำนวนแถว (2–4) และจำนวนการ์ดต่อแถวที่ทำให้การ์ดใหญ่ที่สุด (รองรับ 36 สินค้า)
//   แบบป้ายอ้างอิงจากป้ายแพ็คประจำเดือนของ Lungyut Channel
// ====================================================

import { formatPrice, rubyAmount, type Billboard, type CardTheme, type Product } from './types'

export const W = 1920
export const H = 1080
const FONT = "'Kanit', 'LineBold', sans-serif"

// ── รูป ──
const imgCache = new Map<string, HTMLImageElement>()
let onImgLoad: (() => void) | null = null
export function setImageLoadListener(fn: (() => void) | null) { onImgLoad = fn }
function img(src: string | null): HTMLImageElement | null {
  if (!src) return null
  let im = imgCache.get(src)
  if (!im) {
    im = new Image()
    im.onload = () => onImgLoad?.()
    im.src = src
    imgCache.set(src, im)
  }
  return im.complete && im.naturalWidth ? im : null
}
/** รอรูปทุกอันในป้ายโหลดเสร็จ (ก่อนเซฟไฟล์) */
export async function preloadImages(b: Billboard) {
  const srcs = [...STATIC_ASSETS, b.background, b.header.logo, b.header.streamer, b.event.image, b.mascot.image, ...b.products.map(p => p.image)]
    .filter((s): s is string => !!s)
  await Promise.all(srcs.map(s => new Promise<void>(res => {
    const im = imgCache.get(s) ?? (() => { const x = new Image(); x.src = s; imgCache.set(s, x); return x })()
    if (im.complete) return res()
    im.onload = () => res(); im.onerror = () => res()
  })))
}

// ── จัดวาง ──
export interface Rect { x: number; y: number; w: number; h: number }
export interface Layout {
  cards: Rect[]          // ตามลำดับสินค้า
  event: Rect | null
  mascot: Rect | null
  cardW: number
  /** ป้าย Ruby: กรอบรวมของการ์ดแต่ละกลุ่ม (ใช้วางแถบหัวกลุ่ม) · กรอบการ์ดคอลัมน์ซ้าย */
  sections?: (Rect | null)[]
  side?: Rect | null
}

const MARGIN_X = 44
const GRID_TOP_IOS = 116      // ป้าย iOS: หัวป้ายย่อเหลือ 78% → การ์ดเริ่มสูงขึ้น ใหญ่ขึ้น
const GRID_TOP_ANDROID = 152  // ป้าย Android: หัวป้ายใหญ่เกือบเต็ม (97%) แบบป้ายจริง
const gridTop = (b: Billboard) => (b.mode === 'android' ? GRID_TOP_ANDROID : GRID_TOP_IOS)
const GRID_BOTTOM = 1038
const GAP = 16
const CARD_RATIO = 1.53     // สูง ÷ กว้าง ของการ์ดสินค้า
const EVENT_RATIO_W = 1.7   // กว้างการ์ดอีเวนต์ ÷ กว้างการ์ดสินค้า (ผอมลงจาก 1.9)
const MAX_CARD_W = 210

const WIDE_RATIO = 0.5       // สูง ÷ กว้าง ของการ์ดแนวนอน (Ruby)
const WIDE_GAP = 0.125       // ระยะห่างระหว่างการ์ดแนวนอน (สัดส่วนความกว้าง) — กันที่ให้ปุ่มราคาที่ห้อยเลยขอบล่าง
const WIDE_PILL_H = 0.135    // ความสูงปุ่มราคาของการ์ดแนวนอน (สัดส่วนความกว้าง) · จุดกลางปุ่มอยู่ที่ขอบล่างการ์ด

export function computeLayout(b: Billboard): Layout {
  if (b.mode === 'ruby') return computeRubyLayout(b)
  // การ์ดแนวนอน (wide) ไปอยู่คอลัมน์ซ้าย · ที่เหลือจัดตารางตามเดิม แล้วคืนกรอบตามลำดับสินค้า
  const wideIdx: number[] = [], normIdx: number[] = []
  b.products.forEach((p, i) => (p.wide ? wideIdx : normIdx).push(i))
  const grid = computeGrid(b, normIdx.length, wideIdx.length > 0)
  const cards: Rect[] = new Array(b.products.length)
  normIdx.forEach((pi, j) => { cards[pi] = grid.cards[j] })
  let mascot = grid.mascot
  if (wideIdx.length) {
    const colL = 36, colR = grid.leftEdge
    const colW = Math.max(120, colR - colL)
    const nW = wideIdx.length
    const bottom = grid.bottom
    const w = Math.floor(Math.min(colW, 480, (bottom - gridTop(b) - 6) / (nW * WIDE_RATIO + (nW - 1) * WIDE_GAP + WIDE_PILL_H / 2)))
    const h = Math.round(w * WIDE_RATIO)
    const gap = Math.round(w * WIDE_GAP)
    const x = Math.round(colL + (colW - w) / 2)
    const lastBottom = bottom - Math.round(w * WIDE_PILL_H / 2)
    const top = lastBottom - nW * h - (nW - 1) * gap
    wideIdx.forEach((pi, j) => { cards[pi] = { x, y: top + j * (h + gap), w, h } })
    // มาสคอตอยู่เหนือกองการ์ดแนวนอน
    if (mascot) mascot = { ...mascot, h: Math.max(80, top + 10 - mascot.y) }
  }
  return { cards, event: grid.event, mascot, cardW: grid.cardW }
}

// ── ป้าย Ruby ── (สัดส่วนจากป้ายจริง 2000×1162 ย่อมาเป็น 1920×1080)
const RUBY_TOP = 212, RUBY_BOTTOM = 905
const RUBY_RATIO = 0.8        // สูง ÷ กว้าง ของการ์ดกลุ่มธรรมดา
const RUBY_X2_W = 1.6         // การ์ดกลุ่มคูณ x2 กว้างกว่ากลุ่มธรรมดา
const RUBY_SIDE_RATIO = 0.44  // การ์ดแพ็คแจ้งเกิด (คอลัมน์ซ้าย)
const RUBY_VGAP = 0.24        // ระยะห่างแถว (สัดส่วนความสูงการ์ด) — ปุ่มราคาห้อยลงมาอยู่ในช่องนี้

function computeRubyLayout(b: Billboard): Layout {
  const side: number[] = [], s0: number[] = [], s1: number[] = []
  b.products.forEach((p, i) => (p.wide ? side : p.section === 1 ? s1 : s0).push(i))
  const leftW = side.length || b.mascot.enabled ? Math.round(W * b.mascot.zone) : 0
  const x0 = 40 + leftW + (leftW ? 20 : 0), x1 = W - 40
  const g = 26, G = 54
  const defs = [{ ids: s0, m: 1, k: 0 }, { ids: s1, m: RUBY_X2_W, k: 1 }].filter(d => d.ids.length)
  const rows = Math.max(1, ...defs.map(d => Math.ceil(d.ids.length / 2)))
  const units = defs.reduce((a, d) => a + 2 * d.m, 0)
  const gapsW = defs.length * g + Math.max(0, defs.length - 1) * G
  const avail = RUBY_BOTTOM - RUBY_TOP
  const hMax = avail / (rows + (rows - 1) * RUBY_VGAP + WIDE_PILL_H)
  const w1 = Math.floor(Math.min(units ? (x1 - x0 - gapsW) / units : 300, hMax / RUBY_RATIO, 300))
  const h = Math.round(w1 * RUBY_RATIO)
  const vg = Math.round(h * RUBY_VGAP)
  const usedH = rows * h + (rows - 1) * vg
  const y0 = Math.round(RUBY_TOP + Math.max(0, (avail - usedH - h * WIDE_PILL_H) / 2))
  const cards: Rect[] = new Array(b.products.length)
  const sections: (Rect | null)[] = [null, null]
  let sx = x1 - (units * w1 + gapsW)
  for (const d of defs) {
    const cw = Math.round(w1 * d.m)
    d.ids.forEach((pi, j) => { cards[pi] = { x: sx + (j % 2) * (cw + g), y: y0 + Math.floor(j / 2) * (h + vg), w: cw, h } })
    sections[d.k] = { x: sx, y: y0, w: cw * 2 + g, h: usedH }
    sx += cw * 2 + g + G
  }
  // คอลัมน์ซ้าย: การ์ดแพ็คแจ้งเกิดชิดล่าง (ปุ่มราคาตรงกับแถวล่างสุด) · มาสคอตอยู่ด้านบน
  let sideRect: Rect | null = null
  let sideTop = y0 + usedH
  if (side.length) {
    const sw = Math.min(leftW, 440)
    const sh = Math.round(sw * RUBY_SIDE_RATIO)
    const sgap = Math.round(sh * 0.3)
    const lastBottom = y0 + usedH
    sideTop = lastBottom - side.length * sh - (side.length - 1) * sgap
    const sxL = 40 + Math.round((leftW - sw) / 2)
    side.forEach((pi, j) => { cards[pi] = { x: sxL, y: sideTop + j * (sh + sgap), w: sw, h: sh } })
    sideRect = { x: sxL, y: sideTop, w: sw, h: lastBottom - sideTop }
  }
  const labelGap = side.length && b.ruby?.sideLabel.trim() ? 56 : 10
  const mascot = b.mascot.enabled ? { x: 10, y: 150, w: Math.max(120, leftW + 30), h: Math.max(80, sideTop - labelGap - 150) } : null
  return { cards, event: null, mascot, cardW: w1, sections, side: sideRect }
}

function computeGrid(b: Billboard, n: number, hasWide: boolean): Layout & { leftEdge: number; bottom: number } {
  const hasEvent = b.event.enabled
  const mascotW = b.mascot.enabled || hasWide ? Math.round(W * b.mascot.zone) : 0
  const maxCardW = hasWide ? 250 : MAX_CARD_W
  const GRID_TOP = gridTop(b)
  const gridH = GRID_BOTTOM - GRID_TOP
  const fullW = W - MARGIN_X * 2
  let best: { score: number; w: number; R: number; k: number; m: number } | null = null

  for (let R = 2; R <= 5; R++) {
    for (let k = 0; k <= n; k++) {
      if (k === 0 && !hasEvent && !mascotW) continue
      const top = Math.min(n, 2 * k)
      const rest = n - top
      if (R === 2 && rest > 0) continue
      if (R > 2 && rest === 0) continue
      const m = R > 2 ? Math.ceil(rest / (R - 2)) : 0
      const topUnits = k + (hasEvent ? EVENT_RATIO_W : 0)
      const topGaps = Math.max(0, k - 1) + (hasEvent && k > 0 ? 1 : 0)
      let w = topUnits > 0 ? (fullW - mascotW - topGaps * GAP) / topUnits : Infinity
      if (m > 0) w = Math.min(w, (fullW - (m - 1) * GAP) / m)
      w = Math.min(w, (gridH - (R - 1) * GAP) / R / CARD_RATIO, maxCardW)
      if (w <= 0) continue
      const slots = 2 * k + (R - 2) * m
      const fill = slots ? n / slots : 1
      // การ์ดใหญ่สุดก่อน · ช่องว่างน้อย · แถวบนกับแถวล่างยาวใกล้กัน
      const balance = m && k ? 1 - Math.min(1, Math.abs((k + (hasEvent ? EVENT_RATIO_W : 0)) - m) / Math.max(m, 1)) * 0.1 : 1
      // เต็มความสูงป้าย (แบบป้ายจริงที่ใช้ 3–4 แถว) ดีกว่าแถวน้อยแล้วเหลือที่ว่างบน-ล่าง
      const vfill = Math.min(1, (R * w * CARD_RATIO + (R - 1) * GAP) / gridH)
      const score = w * (0.8 + 0.2 * fill) * balance * (0.7 + 0.3 * vfill)
      if (!best || score > best.score) best = { score, w, R, k, m }
    }
  }
  if (!best) return { cards: [], event: null, mascot: null, cardW: 0, leftEdge: W - MARGIN_X, bottom: GRID_BOTTOM }

  const { R, k, m } = best
  const w = Math.floor(best.w)
  const h = Math.round(w * CARD_RATIO)
  const eventW = Math.round(w * EVENT_RATIO_W)
  const topRowW = (hasEvent ? eventW + (k > 0 ? GAP : 0) : 0) + k * w + Math.max(0, k - 1) * GAP
  const groupTopW = mascotW + topRowW
  const bottomRowW = m > 0 ? m * w + (m - 1) * GAP : 0
  const blockW = Math.max(groupTopW, bottomRowW)
  const blockX = W - MARGIN_X - blockW   // ชิดขวา: ฝั่งขวาแน่นเสมอ ที่ว่างไปอยู่ซ้าย (ใส่มาสคอตได้)
  const totalH = R * h + (R - 1) * GAP
  const y0 = Math.round(GRID_TOP + (gridH - totalH) / 2)
  const rowY = (r: number) => y0 + r * (h + GAP)

  const cards: Rect[] = []
  // แถว 1–2: ชิดขวาของบล็อก ถัดจากการ์ดอีเวนต์
  const topX = blockX + blockW - topRowW
  const firstProdX = topX + (hasEvent ? eventW + (k > 0 ? GAP : 0) : 0)
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < k && cards.length < n; c++) cards.push({ x: firstProdX + c * (w + GAP), y: rowY(r), w, h })
  }
  // แถวล่าง: ชิดขวา · แถวสุดท้ายที่ไม่เต็มก็ชิดขวา
  for (let r = 2; r < R; r++) {
    const left = n - cards.length
    const cnt = Math.min(m, left)
    if (cnt <= 0) break
    const rowW = cnt * w + (cnt - 1) * GAP
    const x0 = blockX + blockW - rowW
    for (let c = 0; c < cnt; c++) cards.push({ x: x0 + c * (w + GAP), y: rowY(r), w, h })
  }
  const event = hasEvent ? { x: topX, y: rowY(0), w: eventW, h: 2 * h + GAP } : null
  const mascotRight = Math.min(topX, ...cards.slice(2 * k).map(c => c.x)) - GAP
  const mascot = b.mascot.enabled ? { x: 10, y: 40, w: Math.max(120, mascotRight - 10), h: H - 80 } : null
  return { cards, event, mascot, cardW: w, leftEdge: mascotRight, bottom: y0 + totalH }
}

// ── เครื่องมือวาด ──
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** กรอบที่รูปจะไปวาด (ย่อให้พอดี box · คงสัดส่วน) */
function containRect(im: HTMLImageElement, box: Rect, scale = 1, dy = 0, alignBottom = false, dx = 0): Rect {
  const s = Math.min(box.w / im.naturalWidth, box.h / im.naturalHeight) * scale
  const w = im.naturalWidth * s, h = im.naturalHeight * s
  const x = box.x + (box.w - w) / 2 + dx
  const y = (alignBottom ? box.y + box.h - h : box.y + (box.h - h) / 2) + dy
  return { x, y, w, h }
}
function drawContain(ctx: CanvasRenderingContext2D, im: HTMLImageElement, box: Rect, scale = 1, dy = 0, alignBottom = false, dx = 0) {
  const r = containRect(im, box, scale, dy, alignBottom, dx)
  ctx.drawImage(im, r.x, r.y, r.w, r.h)
}

/** เงาสีทองตามรูปร่างรูป (PNG พื้นใส) — ทำครั้งเดียวต่อรูป */
const goldCache = new Map<string, HTMLCanvasElement>()
function goldSilhouette(im: HTMLImageElement): HTMLCanvasElement {
  let c = goldCache.get(im.src)
  if (!c) {
    c = document.createElement('canvas')
    c.width = im.naturalWidth; c.height = im.naturalHeight
    const x = c.getContext('2d')!
    x.drawImage(im, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = '#ffc93a'
    x.fillRect(0, 0, c.width, c.height)
    goldCache.set(im.src, c)
  }
  return c
}

function drawCover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, box: Rect) {
  const s = Math.max(box.w / im.naturalWidth, box.h / im.naturalHeight)
  const w = im.naturalWidth * s, h = im.naturalHeight * s
  ctx.drawImage(im, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h)
}

/** ตัวเลข/อังกฤษ ใช้ฟอนต์ LINE (LineBold — ไม่มีอักษรไทย) · ไทยและ ฿ ใช้ Kanit */
const LINE_RUN = /[0-9A-Za-z.,\-+%!:/]/
type RunKind = 'line' | 'baht' | 'text'
function splitRuns(text: string): { t: string; kind: RunKind }[] {
  const out: { t: string; kind: RunKind }[] = []
  for (const ch of text) {
    const last = out[out.length - 1]
    const kind: RunKind = ch === '฿' ? 'baht' : ch === ' ' && last ? last.kind : LINE_RUN.test(ch) ? 'line' : 'text'
    if (last && last.kind === kind && kind !== 'baht') last.t += ch
    else out.push({ t: ch, kind })
  }
  return out
}

/** ข้อความขอบหนาแบบป้ายเกม — ย่อตัวอักษรเองถ้ายาวเกิน maxW · line = ตัวเลข/อังกฤษใช้ฟอนต์ LINE */
function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: {
  size: number; weight?: number; italic?: boolean; fill: string | CanvasGradient; stroke?: string; lw?: number; maxW?: number; align?: CanvasTextAlign; shadow?: string; line?: boolean
}) {
  let size = o.size
  const runs = o.line ? splitRuns(text) : [{ t: text, kind: 'text' as RunKind }]
  // LineBold มีน้ำหนักเดียว (หนาอยู่แล้ว) → ขอ 400 กันเบราว์เซอร์ทำตัวหนาปลอมซ้ำ
  //   ฿ = Angsana New ตัวหนา (ฟอนต์ในเครื่อง Windows · ไม่มี = Kanit) — ตัวอักษรเล็กกว่าฟอนต์อื่น จึงขยาย 1.4 เท่า
  const fontOf = (kind: RunKind) => kind === 'line'
    ? `${o.italic ? 'italic ' : ''}400 ${size * 1.04}px 'LineBold', ${FONT}`
    : kind === 'baht' ? `${o.italic ? 'italic ' : ''}bold ${size * 1.4}px 'Angsana New', 'AngsanaUPC', ${FONT}`
    : `${o.italic ? 'italic ' : ''}${o.weight ?? 800} ${size}px ${FONT}`
  const widthOf = () => runs.reduce((s, r) => { ctx.font = fontOf(r.kind); return s + ctx.measureText(r.t).width }, 0)
  let total = widthOf()
  if (o.maxW) while (size > 8 && total > o.maxW) { size -= 1; total = widthOf() }
  const align = o.align ?? 'center'
  const x0 = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.miterLimit = 2
  const lw = o.lw ?? size * 0.18
  const pass = (fn: (t: string, px: number) => void) => {
    let px = x0
    for (const r of runs) {
      ctx.font = fontOf(r.kind)
      ctx.lineWidth = lw
      const dy = r.kind === 'baht' ? -size * 0.13 : 0   // Angsana New จุดกึ่งกลางต่ำกว่าฟอนต์อื่น → ยกขึ้นให้ตรงตัวเลข
      ctx.translate(0, dy); fn(r.t, px); ctx.translate(0, -dy)
      px += ctx.measureText(r.t).width
    }
  }
  if (o.shadow) {
    ctx.save(); ctx.fillStyle = o.shadow; ctx.strokeStyle = o.shadow; ctx.lineWidth = lw
    pass((t, px) => { if (o.stroke) ctx.strokeText(t, px, y + size * 0.08); ctx.fillText(t, px, y + size * 0.08) })
    ctx.restore()
  }
  if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = lw; pass((t, px) => ctx.strokeText(t, px, y)) }
  ctx.fillStyle = o.fill
  pass((t, px) => ctx.fillText(t, px, y))
  return size
}

/** แบ่งชื่อสินค้าเป็นไม่เกิน 2 บรรทัด (ตัดที่ช่องว่าง หรือขึ้นบรรทัดใหม่ตามที่พิมพ์ \n) */
function splitName(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const manual = text.split('\n').map(s => s.trim()).filter(Boolean)
  if (manual.length > 1) return manual.slice(0, 2)
  const t = manual[0] ?? ''
  if (ctx.measureText(t).width <= maxW) return [t]
  const words = t.split(' ')
  if (words.length < 2) return [t]
  let bestSplit = 1, bestDiff = Infinity
  for (let i = 1; i < words.length; i++) {
    const a = ctx.measureText(words.slice(0, i).join(' ')).width
    const b = ctx.measureText(words.slice(i).join(' ')).width
    const d = Math.max(a, b)
    if (d < bestDiff) { bestDiff = d; bestSplit = i }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')]
}

// สีของการ์ดแต่ละธีม (เทียบจากป้ายจริง): สด · แถบเข้ม · โซนสว่าง · ขอบตัวหนังสือ
const THEME_COLORS: Record<CardTheme, { base: string; dark: string; light: string; ink: string }> = {
  red: { base: '#c80f3a', dark: '#6e0a1e', light: '#e9487a', ink: '#4a0012' },
  purple: { base: '#a514c8', dark: '#5c0a80', light: '#d462f0', ink: '#3a0656' },
  green: { base: '#13a92e', dark: '#076a18', light: '#45d860', ink: '#04400e' },
  blue: { base: '#1d68e0', dark: '#0c3590', light: '#5aa2ff', ink: '#0a2266' },
  gold: { base: '#eaa800', dark: '#a05e00', light: '#ffd84a', ink: '#5a3000' },
  violet: { base: '#cc2cc4', dark: '#701078', light: '#f070e6', ink: '#46084c' },
}

// รูปประกอบป้าย (public/billboard) — ปุ่มราคาเขียว · HOT · NEW
const ASSET = { pill: '/billboard/price-pill.png', hot: '/billboard/badge-hot.png', new: '/billboard/badge-new.png', ribbon: '/billboard/ribbon-event.png' }
export const STATIC_ASSETS = Object.values(ASSET)

/** กรอบทองบาง + แสงเรืองเหลือง · คืนพื้นที่ด้านใน */
function goldFrame(ctx: CanvasRenderingContext2D, r: Rect, radius: number, thick: number) {
  ctx.save()
  ctx.shadowColor = 'rgba(255,196,20,0.9)'
  ctx.shadowBlur = r.w * 0.07
  roundRect(ctx, r.x, r.y, r.w, r.h, radius)
  const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w * 0.3, r.y + r.h)
  g.addColorStop(0, '#ffd84a'); g.addColorStop(0.5, '#f5b400'); g.addColorStop(1, '#ffcc2a')
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  return { x: r.x + thick, y: r.y + thick, w: r.w - thick * 2, h: r.h - thick * 2 }
}

/** ลายตารางหมากรุกเฉียงจางๆ ในรูปหลายเหลี่ยม */
function checker(ctx: CanvasRenderingContext2D, pts: [number, number][], cell: number, color: string) {
  ctx.save()
  ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.clip()
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  ctx.fillStyle = color
  for (let yy = y0, row = 0; yy < y1; yy += cell, row++) for (let xx = x0 + (row % 2) * cell; xx < x1; xx += cell * 2) ctx.fillRect(xx, yy, cell, cell)
  ctx.restore()
}

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string | CanvasGradient) {
  ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath()
  ctx.fillStyle = fill; ctx.fill()
}

/**
 * พื้นการ์ดแบบป้ายจริง:
 *   สามเหลี่ยมซ้ายบน = สีสด + ลายตาราง · แถบกลางเฉียง = สีเข้ม · สามเหลี่ยมขวาล่าง = สีสว่าง
 *   กลางการ์ด = แสงระเบิดหนามแหลม สีเทาขาวหม่น ขอบเบลอ (กลางทึบ/หม่น · ปลายหนามจางเป็นขาว)
 */
/** สีสดสำหรับป้าย Ruby (vivid) */
const VIVID_COLORS: Record<CardTheme, { base: string; dark: string; light: string; ink: string }> = {
  red: { base: '#dc0e48', dark: '#8a0630', light: '#f2457c', ink: '#4a0012' },
  purple: { base: '#c21ee8', dark: '#7a10a8', light: '#e47cff', ink: '#3a0656' },
  green: { base: '#1cc83a', dark: '#0c8a22', light: '#62f07a', ink: '#04400e' },
  blue: { base: '#2a7cff', dark: '#1448c0', light: '#76b6ff', ink: '#0a2266' },
  gold: { base: '#ffbc10', dark: '#c47800', light: '#ffe26a', ink: '#5a3000' },
  violet: { base: '#e83ae0', dark: '#9a1aa0', light: '#ff88f4', ink: '#46084c' },
}

/** ลายตารางหมากรุกเล็กๆ จางๆ ทั้งการ์ด (ช่องสว่างสลับช่องเข้ม) — ทำให้พื้นดูมีเนื้อ มีมิติ แบบป้ายจริง */
const checkerCache = new Map<number, HTMLCanvasElement>()
function fineChecker(ctx: CanvasRenderingContext2D, r: Rect, cell: number, strength = 1) {
  const c = Math.max(2, Math.round(cell))
  let tile = checkerCache.get(c)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = tile.height = c * 2
    const t = tile.getContext('2d')!
    t.fillStyle = '#ffffff'; t.fillRect(0, 0, c, c); t.fillRect(c, c, c, c)
    t.fillStyle = 'rgba(0,0,0,0.8)'; t.fillRect(c, 0, c, c); t.fillRect(0, c, c, c)
    checkerCache.set(c, tile)
  }
  const pat = ctx.createPattern(tile, 'repeat')
  if (!pat) return
  ctx.save()
  ctx.translate(r.x, r.y)
  ctx.globalAlpha = 0.065 * strength
  ctx.fillStyle = pat
  ctx.fillRect(0, 0, r.w, r.h)
  ctx.restore()
}

function cardBackground(ctx: CanvasRenderingContext2D, inner: Rect, radius: number, theme: CardTheme, cyRatio = 0.38, burstBase?: number, vivid = false) {
  const c = (vivid ? VIVID_COLORS : THEME_COLORS)[theme]
  const { x, y, w: cw, h } = inner
  const w = cw
  const P = (fx: number, fy: number): [number, number] => [x + w * fx, y + h * fy]
  ctx.save()
  roundRect(ctx, x, y, w, h, radius)
  ctx.clip()
  ctx.fillStyle = c.dark
  ctx.fillRect(x, y, w, h)
  // ซ้ายบน: สีสด + ลายตาราง
  const tl: [number, number][] = [P(0, 0), P(0.7, 0), P(0, 0.62)]
  poly(ctx, tl, c.base)
  checker(ctx, tl, Math.max(2, w * 0.022), 'rgba(255,255,255,0.045)')
  // แถบกลาง: เข้ม → สดเล็กน้อยไปทางขวา
  const band = ctx.createLinearGradient(x + w, y, x, y + h)
  band.addColorStop(0, c.dark); band.addColorStop(0.5, c.base); band.addColorStop(1, c.dark)
  ctx.globalAlpha = 0.55
  poly(ctx, [P(0.7, 0), P(1, 0), P(1, 0.38), P(0.12, 1), P(0, 1), P(0, 0.62)], band)
  ctx.globalAlpha = 1
  // ขวาล่าง: สว่าง
  const br: [number, number][] = [P(1, 0.38), P(1, 1), P(0.12, 1)]
  const lg = ctx.createLinearGradient(x + w, y + h * 0.4, x + w * 0.4, y + h)
  lg.addColorStop(0, c.light); lg.addColorStop(1, c.base)
  poly(ctx, br, lg)
  checker(ctx, br, Math.max(2, w * 0.022), 'rgba(255,255,255,0.035)')
  // เส้นแสงบางตามรอยต่อเฉียง
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = Math.max(1, w * 0.006)
  ctx.beginPath(); ctx.moveTo(...P(1, 0.38)); ctx.lineTo(...P(0.12, 1)); ctx.stroke()

  // ทั้งพื้นเข้มลงนิดหน่อย
  // vivid (ป้าย Ruby) = สีสด ไม่ทับดำ + แสงกลางสีชมพูขาวสว่าง
  ctx.fillStyle = vivid ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.26)'
  ctx.fillRect(x, y, w, h)
  if (vivid) {
    const cxv = x + w / 2, cyv = y + h * cyRatio
    const glow = ctx.createRadialGradient(cxv, cyv, 0, cxv, cyv, Math.max(w, h) * 0.6)
    glow.addColorStop(0, 'rgba(255,110,160,0.32)'); glow.addColorStop(0.5, 'rgba(230,40,100,0.14)'); glow.addColorStop(1, 'rgba(240,40,110,0)')
    ctx.fillStyle = glow; ctx.fillRect(x, y, w, h)
  }

  // แสงระเบิดหนามแหลม
  const bw = burstBase ?? cw   // ขนาดแสงระเบิด/ประกาย (การ์ดแนวนอนใช้ความสูงแทนความกว้าง)
  const cx = x + w / 2, cy = y + h * cyRatio
  const spikes = 26
  ctx.save()
  ctx.filter = `blur(${Math.max(1, bw * 0.014)}px)`
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + 0.05
    const k = ((i * 53) % 17) / 17                            // ความยาวหนามไม่เท่ากัน (สุ่มคงที่)
    const rr = i % 2 === 0 ? bw * (0.5 + 0.28 * k) : bw * (0.26 + 0.05 * k)
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 1.08
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
  }
  ctx.closePath()
  const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, bw * 0.78)
  if (vivid) {
    sg.addColorStop(0, 'rgba(255,220,235,0.5)')
    sg.addColorStop(0.33, 'rgba(255,190,215,0.38)')
    sg.addColorStop(0.5, 'rgba(255,205,225,0.24)')
    sg.addColorStop(0.75, 'rgba(255,255,255,0.08)')
  } else {
    sg.addColorStop(0, 'rgba(205,198,206,0.52)')
    sg.addColorStop(0.33, 'rgba(214,208,216,0.48)')
    sg.addColorStop(0.5, 'rgba(238,234,242,0.33)')
    sg.addColorStop(0.75, 'rgba(255,255,255,0.11)')
  }
  sg.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.restore()
  // ลำแสงขาวเส้นเล็กพุ่งเลยหนามออกไป
  ctx.save()
  ctx.filter = `blur(${Math.max(0.5, bw * 0.006)}px)`
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + 0.11
    const len = bw * (0.5 + (((i * 31) % 13) / 13) * 0.25)
    const half = 0.02
    const rg = ctx.createRadialGradient(cx, cy, bw * 0.15, cx, cy, len)
    rg.addColorStop(0, `rgba(255,255,255,${vivid ? 0.34 : 0.24})`); rg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = rg
    ctx.beginPath(); ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a - half) * len, cy + Math.sin(a - half) * len)
    ctx.lineTo(cx + Math.cos(a + half) * len, cy + Math.sin(a + half) * len)
    ctx.closePath(); ctx.fill()
  }
  ctx.restore()
  // ลายตารางหมากรุกเล็กๆ ทั้งการ์ด (ทับแสงด้วย เหมือนป้ายจริง)
  fineChecker(ctx, inner, Math.min(w, h) * 0.03, vivid ? 1.1 : 1)
  // ประกาย
  sparkle(ctx, x + w * 0.74, y + h * 0.2, bw * 0.11)
  for (const [px, py, s] of [[0.14, 0.4, 0.03], [0.22, 0.46, 0.022], [0.1, 0.33, 0.018]] as const) glowDot(ctx, x + w * px, y + h * py, bw * s)
  ctx.restore()
}

/** ดาวแสง: แฉกตั้ง/นอนยาวเส้นบาง + แฉกทแยงสั้น + แสงฟุ้งรอบกลาง */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const halo = ctx.createRadialGradient(x, y, 0, x, y, s * 0.55)
  halo.addColorStop(0, 'rgba(255,245,220,0.55)'); halo.addColorStop(1, 'rgba(255,245,220,0)')
  ctx.fillStyle = halo
  ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, Math.PI * 2); ctx.fill()
  const flare = (len: number, waist: number, rot: number, alpha: number) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot)
    const g = ctx.createLinearGradient(0, -len, 0, len)
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${alpha})`); g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(0, -len); ctx.quadraticCurveTo(waist, 0, 0, len); ctx.quadraticCurveTo(-waist, 0, 0, -len); ctx.fill()
    ctx.restore()
  }
  flare(s, s * 0.09, 0, 1); flare(s, s * 0.09, Math.PI / 2, 1)
  flare(s * 0.42, s * 0.06, Math.PI / 4, 0.8); flare(s * 0.42, s * 0.06, -Math.PI / 4, 0.8)
  ctx.globalCompositeOperation = 'source-over'
  ctx.beginPath(); ctx.arc(x, y, s * 0.08, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill()
  ctx.restore()
}

/** จุดแสงฟุ้งสีทองอ่อน */
function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.25, 'rgba(255,215,140,0.6)'); g.addColorStop(1, 'rgba(255,200,120,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
}

/** เงาด้านในขอบการ์ด */
function innerShadow(ctx: CanvasRenderingContext2D, r: Rect, radius: number, blur: number, color = 'rgba(0,0,0,0.6)') {
  ctx.save()
  roundRect(ctx, r.x, r.y, r.w, r.h, radius); ctx.clip()
  ctx.beginPath()
  ctx.rect(r.x - blur * 4, r.y - blur * 4, r.w + blur * 8, r.h + blur * 8)
  ctx.roundRect(r.x, r.y, r.w, r.h, radius)
  ctx.shadowColor = color; ctx.shadowBlur = blur
  ctx.fillStyle = '#000'
  ctx.fill('evenodd')
  ctx.restore()
}

/** ปุ่มราคาเขียว — รูป price-pill.png ยืดเฉพาะเส้นกลางแนวตั้ง (ครึ่งซ้าย/ขวาคงรูป) · ยังโหลดไม่เสร็จ = วาดเอง */
function pricePill(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, w: number, h: number) {
  const x = cx - w / 2, y = cy - h / 2
  const im = img(ASSET.pill)
  if (im) {
    const sw = im.naturalWidth, sh = im.naturalHeight, pad = 4
    const s = h / (sh - pad * 2)
    const dx = x - pad * s, dy = y - pad * s, dw = w + pad * s * 2, dh = h + pad * s * 2
    const half = Math.floor(sw / 2) - 1, mid = sw - half * 2
    const cap = Math.min(half * s, dw / 2)
    ctx.drawImage(im, 0, 0, half, sh, dx, dy, cap, dh)
    ctx.drawImage(im, half, 0, mid, sh, dx + cap - 0.5, dy, dw - cap * 2 + 1, dh)
    ctx.drawImage(im, sw - half, 0, half, sh, dx + dw - cap, dy, cap, dh)
  } else {
    roundRect(ctx, x, y, w, h, h * 0.3)
    ctx.fillStyle = '#12c03a'; ctx.fill()
  }
  outlined(ctx, text, cx, cy - h * 0.02, { line: true, size: h * 0.6, weight: 900, fill: '#ffffff', stroke: '#0a6a1c', lw: h * 0.12, maxW: w - h * 0.5 })
}

/** ตำแหน่งปุ่มราคา: ห่างขอบซ้าย/ขวา/ล่างของการ์ดเท่ากัน (ตามป้ายจริง) */
function pillRect(r: Rect, margin: number, h: number) {
  return { cx: r.x + r.w / 2, cy: r.y + r.h - margin - h / 2, w: r.w - margin * 2, h }
}

function starBadge(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number) {
  const pts = 14
  ctx.beginPath()
  for (let i = 0; i < pts * 2; i++) {
    const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.76
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = '#e8101a'; ctx.fill()
  outlined(ctx, text, cx, cy + r * 0.04, { size: r * 0.62, weight: 900, fill: '#ffffff', stroke: '#7a0007', lw: r * 0.12, maxW: r * 1.45 })
}

/** ป้าย HOT / NEW (รูปจริง · ยังไม่โหลด = วาดเอง) — size = ความกว้าง */
function cornerBadge(ctx: CanvasRenderingContext2D, kind: 'hot' | 'new', cx: number, cy: number, size: number) {
  const im = img(ASSET[kind])
  if (im) {
    const hh = size * im.naturalHeight / im.naturalWidth
    ctx.drawImage(im, cx - size / 2, cy - hh / 2, size, hh)
  } else starBadge(ctx, kind.toUpperCase(), cx, cy, size / 2)
}

// สัดส่วนจากป้ายจริง (การ์ดกว้าง 375): กรอบ 11 · มุม 8 · ปุ่มราคาสูง 100 ห่างขอบ 27 · ชื่อสูง ~48
export function drawProductCard(ctx: CanvasRenderingContext2D, p: Product, r: Rect) {
  const thick = Math.max(3, r.w * 0.03)
  const rad = r.w * 0.022
  const inner = goldFrame(ctx, r, rad, thick)
  cardBackground(ctx, inner, rad * 0.4, p.theme)
  innerShadow(ctx, inner, rad * 0.4, r.w * 0.16, 'rgba(0,0,0,0.75)')
  innerShadow(ctx, inner, rad * 0.4, r.w * 0.035, 'rgba(0,0,0,0.55)')
  const pill = pillRect(r, r.w * 0.072, r.w * 0.265)
  // รูปสินค้า (เหนือชื่อ)
  const im = img(p.image)
  if (im) {
    ctx.save()
    roundRect(ctx, inner.x, inner.y, inner.w, inner.h, rad * 0.4); ctx.clip()
    const box = { x: inner.x + inner.w * 0.05, y: inner.y + inner.h * 0.05, w: inner.w * 0.9, h: inner.h * 0.62 }
    const ir = containRect(im, box, p.imageScale, p.imageOffsetY * r.h, false, (p.imageOffsetX ?? 0) * r.w)
    // ออร่าทองรอบรูป: เงาทองตามรูปร่าง เบลอฟุ้งกว้างจางๆ + ชั้นแนบขอบ (ไม่เด่นเกิน)
    const gold = goldSilhouette(im)
    //   ผสมแบบ screen (ทำให้สว่างขึ้นเป็นสีทอง) — ผสมปกติแล้วทองบนพื้นฟ้า/ม่วงกลายเป็นสีเทา
    ctx.globalCompositeOperation = 'screen'
    ctx.filter = `blur(${Math.max(2, r.w * 0.055)}px)`; ctx.globalAlpha = 0.75
    ctx.drawImage(gold, ir.x, ir.y, ir.w, ir.h)
    ctx.filter = `blur(${Math.max(1, r.w * 0.016)}px)`; ctx.globalAlpha = 0.8
    ctx.drawImage(gold, ir.x, ir.y, ir.w, ir.h)
    ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(im, ir.x, ir.y, ir.w, ir.h)
    // ประกายเล็กๆ รอบรูป
    sparkle(ctx, box.x + box.w * 0.86, box.y + box.h * 0.12, r.w * 0.06)
    sparkle(ctx, box.x + box.w * 0.12, box.y + box.h * 0.62, r.w * 0.04)
    ctx.restore()
  }
  // ชื่อ: ขาว ขอบหนาสีเข้มของธีม · อยู่เหนือปุ่มราคา
  const ink = THEME_COLORS[p.theme].ink
  const nameSize = r.w * 0.128
  ctx.font = `600 ${nameSize}px ${FONT}`
  const lines = splitName(ctx, p.name, inner.w * 0.94)
  const size = lines.length > 1 ? nameSize * 0.85 : nameSize
  const lastY = pill.cy - pill.h / 2 - size * 0.6
  lines.forEach((ln, i) => outlined(ctx, ln, r.x + r.w / 2, lastY - (lines.length - 1 - i) * size * 1.05, {
    line: true, size, weight: 600, fill: '#ffffff', stroke: ink, lw: size * 0.2, maxW: inner.w * 0.96,
  }))
  const price = formatPrice(p.price)
  if (price) pricePill(ctx, price, pill.cx, pill.cy, pill.w, pill.h)
}

/**
 * การ์ดแนวนอน (Ruby) แบบป้าย Android: ชื่อมุมซ้ายบน · รูปกลางการ์ด · ปุ่มราคาครึ่งความกว้างห้อยคร่อมขอบล่าง
 *   สัดส่วนจากป้ายจริง (การ์ด 438×220): กรอบ 10 · ชื่อสูง ~36 · ปุ่ม 223×60
 */
export function drawWideCard(ctx: CanvasRenderingContext2D, p: Product, r: Rect, ruby = false) {
  const thick = Math.max(3, r.h * 0.045)
  const rad = r.h * 0.04
  const inner = goldFrame(ctx, r, rad, thick)
  cardBackground(ctx, inner, rad * 0.4, p.theme, 0.5, inner.h * 1.05, ruby)
  innerShadow(ctx, inner, rad * 0.4, r.h * 0.3, ruby ? 'rgba(60,0,20,0.55)' : 'rgba(0,0,0,0.75)')
  innerShadow(ctx, inner, rad * 0.4, r.h * 0.07, ruby ? 'rgba(40,0,15,0.45)' : 'rgba(0,0,0,0.55)')
  const im = img(p.image)
  if (im) {
    ctx.save()
    roundRect(ctx, inner.x, inner.y, inner.w, inner.h, rad * 0.4); ctx.clip()
    const gold = goldSilhouette(im)
    const drawOne = (box: Rect, dx: number) => {
      const ir = containRect(im, box, p.imageScale, p.imageOffsetY * r.h, false, dx)
      // ออร่าทองรอบรูป (ผสมแบบ screen)
      ctx.globalCompositeOperation = 'screen'
      ctx.filter = `blur(${Math.max(2, r.h * 0.1)}px)`; ctx.globalAlpha = 0.75
      ctx.drawImage(gold, ir.x, ir.y, ir.w, ir.h)
      ctx.filter = `blur(${Math.max(1, r.h * 0.03)}px)`; ctx.globalAlpha = 0.8
      ctx.drawImage(gold, ir.x, ir.y, ir.w, ir.h)
      ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
      ctx.drawImage(im, ir.x, ir.y, ir.w, ir.h)
    }
    const dx = (p.imageOffsetX ?? 0) * r.w
    // ป้าย Ruby กลุ่มคูณ x2: ใส่รูปเดียว วาด 2 รูปคู่กัน + เครื่องหมาย "+" ตรงกลาง (เลื่อนซ้าย/ขวา = ถ่างออก/หุบเข้า)
    const double = ruby && !p.wide && p.section === 1
    const box = double
      ? { x: inner.x + inner.w * 0.06, y: inner.y + inner.h * 0.16, w: inner.w * 0.88, h: inner.h * 0.74 }
      : { x: inner.x + inner.w * 0.18, y: inner.y + inner.h * 0.2, w: inner.w * 0.64, h: inner.h * 0.68 }
    if (double) {
      const half = { ...box, w: box.w * 0.42 }
      drawOne({ ...half, x: box.x + box.w * 0.04 }, -dx)
      drawOne({ ...half, x: box.x + box.w * 0.54 }, dx)
    } else drawOne(box, dx)
    sparkle(ctx, box.x + box.w * 0.88, box.y + box.h * 0.15, r.h * 0.12)
    sparkle(ctx, box.x + box.w * 0.1, box.y + box.h * 0.7, r.h * 0.08)
    ctx.restore()
  }
  // ป้าย Ruby: ตัวเลขสีทองบนรูปเพชร + เครื่องหมาย "+" ของกลุ่มคูณ x2
  if (ruby) {
    const double = !p.wide && p.section === 1
    const amt = p.showAmount === false ? '' : rubyAmount(p)
    const gy = inner.y + inner.h * 0.68
    const gold = (size: number) => {
      const g = ctx.createLinearGradient(0, gy - size / 2, 0, gy + size / 2)
      g.addColorStop(0, '#fff47a'); g.addColorStop(0.5, '#ffd23a'); g.addColorStop(1, '#f09a00')
      return g
    }
    const numSize = r.h * 0.24
    const st = { line: true, weight: 900, stroke: '#3a1400', lw: numSize * 0.2, shadow: 'rgba(0,0,0,0.35)' }
    const dx = (p.imageOffsetX ?? 0) * r.w
    if (double) {
      const bx = inner.x + inner.w * 0.06, bw = inner.w * 0.88
      outlined(ctx, '+', bx + bw / 2, gy, { ...st, size: r.h * 0.3, fill: gold(r.h * 0.3), lw: r.h * 0.05 })
      if (amt) {
        outlined(ctx, amt, bx + bw * 0.25 - dx, gy, { ...st, size: numSize, fill: gold(numSize), maxW: bw * 0.42 })
        outlined(ctx, amt, bx + bw * 0.75 + dx, gy, { ...st, size: numSize, fill: gold(numSize), maxW: bw * 0.42 })
      }
    } else if (amt) {
      // การ์ดเดี่ยว: ตัวเลขมุมขวาล่างของรูป (แบบป้ายจริง)
      outlined(ctx, amt, inner.x + inner.w * 0.94, gy, { ...st, size: numSize, fill: gold(numSize), align: 'right', maxW: inner.w * 0.6 })
    }
  }
  // ชื่อมุมซ้ายบน (บรรทัดเดียว)
  const size = r.h * 0.165
  const name = p.name.replace(/\n/g, ' ')
  outlined(ctx, name, inner.x + r.h * 0.07, inner.y + size * 0.85, {
    line: true, size, weight: 700, fill: '#ffffff', stroke: THEME_COLORS[p.theme].ink, lw: size * 0.2, align: 'left', maxW: inner.w * 0.72, shadow: 'rgba(0,0,0,0.35)',
  })
  const price = formatPrice(p.price)
  // ป้าย Ruby: ปุ่มกว้างเท่ากันทุกใบ (ตามความสูงการ์ด) · Android: ครึ่งความกว้างการ์ด
  const pillH = r.h * WIDE_PILL_H / WIDE_RATIO
  if (price) pricePill(ctx, price, r.x + r.w / 2, r.y + r.h, ruby ? Math.min(r.w * 0.72, r.h * 0.9) : r.w * 0.51, pillH)
}

/** ป้าย HOT/NEW — วาดรอบสุดท้ายหลังการ์ดทุกใบ (อยู่บนสุด ไม่โดนการ์ดข้างๆ ทับ) */
export function drawProductBadge(ctx: CanvasRenderingContext2D, p: Product, r: Rect, wideStyle = !!p.wide) {
  if (p.badge === 'none') return
  if (wideStyle) cornerBadge(ctx, p.badge, r.x + r.w - r.h * 0.17, r.y + r.h * 0.1, r.h * 0.42)
  else cornerBadge(ctx, p.badge, r.x + r.w - r.w * 0.14, r.y + r.w * 0.125, r.w * 0.42)
}

/** การ์ดอีเวนต์ (เรนเจอร์พาส): รูปเต็มการ์ด + ริบบิ้น EVENT + ปุ่มราคา */
export function drawEventCard(ctx: CanvasRenderingContext2D, b: Billboard, r: Rect) {
  const e = b.event
  const thick = Math.max(4, r.w * 0.018)
  const rad = r.w * 0.014
  const inner = goldFrame(ctx, r, rad, thick)
  ctx.save()
  roundRect(ctx, inner.x, inner.y, inner.w, inner.h, rad * 0.4); ctx.clip()
  const im = img(e.image)
  if (im) {
    const s = Math.max(inner.w / im.naturalWidth, inner.h / im.naturalHeight) * e.imageScale
    const w = im.naturalWidth * s, h = im.naturalHeight * s
    ctx.drawImage(im, inner.x + (inner.w - w) / 2 + (e.imageOffsetX ?? 0) * r.w, inner.y + (inner.h - h) / 2 + e.imageOffsetY * r.h, w, h)
  } else {
    const bg = ctx.createLinearGradient(0, inner.y, 0, inner.y + inner.h)
    bg.addColorStop(0, '#3a2a63'); bg.addColorStop(1, '#231a40')
    ctx.fillStyle = bg; ctx.fillRect(inner.x, inner.y, inner.w, inner.h)
    outlined(ctx, 'ใส่รูปการ์ดอีเวนต์', inner.x + inner.w / 2, inner.y + inner.h * 0.45, { size: inner.w * 0.08, fill: 'rgba(255,255,255,0.45)' })
  }
  ctx.restore()
  innerShadow(ctx, inner, rad * 0.4, r.w * 0.09, 'rgba(0,0,0,0.7)')
  innerShadow(ctx, inner, rad * 0.4, r.w * 0.02, 'rgba(0,0,0,0.5)')
  // ริบบิ้น EVENT มุมซ้ายบน (รูป ribbon-event.png · ยังไม่โหลด = วาดเอง)
  const rib = img(ASSET.ribbon)
  if (rib) {
    const rw = r.w * 0.46, rh = rw * rib.naturalHeight / rib.naturalWidth
    ctx.drawImage(rib, r.x - r.w * 0.012, r.y - r.w * 0.012, rw, rh)
  } else {
    ctx.save()
    roundRect(ctx, r.x, r.y, r.w, r.h, rad); ctx.clip()
    ctx.translate(r.x, r.y); ctx.rotate(-Math.PI / 4)
    const bw = r.w * 0.6, bh = r.w * 0.12, by = r.w * 0.15
    ctx.fillStyle = '#e0242c'; ctx.fillRect(-bw / 2, by - bh / 2, bw, bh)
    outlined(ctx, 'EVENT', 0, by, { size: bh * 0.62, weight: 800, fill: '#ffffff', stroke: '#7a0007', lw: bh * 0.08 })
    ctx.restore()
  }
  // ปุ่มราคา: ห่างขอบซ้าย/ขวา/ล่างเท่ากัน
  const price = formatPrice(e.price)
  if (price) { const pill = pillRect(r, r.w * 0.055, r.w * 0.25); pricePill(ctx, price, pill.cx, pill.cy, pill.w, pill.h) }
}

// ── หัวป้าย ──
function check(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r)
  g.addColorStop(0, '#7af06a'); g.addColorStop(1, '#14931c')
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g; ctx.fill()
  ctx.lineWidth = r * 0.14; ctx.strokeStyle = '#0b5a10'; ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - r * 0.45, y + r * 0.02); ctx.lineTo(x - r * 0.1, y + r * 0.38); ctx.lineTo(x + r * 0.5, y - r * 0.35)
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.26; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke()
  ctx.lineCap = 'butt'
}

function appleLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save()
  ctx.translate(cx, cy); ctx.scale(s / 100, s / 100)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(0, -22)
  ctx.bezierCurveTo(12, -34, 34, -32, 42, -18)
  ctx.bezierCurveTo(28, -10, 28, 12, 44, 20)
  ctx.bezierCurveTo(38, 36, 28, 50, 18, 50)
  ctx.bezierCurveTo(10, 50, 6, 45, 0, 45)
  ctx.bezierCurveTo(-6, 45, -10, 50, -18, 50)
  ctx.bezierCurveTo(-34, 50, -48, 22, -46, 0)
  ctx.bezierCurveTo(-44, -24, -26, -34, -14, -32)
  ctx.bezierCurveTo(-8, -31, -4, -25, 0, -22)
  ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(2, -30); ctx.bezierCurveTo(2, -42, 12, -52, 22, -54); ctx.bezierCurveTo(22, -42, 12, -32, 2, -30)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

/** ป้ายระบบ iOS: พื้นดำ ขอบขาว หัวลูกศรขวา + โลโก้ Apple (ขนาดตาม h) */
function iosBadge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) {
  const tip = h * 0.33
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8
  ctx.beginPath()
  ctx.moveTo(x, y); ctx.lineTo(x + w - tip, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w - tip, y + h); ctx.lineTo(x, y + h); ctx.closePath()
  ctx.fillStyle = '#0a0a0a'; ctx.fill()
  ctx.restore()
  ctx.lineWidth = h * 0.065; ctx.strokeStyle = '#ffffff'; ctx.stroke()
  appleLogo(ctx, x + h * 0.54, y + h / 2 - h * 0.02, h * 0.565)
  outlined(ctx, text, x + h * 0.96, y + h / 2 + 2, { size: h * 0.48, weight: 800, italic: true, fill: '#ffffff', align: 'left', maxW: w - tip - h * 1.14 })
}

/** ป้ายระบบ Android: พื้นดำ · ขอบเขียวมะนาวเรืองแสง · หัวลูกศรขวา · หุ่น Android · ตัวหนังสือเขียวมะนาว */
function androidBadge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) {
  const tip = h * 0.354
  const shape = () => {
    ctx.beginPath()
    ctx.moveTo(x, y); ctx.lineTo(x + w - tip, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w - tip, y + h); ctx.lineTo(x, y + h); ctx.closePath()
  }
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10
  shape(); ctx.fillStyle = '#070807'; ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.lineJoin = 'miter'
  ctx.shadowColor = 'rgba(190,255,40,0.95)'; ctx.shadowBlur = h * 0.23
  shape(); ctx.lineWidth = h * 0.073; ctx.strokeStyle = '#c6f72a'; ctx.stroke()
  ctx.shadowBlur = h * 0.083; ctx.stroke()
  ctx.restore()
  androidLogo(ctx, x + h * 0.54, y + h / 2 + 1, h * 0.625)
  outlined(ctx, text, x + h * 1.02, y + h / 2 + 2, {
    line: true, size: h * 0.5, weight: 800, italic: true, fill: '#d6ff3a', stroke: '#1d2a00', lw: h * 0.042, align: 'left', maxW: w - tip - h * 1.17,
  })
}

/** หุ่น Android (หัวครึ่งวงกลม + เสาอากาศ + ตัว + แขนขา) สีเขียวมะนาว · s = ความสูงทั้งตัว */
function androidLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save()
  ctx.translate(cx, cy); ctx.scale(s / 100, s / 100)
  const g = ctx.createLinearGradient(0, -50, 0, 50)
  g.addColorStop(0, '#b8f43a'); g.addColorStop(1, '#7cc81c')
  ctx.fillStyle = g
  ctx.strokeStyle = g
  // หัว
  ctx.beginPath(); ctx.moveTo(-30, -14); ctx.arc(0, -14, 30, Math.PI, 0); ctx.closePath(); ctx.fill()
  // เสาอากาศ
  ctx.lineWidth = 4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-16, -38); ctx.lineTo(-24, -52); ctx.moveTo(16, -38); ctx.lineTo(24, -52); ctx.stroke()
  // ตา
  ctx.fillStyle = '#070807'
  ctx.beginPath(); ctx.arc(-12, -27, 4, 0, Math.PI * 2); ctx.arc(12, -27, 4, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = g
  // ตัว
  roundRect(ctx, -30, -9, 60, 46, 7); ctx.fill()
  // แขน
  roundRect(ctx, -45, -9, 11, 38, 5.5); ctx.fill()
  roundRect(ctx, 34, -9, 11, 38, 5.5); ctx.fill()
  // ขา
  roundRect(ctx, -18, 28, 12, 24, 6); ctx.fill()
  roundRect(ctx, 6, 28, 12, 24, 6); ctx.fill()
  ctx.lineCap = 'butt'
  ctx.restore()
}

// แถบชื่อป้าย: [ซ้ายเข้ม, กลาง, กลางสว่าง, ขวาเข้ม, ขอบตัวหนังสือ, ขอบ UPDATE]
const TITLE_THEMES: Record<CardTheme, [string, string, string, string, string, string]> = {
  purple: ['#2b0d52', '#6a22c4', '#8d3be6', '#3a1170', '#2a0b52', '#5b1a9c'],
  blue: ['#0b1d52', '#1c52c4', '#3a7ae6', '#10306e', '#0a1a4a', '#16408c'],
  red: ['#4a0812', '#b0142e', '#e0344e', '#5e0a18', '#3a0610', '#8a0f22'],
  gold: ['#5a3200', '#c88400', '#f0b020', '#6e3e00', '#4a2800', '#8a5200'],
  green: ['#06380e', '#139a2c', '#2fc84a', '#0a4a14', '#052e0c', '#0e6a1e'],
  violet: ['#3e0a46', '#a01eb0', '#cc4ad8', '#4e0e5a', '#34083c', '#7a1488'],
}

/** ป้าย Facebook สไตล์เดียวกับแถบชื่อป้าย: สี่เหลี่ยมเอียง ขอบทอง · พื้นฟ้า Facebook · ไอคอน f */
function fbBadge(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxW: number, h: number) {
  const sl = h * 0.4                       // ความเอียง
  const stripesW = 0
  const textSize = h * 0.46
  ctx.font = `italic 800 ${textSize}px ${FONT}`
  const icon = h * 0.6
  const w = Math.min(maxW - stripesW, sl + h * 0.15 + icon + h * 0.22 + ctx.measureText(text).width + sl + h * 0.1)
  const total = stripesW + w
  const x0 = cx - total / 2
  const x = x0 + stripesW, y = cy - h / 2
  const shape = () => {
    ctx.beginPath()
    ctx.moveTo(x + sl, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - sl, y + h); ctx.lineTo(x, y + h); ctx.closePath()
  }
  // พื้นฟ้าไล่สี + เงา
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10
  shape()
  const g = ctx.createLinearGradient(x, 0, x + w, 0)
  g.addColorStop(0, '#0a2f78'); g.addColorStop(0.35, '#1466dc'); g.addColorStop(0.7, '#2f86ff'); g.addColorStop(1, '#0c3f9e')
  ctx.fillStyle = g; ctx.fill()
  ctx.restore()
  // แสงเฉียงจางๆ ครึ่งบน
  ctx.save()
  shape(); ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  ctx.fillRect(x, y, w, h * 0.45)
  ctx.restore()
  shape()
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#f6c53b'; ctx.stroke()
  // ไอคอน f: สี่เหลี่ยมมุมมนสีขาว
  const ix = x + sl + h * 0.05, iy = cy - icon / 2
  roundRect(ctx, ix, iy, icon, icon, icon * 0.22)
  ctx.fillStyle = '#ffffff'; ctx.fill()
  ctx.save()
  roundRect(ctx, ix, iy, icon, icon, icon * 0.22); ctx.clip()
  ctx.fillStyle = '#1877f2'
  ctx.font = `900 ${icon * 1.05}px 'Arial Black', 'Helvetica Neue', Arial, sans-serif`
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  ctx.fillText('f', ix + icon * 0.58, iy + icon * 1.02)
  ctx.restore()
  // ข้อความ
  const tx = ix + icon + h * 0.2
  outlined(ctx, text, tx, cy + 1, { line: true, size: textSize, weight: 800, italic: true, fill: '#ffffff', stroke: '#0a2a6a', lw: 5, align: 'left', maxW: x + w - sl - tx, shadow: 'rgba(0,0,0,0.4)' })
}

/** ย่อหัวป้ายทั้งแถบ — กลุ่มซ้าย (โลโก้+ชื่อ) ยึดมุมซ้ายบน · กลุ่มขวา (สตรีมเมอร์+เครื่องหมายถูก+iOS) ยึดมุมขวาบน */
/** iOS 78% (มีป้าย FB เติมช่องกลาง) · Android 97% (หัวป้ายใหญ่เต็มแถบ ไม่เหลือช่องว่าง) */
const headerScale = (b: Billboard) => (b.mode === 'android' ? 0.97 : 0.78)

function drawHeader(ctx: CanvasRenderingContext2D, b: Billboard) {
  const hd = b.header
  const HEADER_SCALE = headerScale(b)
  ctx.save()
  ctx.scale(HEADER_SCALE, HEADER_SCALE)
  const logo = img(hd.logo)
  const la = hd.logoAdj ?? { x: 0, y: 0, scale: 1 }
  if (logo) drawContain(ctx, logo, { x: 16 + la.x, y: 16 + la.y, w: 168, h: 104 }, la.scale)

  // แถบชื่อป้าย (สี่เหลี่ยมเอียง ขอบทอง)
  const bx = 240, by = 34, bw = 705, bh = 84, sl = 34
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.moveTo(bx + sl, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw - sl, by + bh); ctx.lineTo(bx, by + bh); ctx.closePath()
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0)
  const tp = TITLE_THEMES[hd.titleTheme] ?? TITLE_THEMES.purple
  g.addColorStop(0, tp[0]); g.addColorStop(0.35, tp[1]); g.addColorStop(0.7, tp[2]); g.addColorStop(1, tp[3])
  ctx.fillStyle = g; ctx.fill()
  ctx.restore()
  ctx.lineWidth = 4; ctx.strokeStyle = '#f6c53b'; ctx.stroke()
  // แถบเอียงสองเส้นด้านซ้าย
  ctx.fillStyle = '#f6c53b'
  for (const off of [-30, -58]) {
    ctx.beginPath()
    ctx.moveTo(bx + sl + off, by); ctx.lineTo(bx + sl + off + 14, by); ctx.lineTo(bx + off + 14, by + bh); ctx.lineTo(bx + off, by + bh); ctx.closePath(); ctx.fill()
  }
  outlined(ctx, hd.title, bx + bw / 2 + 8, by + bh / 2 + 2, { size: 50, weight: 800, italic: true, fill: '#ffffff', stroke: tp[4], lw: 7, maxW: bw - 90, shadow: 'rgba(0,0,0,0.45)' })
  if (hd.showUpdate) outlined(ctx, hd.updateText, bx + bw - 120, by - 2, { size: 34, weight: 900, italic: true, fill: '#ffe23d', stroke: tp[5], lw: 7, maxW: 200 })

  ctx.restore()

  if (hd.showFb && hd.fbText.trim()) {
    const gapL = (bx + bw) * HEADER_SCALE + 18
    const firstRightX = img(hd.streamer) ? 955 + (hd.streamerAdj?.x ?? 0) : hd.showChecks ? 1135 : hd.showIos ? 1420 : W - 40
    const gapR = W - (W - firstRightX) * HEADER_SCALE - 14
    if (gapR - gapL > 160) fbBadge(ctx, hd.fbText, (gapL + gapR) / 2, (by + bh / 2) * HEADER_SCALE, Math.min(430, gapR - gapL), bh * HEADER_SCALE)   // สูงเท่าแถบชื่อป้าย
  }

  ctx.save()
  ctx.translate(W, 0); ctx.scale(HEADER_SCALE, HEADER_SCALE); ctx.translate(-W, 0)
  const st = img(hd.streamer)
  const sa = hd.streamerAdj ?? { x: 0, y: 0, scale: 1 }
  if (st) drawContain(ctx, st, { x: 955 + sa.x, y: sa.y, w: 160, h: 140 }, sa.scale, 0, true)

  if (hd.showChecks) {
    const pos = [[1160, 46], [1300, 46], [1160, 104]] as const
    hd.checks.forEach((t, i) => {
      if (!t.trim()) return
      const [x, y] = pos[i]
      check(ctx, x, y, 19)
      outlined(ctx, t, x + 28, y + 1, { size: 30, weight: 700, italic: true, fill: '#ffffff', stroke: '#14173a', lw: 5, align: 'left', maxW: 220 })
    })
  }

  if (hd.showIos) {
    if (b.mode === 'android') androidBadge(ctx, hd.androidText ?? 'ราคา Android', 1420, 28, 465, 96)
    else iosBadge(ctx, hd.iosText, 1420, 28, 455, 92)
  }

  ctx.restore()

  if (hd.footer.trim()) outlined(ctx, hd.footer, W / 2, H - 22, { size: 28, weight: 700, italic: true, fill: 'rgba(235,235,255,0.92)', stroke: 'rgba(10,10,30,0.55)', lw: 5 })
}

/** แถบหัวกลุ่มของป้าย Ruby: สี่เหลี่ยมเอียงซ้าย หัวลูกศรขวา · พื้นม่วงแดงเข้ม ขอบทอง · สายฟ้าทองมุมซ้าย */
function rubySectionBanner(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) {
  const sl = h * 0.55, tip = h * 0.62
  const shape = () => {
    ctx.beginPath()
    ctx.moveTo(x + sl, y); ctx.lineTo(x + w - tip, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w - tip * 0.55, y + h)
    ctx.lineTo(x, y + h); ctx.closePath()
  }
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14
  shape()
  const g = ctx.createLinearGradient(x, y, x + w, y + h)
  g.addColorStop(0, '#3a0838'); g.addColorStop(0.45, '#6e0f5c'); g.addColorStop(0.75, '#5a0c4e'); g.addColorStop(1, '#2e0630')
  ctx.fillStyle = g; ctx.fill()
  ctx.restore()
  ctx.save(); shape(); ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x, y, w, h * 0.45)
  ctx.restore()
  shape(); ctx.lineJoin = 'miter'; ctx.lineWidth = 5; ctx.strokeStyle = '#f6c53b'; ctx.stroke()
  // สายฟ้าทองเล็กๆ มุมซ้ายบน
  ctx.beginPath()
  const bx = x + sl * 0.75, by = y + h * 0.12
  ctx.moveTo(bx - h * 0.22, by + h * 0.3); ctx.lineTo(bx + h * 0.08, by - h * 0.05); ctx.lineTo(bx + h * 0.02, by + h * 0.12)
  ctx.lineTo(bx + h * 0.3, by + h * 0.02); ctx.lineTo(bx - h * 0.05, by + h * 0.36); ctx.lineTo(bx + h * 0.02, by + h * 0.18); ctx.closePath()
  ctx.fillStyle = '#ffd34a'; ctx.fill()
  outlined(ctx, text, x + w / 2 + h * 0.05, y + h / 2 + 2, { line: true, size: h * 0.52, weight: 800, italic: true, fill: '#ffffff', stroke: '#2a0428', lw: h * 0.07, maxW: w - sl - tip - h * 0.4, shadow: 'rgba(0,0,0,0.45)' })
}

/** หัว/ท้ายป้าย Ruby: สตรีมเมอร์ × โลโก้ · แถบหัว 2 กลุ่ม · ป้ายระบบ + เครื่องหมายถูก + Facebook แถวล่าง */
function drawRubyChrome(ctx: CanvasRenderingContext2D, b: Billboard, layout: Layout) {
  const hd = b.header
  const rs = b.ruby
  // สตรีมเมอร์ × โลโก้
  const st = img(hd.streamer), sa = hd.streamerAdj ?? { x: 0, y: 0, scale: 1 }
  if (st) drawContain(ctx, st, { x: 28 + sa.x, y: 8 + sa.y, w: 165, h: 140 }, sa.scale, 0, true)
  outlined(ctx, 'x', 213, 88, { size: 44, weight: 900, fill: '#ffffff', stroke: '#14173a', lw: 7 })
  const logo = img(hd.logo), la = hd.logoAdj ?? { x: 0, y: 0, scale: 1 }
  if (logo) drawContain(ctx, logo, { x: 238 + la.x, y: 26 + la.y, w: 205, h: 120 }, la.scale)

  // แถบหัวกลุ่ม
  const secs = layout.sections ?? []
  secs.forEach((r, k) => {
    if (!r || !rs) return
    // แถบไม่ทับกัน: แถบซ้ายจบก่อนกลุ่มขวา · แถบขวาไม่เลยขอบป้าย
    const next = secs[k + 1]
    const bx = k === 0 ? r.x - 30 : r.x - 6
    const right = next ? next.x - 30 : Math.min(W - 22, r.x + r.w + 40)
    const bw = right - bx
    rubySectionBanner(ctx, rs.sections[k] ?? '', bx, 58, bw, 108)
    if (k === 1 && rs.tag.trim()) {
      const tg = ctx.createLinearGradient(0, 30, 0, 80)
      tg.addColorStop(0, '#fff04a'); tg.addColorStop(0.55, '#ffb21a'); tg.addColorStop(1, '#ff3a2a')
      outlined(ctx, rs.tag, bx + bw * 0.6, 58, { line: true, size: 46, weight: 900, italic: true, fill: tg, stroke: '#4a0626', lw: 7, maxW: bw * 0.5 })
    }
  })

  // ข้อความเหนือการ์ดคอลัมน์ซ้าย
  if (layout.side && rs?.sideLabel.trim()) {
    outlined(ctx, rs.sideLabel, layout.side.x + layout.side.w / 2, layout.side.y - 30, { line: true, size: 34, weight: 800, italic: true, fill: '#ffffff', stroke: '#b0102a', lw: 6, maxW: layout.side.w })
  }

  // แถวล่าง: ป้ายระบบ · เครื่องหมายถูก · Facebook
  const fy = 1002
  let x = 40
  if (hd.showIos) {
    if (rs?.platform === 'android') androidBadge(ctx, hd.androidText ?? 'ราคา Android', x, fy - 50, 540, 100)
    else iosBadge(ctx, hd.iosText, x, fy - 50, 540, 100)
    x += 570
  }
  // Facebook ชิดขวา (คำนวณก่อนเพื่อรู้ว่าเครื่องหมายถูกมีที่เท่าไร)
  let fbLeft = W - 40
  if (hd.showFb && hd.fbText.trim()) {
    ctx.font = `italic 800 44px ${FONT}`
    const tw = Math.max(ctx.measureText(hd.fbText).width, (ctx.font = `italic 700 28px ${FONT}`, ctx.measureText(rs?.fbSub ?? '').width))
    const icon = 72
    fbLeft = W - 40 - tw - icon - 16
    const ix = fbLeft, iy = fy - icon / 2
    const ig = ctx.createLinearGradient(0, iy, 0, iy + icon)
    ig.addColorStop(0, '#3a8bff'); ig.addColorStop(1, '#1060e0')
    roundRect(ctx, ix, iy, icon, icon, icon * 0.12); ctx.fillStyle = ig; ctx.fill()
    ctx.save()
    roundRect(ctx, ix, iy, icon, icon, icon * 0.12); ctx.clip()
    ctx.fillStyle = '#ffffff'
    ctx.font = `900 ${icon * 1.05}px 'Arial Black', 'Helvetica Neue', Arial, sans-serif`
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    ctx.fillText('f', ix + icon * 0.6, iy + icon * 1.05)
    ctx.restore()
    const tx = ix + icon + 16
    const sub = rs?.fbSub.trim()
    outlined(ctx, hd.fbText, tx, sub ? fy - 16 : fy, { line: true, size: 44, weight: 800, italic: true, fill: '#ffffff', stroke: '#14173a', lw: 6, align: 'left' })
    if (sub) outlined(ctx, sub, tx, fy + 26, { line: true, size: 28, weight: 700, italic: true, fill: '#ffffff', stroke: '#14173a', lw: 5, align: 'left' })
  }
  if (hd.showChecks) {
    const items = hd.checks.filter(t => t.trim())
    const space = fbLeft - 30 - x
    // ขนาดตัวหนังสือย่อเองให้พอดีพื้นที่ระหว่างป้ายระบบกับ Facebook
    let size = 46
    const widthAt = (sz: number) => items.reduce((a, t) => { ctx.font = `italic 700 ${sz}px ${FONT}`; return a + sz * 1.45 + ctx.measureText(t).width + sz * 0.9 }, 0)
    while (size > 20 && widthAt(size) > space) size -= 1
    let cx = x + 20
    for (const t of items) {
      const r = size * 0.62
      check(ctx, cx + r, fy, r)
      ctx.font = `italic 700 ${size}px ${FONT}`
      const tw = ctx.measureText(t).width
      outlined(ctx, t, cx + r * 2 + size * 0.3, fy + 2, { line: true, size, weight: 700, italic: true, fill: '#ffffff', stroke: '#14173a', lw: 6, align: 'left' })
      cx += size * 1.45 + tw + size * 0.9
    }
  }
}

/** วาดทั้งป้าย · selected = index การ์ดที่เลือก (กรอบไฮไลต์เฉพาะตัวอย่างบนจอ) */
export function renderBillboard(ctx: CanvasRenderingContext2D, b: Billboard, opts: { selected?: number | 'event' | null; guides?: boolean } = {}): Layout {
  const layout = computeLayout(b)
  ctx.save()
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = b.backgroundColor
  ctx.fillRect(0, 0, W, H)
  const bg = img(b.background)
  if (bg) {
    const ba = b.bgAdj ?? { x: 0, y: 0, scale: 1 }
    const s = Math.max(W / bg.naturalWidth, H / bg.naturalHeight) * ba.scale
    const bw = bg.naturalWidth * s, bh = bg.naturalHeight * s
    ctx.drawImage(bg, (W - bw) / 2 + ba.x, (H - bh) / 2 + ba.y, bw, bh)
  }
  if (b.bgDarken > 0) { ctx.fillStyle = `rgba(0,0,0,${b.bgDarken})`; ctx.fillRect(0, 0, W, H) }
  if (b.bgVignette > 0) {
    // เงาขอบด้านใน: วงรีโปร่งตรงกลาง → ดำที่ขอบ (ค่ามาก = เงากินเข้ามาลึกและเข้มขึ้น)
    ctx.save()
    ctx.translate(W / 2, H / 2); ctx.scale(1, H / W)
    const v = ctx.createRadialGradient(0, 0, W * (0.62 - 0.32 * b.bgVignette), 0, 0, W * 0.75)
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${Math.min(0.95, 0.35 + 0.6 * b.bgVignette)})`)
    ctx.fillStyle = v
    ctx.fillRect(-W, -W, W * 2, W * 2)
    ctx.restore()
  }

  if (layout.mascot) {
    const m = img(b.mascot.image)
    if (m) drawContain(ctx, m, { x: layout.mascot.x + b.mascot.offsetX * W, y: layout.mascot.y, w: layout.mascot.w, h: layout.mascot.h }, b.mascot.scale, b.mascot.offsetY * H, true)
    else if (opts.guides) {
      ctx.setLineDash([12, 8]); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3
      ctx.strokeRect(layout.mascot.x, layout.mascot.y, layout.mascot.w, layout.mascot.h); ctx.setLineDash([])
      outlined(ctx, 'มาสคอต', layout.mascot.x + layout.mascot.w / 2, layout.mascot.y + layout.mascot.h / 2, { size: 40, fill: 'rgba(255,255,255,0.6)' })
    }
  }

  const ruby = b.mode === 'ruby'
  if (ruby) drawRubyChrome(ctx, b, layout)
  else drawHeader(ctx, b)
  if (layout.event && !ruby) drawEventCard(ctx, b, layout.event)
  b.products.forEach((p, i) => {
    const r = layout.cards[i]
    if (!r) return
    if (p.wide || ruby) drawWideCard(ctx, p, r, ruby)
    else drawProductCard(ctx, p, r)
  })
  b.products.forEach((p, i) => { const r = layout.cards[i]; if (r) drawProductBadge(ctx, p, r, !!p.wide || ruby) })

  if (opts.selected != null) {
    const r = opts.selected === 'event' ? layout.event : layout.cards[opts.selected]
    if (r) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 6; ctx.setLineDash([16, 10])
      roundRect(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 14); ctx.stroke(); ctx.setLineDash([])
    }
  }
  ctx.restore()
  return layout
}

/** โหลดฟอนต์ Kanit ให้เสร็จก่อนวาด (canvas ไม่รอฟอนต์เอง) */
export async function ensureFonts() {
  if (typeof document === 'undefined') return
  const id = 'billboard-kanit-v2'
  if (!document.getElementById(id)) {
    const l = document.createElement('link')
    l.id = id; l.rel = 'stylesheet'
    l.href = 'https://fonts.googleapis.com/css2?family=Kanit:ital,wght@0,600;0,700;0,800;0,900;1,700;1,800;1,900&display=swap'
    document.head.appendChild(l)
    await new Promise(r => { l.onload = r; l.onerror = r })
  }
  await Promise.all(['600', '700', '800', '900', 'italic 700', 'italic 800', 'italic 900'].map(w => document.fonts.load(`${w} 40px Kanit`, 'ภาษาไทย฿0')).concat(document.fonts.load('400 40px LineBold', '0123456789')))
}
