'use client'

// ====================================================
// การ์ดเรนเจอร์แบบเดียวกับ /custom-tierlist (TierListStudio.tsx CardFace)
//   กรอบตามดาว/ร่าง (ทอง · 8★ ม่วงเข้ม · ไฮเปอร์ ชมพู · อัลตร้า ฟ้า · ≤4★ น้ำตาล)
//   → พื้นหลังธาตุมืดลง 20% → รูปซูมเข้าหาหน้า (unit.faceCenterX/Y ของเกม)
//   วงกลมธาตุมุมซ้ายล่าง · ชนิด STR/AGI/INT มุมขวาล่าง · รูปดาวของเกมบนขอบบน
//   ค่าซูมหน้า (FACE_WINDOW / THUM_HI_RATIO / FACE_AT_*) ต้องตรงกับ TierListStudio.tsx
// ข้อมูลดาว/ธาตุ/สาย = Ranger Book · ตำแหน่งหน้า = /api/ranger-faces (โหลดครั้งเดียวทั้งหน้า)
// ====================================================

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch, LERICO_ORIGIN } from '@/lib/staticApi'
import { evoOf } from '@/lib/updateHistory'
import { useIconUrl } from '../infinity-tower/atlas'

export interface BookRow { id: string; grade: number | null; element: string | null; type: string | null; evolution: string | null }
type Face = [number, number]

// ── ชื่อเรนเจอร์: ภาษาที่ไม่มีข้อความเกม (อังกฤษ / อินโด) → ชื่ออังกฤษจาก /data/translations/en-names.json ──
let enNames: Record<string, string> | null = null
let enNamesP: Promise<Record<string, string>> | null = null
export function useTRanger(): (id: string, fallback: string) => string {
  const { lang, tRanger } = useLanguage()
  const [m, setM] = useState(enNames)
  const need = !['th', 'ko', 'zh', 'ja'].includes(lang)
  useEffect(() => {
    if (!need || m) return
    let a = true
    enNamesP ??= apiFetch('/api/translations/en?only=names').then(r => (r.ok ? r.json() : {})).catch(() => ({}))
    enNamesP.then(x => { enNames = x; if (a) setM(x) })
    return () => { a = false }
  }, [need, m])
  return useCallback((id: string, fb: string) => tRanger(id, '') || (need ? m?.[`${id}_nm`] : '') || fb, [tRanger, m, need])
}

let bookPromise: Promise<Map<string, BookRow>> | null = null
/** ข้อมูลหัวการ์ด (ดาว/ธาตุ/สาย) จาก Ranger Book — โหลดครั้งเดียว */
export function loadBook(): Promise<Map<string, BookRow>> {
  bookPromise ??= apiFetch('/api/ranger-book').then(r => r.json()).then((d: { rangers?: BookRow[] }) => new Map((d.rangers ?? []).map(x => [x.id, x])))
    .catch(() => { bookPromise = null; return new Map() })
  return bookPromise
}
let facePromise: Promise<Record<string, Face>> | null = null
function loadFaces(): Promise<Record<string, Face>> {
  facePromise ??= apiFetch('/api/ranger-faces').then(r => r.json() as Promise<Record<string, Face>>)
    .catch(() => { facePromise = null; return {} })
  return facePromise
}
// แคชแบบ sync (หลังโหลดเสร็จ) — การ์ดที่โผล่ทีหลังไม่ต้องรอ effect
let bookCache: Map<string, BookRow> | null = null
let faceCache: Record<string, Face> | null = null

export function useBookRow(id: string): BookRow | null | undefined {
  const [row, setRow] = useState<BookRow | null | undefined>(() => (bookCache ? bookCache.get(id) ?? null : undefined))
  useEffect(() => { let a = true; loadBook().then(m => { bookCache = m; if (a) setRow(m.get(id) ?? null) }); return () => { a = false } }, [id])
  return row
}
function useCardData(id: string): { book: BookRow | null | undefined; face: Face | null | undefined } {
  const book = useBookRow(id)
  const [face, setFace] = useState<Face | null | undefined>(() => (faceCache ? faceCache[id] ?? null : undefined))
  useEffect(() => { let a = true; loadFaces().then(m => { faceCache = m; if (a) setFace(m[id] ?? null) }); return () => { a = false } }, [id])
  return { book, face }
}

const thumb = (id: string) => `${LERICO_ORIGIN}/res/${id}/${id}-thum.png`
const thumbHi = (id: string) => `${LERICO_ORIGIN}/res/${id}/${id}-thum-140.png`
const FACE_WINDOW = 150, THUM_HI_RATIO = 1.39, FACE_AT_X = 0.5, FACE_AT_Y = 0.55
function faceBox(face: Face, w: number, h: number, hi: boolean) {
  const k = 1 / (hi ? FACE_WINDOW : FACE_WINDOW / THUM_HI_RATIO)
  return { w: w * k, h: h * k, x: FACE_AT_X - face[0] * w * k, y: FACE_AT_Y - (1 - face[1]) * h * k }
}

type FrameKind = 'gold' | 'purple' | 'hyper' | 'ultra' | 'brown'
const grad = (s: string[]) => `linear-gradient(135deg, ${s.map((c, i, a) => `${c} ${Math.round((i / (a.length - 1)) * 100)}%`).join(', ')})`
const THEME: Record<FrameKind, { frame: string; dark: string }> = {
  gold: { frame: grad(['#ffe36e', '#ffb300', '#f39800', '#ffd84d', '#e48a00']), dark: 'linear-gradient(180deg, #3b3b3e, #141416)' },
  purple: { frame: grad(['#c99bff', '#7a2fd6', '#4b148f', '#a467f0', '#3a0c73']), dark: 'linear-gradient(180deg, #33204f, #120a1f)' },
  ultra: { frame: grad(['#b0fff9', '#1fe6e2', '#08bfcc', '#74f3ee', '#07a2b2']), dark: 'linear-gradient(180deg, #2c2f72, #0c0d2c)' },
  hyper: { frame: grad(['#ffb8ef', '#ff30ca', '#de12a0', '#ff7fe0', '#bd0c87']), dark: 'linear-gradient(180deg, #521046, #1a0517)' },
  brown: { frame: grad(['#8b5529', '#8b5529']), dark: 'linear-gradient(180deg, #5f3a1b, #2f1b0b)' },
}
const SHEEN = 'linear-gradient(115deg, rgba(255,255,255,0) 40%, rgba(255,255,255,0.09) 50%, rgba(255,255,255,0) 64%)'
const ELEMENTS = new Set(['water', 'wood', 'fire', 'light', 'dark'])
const TYPE_IMG: Record<string, string> = { STR: '/gacha/images/Str.png', AGI: '/gacha/images/Agi.png', INT: '/gacha/images/Int.png' }
const BADGE_SHADOW = 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.6))'

function frameOf(grade: number, evo: string | null): FrameKind {
  if (grade && grade <= 4) return 'brown'
  if (evo === 'hyper') return 'hyper'
  if (evo === 'ultra') return 'ultra'
  if (grade === 8) return 'purple'
  return 'gold'
}
function starSrc(grade: number, evo: string | null): string | null {
  const g = Math.max(0, Math.min(9, grade))
  if (!g) return null
  const mark = g >= 9 ? '' : evo === 'hyper' ? '#' : evo === 'ultra' ? '+' : ''
  return `/gacha/images/${encodeURIComponent(`${g}${mark}star`)}.png`
}

function FaceImg({ id, face }: { id: string; face: Face | null }) {
  const [hiFailed, setHiFailed] = useState(false)
  const [lowFailed, setLowFailed] = useState(false)
  const [size, setSize] = useState<{ w: number; h: number; hi: boolean } | null>(null)
  const shadow = 'drop-shadow(0 1px 2px rgba(0,0,0,0.55))'
  if (lowFailed) return <span className="material-icons-round absolute inset-0 flex items-center justify-center text-[60%] text-white/30">person</span>
  if (!face) {
    return <img src={thumb(id)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setLowFailed(true)}
      className="relative block h-full w-full object-contain pointer-events-none" style={{ filter: shadow }} />
  }
  const hi = !hiFailed
  const measure = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth && (!size || size.hi !== hi)) setSize({ w: img.naturalWidth, h: img.naturalHeight, hi })
  }
  const box = size && size.hi === hi ? faceBox(face, size.w, size.h, hi) : null
  return (
    <img key={hi ? 'hi' : 'lo'} ref={measure} src={hi ? thumbHi(id) : thumb(id)} alt="" loading="lazy" decoding="async" draggable={false}
      onLoad={e => measure(e.currentTarget)} onError={() => (hi ? setHiFailed(true) : setLowFailed(true))}
      className="absolute max-w-none pointer-events-none transition-opacity duration-150"
      style={box
        ? { width: `${box.w * 100}%`, height: `${box.h * 100}%`, left: `${box.x * 100}%`, top: `${box.y * 100}%`, filter: shadow }
        : { opacity: 0 }} />
  )
}

/** การ์ดเรนเจอร์แบบเทียร์ลิสต์ — size = ความกว้างการ์ด (ดาวยื่นขึ้นเหนือขอบบน ~6% · badges = ธาตุ/สาย ซ่อนได้ตอนการ์ดเล็กมาก) */
export function RangerTile({ id, size = 44, badges = size >= 34, className = '', onClick }: { id: string; size?: number; badges?: boolean; className?: string; onClick?: () => void }) {
  const tRanger = useTRanger()
  const { book, face } = useCardData(id)
  const grade = book?.grade ?? 0
  const evo = book?.evolution ?? evoOf(id)
  const fk = frameOf(grade, evo)
  const el = (book?.element ?? '').toLowerCase()
  const hasEl = ELEMENTS.has(el)
  const f = size * 0.07, r = size * 0.14
  const stars = starSrc(grade, evo)
  const name = tRanger(id, id)
  return (
    <span title={`${name}${grade ? ` · ${grade}★` : ''}`} role={onClick ? 'button' : 'img'} aria-label={name}
      tabIndex={onClick ? 0 : undefined}
      // อยู่ในปุ่ม/ลิงก์อื่นได้ → กันคลิกทะลุไปพับการ์ด/เปลี่ยนหน้า
      onClick={onClick ? ev => { ev.preventDefault(); ev.stopPropagation(); onClick() } : undefined}
      onKeyDown={onClick ? ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); onClick() } } : undefined}
      className={`relative inline-block shrink-0 align-middle ${onClick ? 'cursor-pointer transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300' : ''} ${className}`}
      style={{ width: size, height: size, padding: f, borderRadius: r, background: THEME[fk].frame, marginTop: stars ? size * 0.06 : 0,
        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.45), 0 2px 5px rgba(0,0,0,0.45)' }}>
      <span className="relative block h-full w-full overflow-hidden"
        style={{ borderRadius: r - f, background: hasEl ? `url(/tierlist/bg-${el}.png) center / 108% 108% no-repeat` : `${SHEEN}, ${THEME[fk].dark}`,
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.35)' }}>
        {hasEl && <span aria-hidden className="pointer-events-none absolute inset-0 bg-[#160d2a]" />}
        {/* ยังไม่รู้ตำแหน่งหน้า → ยังไม่โชว์รูป (กันภาพเต็มตัวแวบก่อนซูมหน้า) */}
        {face !== undefined && <FaceImg key={id} id={id} face={face} />}
      </span>
      {badges && hasEl && <img src={`/tierlist/el-${el}.png`} alt="" className="pointer-events-none absolute bottom-0 left-0 h-[31%] w-[31%]" style={{ filter: BADGE_SHADOW }} />}
      {badges && book?.type && TYPE_IMG[book.type] && <img src={TYPE_IMG[book.type]} alt="" className="pointer-events-none absolute bottom-0 right-0 h-[27%] w-[27%]" style={{ filter: BADGE_SHADOW }} />}
      {stars && <img src={stars} alt="" className="pointer-events-none absolute left-[8%] h-auto w-[84%]" style={{ top: size * -0.06, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))' }} />}
    </span>
  )
}

// ── ผู้พิทักษ์ / บอส / ศัตรู: รูปวงกลม (แบบหน้า /guild-raid?tab=event) ──
/** g129-guardian3 → ผู้พิทักษ์ · ดาว = ตัวเลขท้ายรหัส (ไม่มี = 1) */
export const isGuardian = (id: string) => /^g\d{3}-/.test(id)
export const guardianStar = (id: string) => {
  const m = id.match(/^g\d{3}-[a-z]*?(\d+)$/)
  return m ? Number(m[1]) || 1 : 1
}

/**
 * รูปวงกลม — บอสอีเว้นท์เหรด (g101–g1NN) ใช้รูปวงกลมของเกม (event_guild_raid_collabo · battle_img_guardianNNN)
 * ตัวอื่น/ยังไม่มีในไฟล์นั้น = ครอปช่วงหัวจากรูปตัวละคร (-thum) ใส่กรอบวงกลม
 */
export function RoundFace({ id, size = 44, tone = 'guardian', className = '', title }: {
  id: string; size?: number; tone?: 'guardian' | 'enemy'; className?: string; title?: string
}) {
  const collab = id.match(/^g(1\d\d)-/)
  const art = useIconUrl(collab ? { atlas: 'grcollabo', frame: `battle_img_guardian${collab[1]}.png` } : null)
  const [bad, setBad] = useState(false)
  // จุดกลางหน้า (ranger-faces มีทั้งบอส/ศัตรู/ผู้พิทักษ์ส่วนใหญ่) → ซูมหน้าแบบเดียวกับการ์ดเรนเจอร์
  const [face, setFace] = useState<Face | null | undefined>(() => (faceCache ? faceCache[id] ?? null : undefined))
  useEffect(() => { let a = true; loadFaces().then(m => { faceCache = m; if (a) setFace(m[id] ?? null) }); return () => { a = false } }, [id])
  const ring = tone === 'guardian' ? 'ring-amber-300/70' : 'ring-rose-400/60'
  const star = isGuardian(id) ? guardianStar(id) : 0
  return (
    <span className={`relative inline-flex shrink-0 flex-col items-center ${className}`} style={{ width: size }} title={title}>
      <span className={`relative block overflow-hidden rounded-full bg-gradient-to-b from-[#3b2d5c] to-[#17122a] ring-2 ${ring}`}
        style={{ width: size, height: size }}>
        {art
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={art} alt="" draggable={false} className="h-full w-full object-cover" />
          : face ? <FaceImg id={id} face={face} />
          : face === undefined ? null
          : bad
            ? <span className="material-icons-round absolute inset-0 m-auto h-fit w-fit text-white/30" style={{ fontSize: size * 0.5 }}>{tone === 'guardian' ? 'shield' : 'pest_control'}</span>
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={`${LERICO_ORIGIN}/res/${id}/${id}-thum.png`} alt="" draggable={false} loading="lazy" onError={() => setBad(true)}
                className="absolute left-1/2 top-0 h-[190%] w-auto max-w-none -translate-x-1/2 object-contain" style={{ top: '-4%' }} />}
      </span>
      {star > 0 && size >= 34 && (
        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-1 text-[9.5px] font-bold leading-[14px] text-amber-200 ring-1 ring-amber-300/40">★{star}</span>
      )}
    </span>
  )
}
