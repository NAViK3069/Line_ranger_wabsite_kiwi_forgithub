'use client'

// ====================================================
// การ์ดอัพเกรดหนึ่งหมวด — ตามแบบ upgrade.psd (ผืน 423×521 px · รูปทุกชิ้นขนาดจริงของ atlas)
//   แผ่นไม้ (pattern up / mid ×5 / bottom) · ป้ายระดับมุมซ้ายบน · ชื่อหมวดเป็นภาพตัวหนังสือของเกม (ml_upgrade_main_*)
//   แถว 1 = เลเวลตอนนี้ · ˅ · แถว 2 = เลเวลเป้าหมาย  ( <  −  [ป้าย Lv. 99]  +  > : < > เปลี่ยนระดับ · − + ทีละเลเวล )
//   ไอคอนหมวดบนชั้นวาง + แสงของระดับ · กล่องค่าสถานะ (ตอนนี้ → หลังอัพ) · แถบเหรียญที่ต้องใช้
//   ทุกตำแหน่งเป็นพิกเซลของ PSD แปลงเป็น cqw (การ์ดย่อ/ขยายตามความกว้างทั้งใบ)
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TIcon } from '@/lib/infinityTower'
import type { MachineUpgradeData, MuCat, MuTierKey } from '@/lib/machineUpgrade'
import { SFX, useSound } from '@/contexts/SoundContext'
import { GameIcon, langAtlas, useIconUrl } from '../infinity-tower/atlas'
import { IMG_LANG } from '@/i18n/langs'
import { fmt, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { catIcon, catName, costBetween, fmtVal, join, lvLabel, PER, split, TIER_ORDER, TIER_STYLE, TYPE_OF, UI, useWoodStrip, valAt } from './MuParts'
import { tr } from '@/i18n/ui'

const CW = 423, CH = 521
/** พิกเซล PSD → หน่วยของการ์ด */
const u = (n: number) => `${(n * 100 / CW).toFixed(3)}cqw`
const at = (x: number, y: number, w: number, h: number): React.CSSProperties => ({ position: 'absolute', left: u(x), top: u(y), width: u(w), height: u(h) })

/** ภาพชื่อหมวด ml_upgrade_main_<ชื่อ>_<ภาษา>.png + ขนาดจริงของแต่ละภาษา [กว้าง, สูง] */
/** ko ไม่มีภาพของภาษานี้ → ใช้ภาพ/ขนาดของ en (GameIcon ถอยไป _en เอง) */
const TITLE: Record<string, { f: string; th: [number, number]; en: [number, number]; ja: [number, number]; tw: [number, number] }> = {
  ENRG_PRDN: { f: 'productionrate', th: [148, 76], en: [266, 32], ja: [132, 36], tw: [152, 44] },
  ENRG_LMT: { f: 'maxlimit', th: [154, 82], en: [170, 34], ja: [110, 36], tw: [154, 44] },
  ATCK: { f: 'damagepower', th: [258, 46], en: [248, 36], ja: [218, 36], tw: [154, 44] },
  HP: { f: 'tower', th: [152, 78], en: [166, 36], ja: [158, 36], tw: [154, 44] },
  ACQS_ENRG: { f: 'mineralgained', th: [248, 54], en: [262, 36], ja: [226, 36], tw: [192, 44] },
  CHRG: { f: 'rechargetime', th: [236, 42], en: [246, 36], ja: [194, 38], tw: [152, 42] },
  UNIT_ATCK: { f: 'rangersatk', th: [206, 78], en: [236, 38], ja: [260, 36], tw: [258, 40] },
  UNIT_HP: { f: 'rangershp', th: [206, 78], en: [210, 38], ja: [238, 36], tw: [226, 38] },
  DD_STR: { f: 'strength', th: [82, 44], en: [240, 34], ja: [128, 36], tw: [116, 42] },
  IC_AGI: { f: 'agility', th: [190, 44], en: [208, 34], ja: [156, 36], tw: [118, 44] },
  IMD_INT: { f: 'intelligence', th: [136, 42], en: [282, 34], ja: [156, 36], tw: [118, 42] },
  LCKY_CHANCE: { f: 'luckychance', th: [172, 60], en: [220, 36], ja: [256, 36], tw: [156, 44] },
  LCKY_SALLY1: { f: 'luckymissile1', th: [212, 60], en: [242, 36], ja: [274, 36], tw: [172, 44] },
  LCKY_SALLY2: { f: 'luckymissile2', th: [216, 60], en: [246, 36], ja: [278, 36], tw: [180, 44] },
  LCKY_SALLY3: { f: 'luckymissile3', th: [214, 60], en: [244, 36], ja: [276, 36], tw: [180, 44] },
  TWR_RESIST: { f: 'towerdamagere', th: [252, 68], en: [232, 62], ja: [182, 66], tw: [226, 44] },
  SCND_LCKY_CHANCE: { f: 'doubleluckyc', th: [164, 82], en: [214, 62], ja: [238, 68], tw: [228, 44] },
}
const BADGE: Record<MuTierKey, string | null> = { N: null, M: 'master', S: 'super', U: 'ultra', L: 'legend', SL: 'superlegend' }
export const badge = (k: MuTierKey): TIcon | null => (BADGE[k] ? { atlas: 'mucom', frame: `level_badge_${BADGE[k]}.png` } : null)
const SHELF: TIcon = { atlas: 'upg', frame: 'upgrade_main_unit_shelf.png' }
const SHELF_C: TIcon = { atlas: 'upg', frame: 'upgrade_main_unit_shelf_center.png' }
const INFO: TIcon = { atlas: 'upg', frame: 'upgrade_unit_info.png' }
const ROCK: TIcon = { atlas: 'upg', frame: 'upgrade_main_rock.png' }
/** ปุ่มเหลืองของเกม com_btn_yellow03.png (46×54) — ยืดแบบ 9 ช่องที่เส้น x=29 · y=33 */
const BTN: TIcon = { atlas: 'mucom', frame: 'com_btn_yellow03.png' }
/**
 * พื้นปุ่ม 48×45 = ภาพปุ่มเหลืองตัดเป็น 9 ช่อง (บน 33 · ขวา 16 · ล่าง 20 · ซ้าย 29) วาดลง canvas ครั้งเดียวเป็นภาพเดียว
 *   (border-image ของเบราว์เซอร์วาด 9 ชิ้นแยกกัน → เห็นรอยตัดตอนย่อ) · ปุ่มเตี้ยกว่าภาพ → ย่อมุม ×45/54
 */
const BK = 45 / 54
let facePromise: Promise<string | null> | null = null
function useBtnFace() {
  const src = useIconUrl(BTN)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!src) return
    let live = true
    facePromise ??= new Promise<string | null>(res => {
      const im = new Image()
      im.onload = () => {
        const S = 4, W = 48 * S, H = 45 * S
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const g = cv.getContext('2d')
        if (!g) return res(null)
        g.imageSmoothingQuality = 'high'
        const sx = [0, 29, 30, 46], sy = [0, 33, 34, 54]
        const dx = [0, Math.round(29 * BK * S), W - Math.round(16 * BK * S), W]
        const dy = [0, Math.round(33 * BK * S), H - Math.round(20 * BK * S), H]
        // วาดจากกลางออกนอก + ชิ้นกลางเกยขอบ 1px → ไม่มีช่องโปร่งระหว่างชิ้น
        for (const [i, j] of [[1, 1], [1, 0], [1, 2], [0, 1], [2, 1], [0, 0], [2, 0], [0, 2], [2, 2]]) {
          const ox = i === 1 ? 1 : 0, oy = j === 1 ? 1 : 0
          g.drawImage(im, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i] - ox, dy[j] - oy, dx[i + 1] - dx[i] + ox * 2, dy[j + 1] - dy[j] + oy * 2)
        }
        res(cv.toDataURL('image/png'))
      }
      im.onerror = () => res(null)
      im.src = src
    })
    facePromise.then(u => { if (live) setUrl(u) })
    return () => { live = false }
  }, [src])
  return url
}
const btnStyle = (url: string | null): React.CSSProperties => (url ? {
  backgroundImage: `url(${url})`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat',
  paddingBottom: u(6),
} : {})

/** เหรียญ: เต็มจำนวนถึง 8 หลัก (99,999,999) · ตั้งแต่ 100 ล้านขึ้นไปเป็นหลักพัน + k (100,000k … 9,999,999k) */
const coinText = (n: number) => (n >= 1e8 ? `${fmt(Math.round(n / 1000))}k` : fmt(n))
/** ขนาดตัวอักษร (px ของ PSD) ให้พอดีช่องกว้าง wPx — LineBold ตัวเลข/จุลภาค กว้างเฉลี่ย ≈ 0.57em */
const fitPx = (s: string, maxPx: number, wPx: number) => Math.min(maxPx, wPx / (Math.max(1, s.length) * 0.57))

/**
 * ข้อความวางตามพิกัด PSD ให้ "ตัวหนังสือจริง" อยู่กึ่งกลางที่ cy
 *   LineBold: ascent 0.78em · ตัวเลข/ตัวใหญ่สูง 0.74em → line-height 1 แล้วกึ่งกลางหมึกอยู่ที่ 0.415em จากขอบบน
 *   (จัดด้วย flex items-center ตัวเลขจะลอยสูงไป ~0.085em เพราะฟอนต์เผื่อที่ไว้ให้สระ/วรรณยุกต์ไทยด้านบน)
 *   x = ชิดซ้ายที่ x · cx = กึ่งกลางที่ cx
 */
function Txt({ x, cx, cy, size, className = '', children }: { x?: number; cx?: number; cy: number; size: number; className?: string; children: React.ReactNode }) {
  return (
    <span className={`pointer-events-none absolute whitespace-nowrap font-[family-name:var(--font-line)] tabular-nums ${className}`}
      style={{ left: u(cx ?? x ?? 0), top: u(cy - 0.415 * size), fontSize: u(size), lineHeight: 1, transform: cx != null ? 'translateX(-50%)' : undefined }}>
      {children}
    </span>
  )
}

export interface CardRow { c: MuCat; cur: number; cap: number; locked: boolean; tgt: number; cost: number }

export function UpgradeCard({ r, d, lang, T, onCur, onTgt }: {
  r: CardRow; d: MachineUpgradeData; lang: L; T: Tfn; onCur: (lv: number) => void; onTgt: (lv: number) => void
}) {
  const { play } = useSound()
  const { c, cur, cap, locked, tgt, cost } = r
  const [info, setInfo] = useState(false)
  const curTier = TIER_ORDER[split(cur)[0]]
  const st = TIER_STYLE[curTier]
  const tt = TITLE[c.t]
  const il = IMG_LANG[lang] === 'ko' ? 'en' : IMG_LANG[lang]
  const title = tt ? ([tt.f, ...tt[il]] as const) : null
  // ชื่อสองบรรทัดสูงเกินพื้นที่ → ย่อให้สูงไม่เกิน 64px · กว้างไม่เกิน 250px (ไม่ทับป้ายระดับ/ปุ่ม i)
  const ts = title ? Math.min(1, 64 / title[2], 250 / title[1]) : 1
  const before = valAt(c, cur), after = valAt(c, tgt)
  const isMax = cur >= c.max
  const note = c.t === 'LCKY_SALLY2' && d.factors.heal != null
    ? T(`ฟื้นฟู HP พรรคพวก (อัตรา ${d.factors.heal * 100}%)`, `Heals allies (rate ${d.factors.heal * 100}%)`)
    : c.t === 'LCKY_SALLY3' && d.factors.drain != null
      ? T(`ลดแร่ของศัตรู (อัตรา ${d.factors.drain * 100}%)`, `Drains enemy minerals (rate ${d.factors.drain * 100}%)`)
      : null

  const costStr = locked ? '' : cost > 0 ? coinText(cost) : '0'
  return (
    <section aria-label={catName(c, lang)} className="relative w-full select-none [container-type:inline-size]" style={{ aspectRatio: `${CW} / ${CH}` }}>
      {/* แผ่นไม้ + ชั้นวาง (ภาพเดียว ไม่มีรอยต่อ) */}
      <CardBase />
      {/* อัพเต็มแล้ว: ริบบิ้น "ระดับสูงสุด เสร็จ" ของเกม (PSD 70,374 · 302×142) อยู่บนชั้นวาง ใต้แสง/ไอคอน · แทนแถบเหรียญ */}
      {isMax && !locked && (
        <span style={at(70, 374, 302, 142)} className="pointer-events-none">
          <GameIcon icon={{ atlas: langAtlas('upgmax', lang), frame: `ml_upgrade_unit_maxlevel_${IMG_LANG[lang]}.png` }} alt={T('ระดับสูงสุด เสร็จ', 'Max level complete')} className="h-full w-full" />
        </span>
      )}
      {/* แสงของระดับ + ไอคอนหมวด */}
      {st.light && !locked && <span style={at(0, 193, 244, 236)} className="pointer-events-none"><GameIcon icon={st.light} className="h-full w-full" /></span>}
      <span style={at(26, 236, 178, 164)} className="flex items-end justify-center">
        <GameIcon icon={catIcon(c, Math.max(cur, 1))} className={`h-full w-full ${locked ? 'grayscale opacity-60' : ''}`} />
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {TYPE_OF[c.t] && <img src={TYPE_OF[c.t]} alt="" style={at(160, 244, 36, 36)} />}

      {/* ป้ายระดับปัจจุบัน + ชื่อหมวด */}
      {badge(curTier) && <span style={at(59, 1, 46, 54)}><GameIcon icon={badge(curTier)} className="h-full w-full" /></span>}
      {title
        ? <span style={at(232 - (title[1] * ts) / 2, 8 + (64 - title[2] * ts) / 2, title[1] * ts, title[2] * ts)}>
            <GameIcon icon={{ atlas: langAtlas('upgml', lang), frame: `ml_upgrade_main_${title[0]}_${il}.png` }} alt={catName(c, lang)} className="h-full w-full" />
          </span>
        : <span style={{ ...at(110, 14, 250, 50), fontSize: u(30) }} className="flex items-center justify-center text-center font-[family-name:var(--font-line)] leading-none text-[#ffe066]">{catName(c, lang)}</span>}
      <button type="button" onClick={() => { play(info ? SFX.close : SFX.open); setInfo(v => !v) }} aria-expanded={info}
        aria-label={T(`รายละเอียด ${catName(c, lang)}`, `About ${catName(c, lang)}`)} style={at(360, 14, 44, 44)} className="rounded-full transition-transform active:scale-90 hover:brightness-110">
        <GameIcon icon={INFO} className="h-full w-full" />
      </button>

      {/* เลเวลตอนนี้ ˅ เป้าหมาย */}
      {locked ? (
        <div style={at(45, 80, 354, 127)} className="flex flex-col items-center justify-center gap-[1cqw] rounded-[1.6cqw] bg-black/30 text-center font-[family-name:var(--font-line)] text-white">
          <span className="material-icons-round" style={{ fontSize: u(46) }}>lock</span>
          <span style={{ fontSize: u(26) }}>{T(`ปลดล็อกเมื่อผู้เล่นถึง ${lvLabel(c.start)}`, `Unlocks at player ${lvLabel(c.start)}`)}</span>
        </div>
      ) : (
        <>
          <LevelRow y={80} value={cur} min={c.start} max={c.max} onChange={onCur} label={T('เลเวลตอนนี้', 'Current level')} lang={lang} />
          <svg aria-hidden viewBox="0 0 33 20" style={at(205, 134, 33, 20)}><polyline points="3,3 16.5,16 30,3" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <LevelRow y={162} value={tgt} min={cur} max={Math.max(cur, cap)} onChange={onTgt} label={T('เลเวลเป้าหมาย', 'Target level')} lang={lang} />
        </>
      )}

      {/* ค่าสถานะ: ตอนนี้ → หลังอัพ (กล่อง 218,234 · 178×134 · ชิดซ้ายเว้น 16px) */}
      <div style={at(218, 234, 178, 134)} className="rounded-[4.5cqw] bg-black/30" />
      {before != null ? (() => {
        const a = fmtVal(c, before), b = after != null ? fmtVal(c, after) : '—'
        const vs = Math.min(fitPx(a, 27, 146), fitPx(b, 27, 146))
        return <>
          <Txt x={234} cy={259} size={16} className="text-white/65">{T('ตอนนี้', 'Now')}</Txt>
          <Txt x={234} cy={283} size={vs} className="text-white">{a}</Txt>
          <Txt x={234} cy={318} size={16} className="text-white/65">{T('หลังอัพ', 'After')}</Txt>
          <Txt x={234} cy={342} size={vs} className={after !== before ? 'text-[#8dffa0]' : 'text-white'}>{b}</Txt>
        </>
      })() : <>
        <Txt cx={307} cy={286} size={18} className="text-white/65">{T('เริ่มที่', 'Starts at')}</Txt>
        <Txt cx={307} cy={316} size={fitPx(fmtVal(c, c.val[0]), 27, 146)} className="text-white">{fmtVal(c, c.val[0])}</Txt>
      </>}

      {/* เหรียญที่ต้องใช้ (อัพเต็มแล้วไม่แสดง — ใช้ริบบิ้นแทน) */}
      {!(isMax && !locked) && <>
      <div style={at(45, 419, 353, 74)} className="rounded-[4.5cqw] bg-black/30" title={cost > 0 ? `${fmt(cost)} ${T('เหรียญ', 'coins')}` : undefined} />
      {/* เหรียญในแบบขยายจาก 40 → 53px (GameIcon ไม่ขยายเกินขนาดจริงเอง → ใช้ cover ให้เต็มกล่อง) */}
      {locked
        // ยังล็อก: ใช้รูปกุญแจของเกม upgrade_main_rock.png (48×56) แทนเหรียญ · สูง 53 เท่าเหรียญ กึ่งกลางตำแหน่งเดียวกัน
        ? <span style={at(66, 430, 45, 53)}><GameIcon icon={ROCK} className="h-full w-full" /></span>
        : <span style={at(62, 431, 53, 53)}><GameIcon icon={UI.coin} fit="cover" className="h-full w-full" /></span>}
      {/* PSD: "9,999,999k" หมึก x130–346 · y441–475 → ตัวเลขสูง 29px = 39.5px · กึ่งกลางแถบ y456 */}
      {locked
        ? <Txt x={130} cy={457} size={30} className="text-white/85">{T(`เปิดที่ ${lvLabel(c.start)}`, `Opens at ${lvLabel(c.start)}`)}</Txt>
        : <Txt x={130} cy={456} size={fitPx(costStr, 39.5, 256)} className="text-white">{costStr}</Txt>}
      </>}

      {info && <CatInfo c={c} d={d} lang={lang} T={T} title={title} note={note} onClose={() => { play(SFX.close); setInfo(false) }} />}
    </section>
  )
}

/**
 * ลายไม้ upgrade_unit_pattern_mid.png (เฉพาะเนื้อไม้ ไม่เอาขอบข้าง) ต่อกัน 3 แผ่น (372×264) เป็นภาพเดียว — ใช้เป็นพื้นหัวหน้าต่างรายละเอียด
 *   ต่อบน canvas ครั้งเดียว: ไม่ใช้ background repeat (ย่อแล้วตกเศษพิกเซล → เห็นรอยต่อ)
 */

/**
 * หน้าต่างรายละเอียดของหมวด — มือถือเป็นแผ่นเลื่อนขึ้นจากล่าง · จอใหญ่อยู่กลางจอ (แบบ BoxModal ของ /rangers-pass)
 *   หัวเป็นแผ่นไม้ + ไอคอนหมวด + ภาพชื่อหมวดของเกม · เนื้อหา: หัวข้อ · คำอธิบาย · หมายเหตุ · ตัวเลขสรุป
 *   ใช้ portal ไปที่ body: การ์ดใช้ container-type (layout containment) → position:fixed ข้างในจะติดอยู่ในการ์ด
 */
function CatInfo({ c, d, lang, T, title, note, onClose }: {
  c: MuCat; d: MachineUpgradeData; lang: L; T: Tfn; title: readonly [string, number, number] | null; note: string | null; onClose: () => void
}) {
  const wood = useWoodStrip()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    // ล็อกการเลื่อนหน้า + เติมช่องว่างแทนแถบเลื่อนที่หายไป (ไม่งั้นหน้ากว้างขึ้น ~15px แล้วเนื้อหาข้างหลังขยับ)
    const b = document.body, prev = { o: b.style.overflow, p: b.style.paddingRight }
    const gap = window.innerWidth - document.documentElement.clientWidth
    b.style.overflow = 'hidden'
    if (gap > 0) b.style.paddingRight = `${(parseFloat(getComputedStyle(b).paddingRight) || 0) + gap}px`
    return () => { window.removeEventListener('keydown', onKey); b.style.overflow = prev.o; b.style.paddingRight = prev.p }
  }, [onClose])
  const startTier = TIER_ORDER[split(Math.max(1, c.start))[0]]
  const maxTier = TIER_ORDER[split(c.max)[0]]
  const light = TIER_STYLE[maxTier].light
  const total = costBetween(c, c.start, c.max)
  const th = title ? Math.min(46, title[2], (230 / title[1]) * title[2]) : 0
  const tiles: { k: string; label: string; value: string; badge?: MuTierKey; accent?: boolean }[] = [
    { k: 'open', label: T('เปิดให้อัพที่', 'Opens at'), value: c.start <= 1 ? T('เริ่มเกม', 'Start') : lvLabel(c.start), badge: c.start <= 1 ? undefined : startTier },
    { k: 'max', label: T('เลเวลสูงสุด', 'Max level'), value: lvLabel(c.max), badge: maxTier },
    { k: 'v0', label: T(`ค่าเริ่มต้น (${lvLabel(Math.max(1, c.start))})`, `Start (${lvLabel(Math.max(1, c.start))})`), value: fmtVal(c, c.val[0]) },
    { k: 'v1', label: T(`ค่าสูงสุด (${lvLabel(c.max)})`, `Max (${lvLabel(c.max)})`), value: fmtVal(c, c.val[c.val.length - 1]), accent: true },
  ]
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={catName(c, lang)}>
      <div className="relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[22px] bg-[#1d140c] shadow-[0_20px_60px_rgba(0,0,0,0.6)] ring-1 ring-black/60 sm:max-w-[440px] sm:rounded-[22px]"
        onClick={e => e.stopPropagation()}>
        {/* หัว: แผ่นไม้ */}
        <div className="relative shrink-0 px-4 pb-3.5 pt-4"
          style={wood ? { backgroundImage: `url(${wood})`, backgroundSize: '100% auto', backgroundPosition: 'top', backgroundRepeat: 'no-repeat', backgroundColor: '#8a5a2e' } : { backgroundColor: '#8a5a2e' }}>
          <div className="flex items-center gap-3 pr-10">
            <span className="relative flex h-[76px] w-[82px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#2b1708]/75 shadow-[inset_0_2px_8px_rgba(0,0,0,0.55)] ring-1 ring-black/40">
              {light && <GameIcon icon={light} className="pointer-events-none absolute inset-[-18px] h-[112px] w-[118px] opacity-70" />}
              <GameIcon icon={catIcon(c)} className="relative h-[68px] w-[74px] drop-shadow-[0_3px_3px_rgba(0,0,0,0.6)]" />
            </span>
            <div className="min-w-0 flex-1">
              {title && (
                <span className="block" style={{ height: th, width: (title[1] * th) / title[2] }}>
                  <GameIcon icon={{ atlas: langAtlas('upgml', lang), frame: `ml_upgrade_main_${title[0]}_${IMG_LANG[lang] === 'ko' ? 'en' : IMG_LANG[lang]}.png` }} alt={catName(c, lang)} className="h-full w-full" />
                </span>
              )}
              <p className={`${title ? 'sr-only' : ''} font-[family-name:var(--font-line)] text-[20px] leading-tight text-[#ffe066] [text-shadow:0_2px_0_#5a2d00]`}>{catName(c, lang)}</p>
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-black/35 py-0.5 pl-1 pr-2.5 text-[12px] font-semibold text-amber-50 ring-1 ring-black/20">
                {badge(maxTier) && <GameIcon icon={badge(maxTier)} className="h-[22px] w-[19px]" />}
                {c.start <= 1 ? T('เริ่มเกม', 'Start') : lvLabel(c.start)} – {lvLabel(c.max)}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={T('ปิด', 'Close')}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white ring-1 ring-black/30 transition hover:bg-black/55 active:scale-95">
            <span className="material-icons-round text-[22px]">close</span>
          </button>
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-black/30" />
        </div>

        {/* เนื้อหา */}
        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(20px,env(safe-area-inset-bottom))]">
          <section>
            <h3 className="font-[family-name:var(--font-line)] text-[16px] leading-snug text-amber-200">{tx(c.title, lang)}</h3>
            <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-[1.75] text-[#e8dccb]">{tx(c.desc, lang)}</p>
          </section>
          {note && (
            <p className="flex items-start gap-2 rounded-xl bg-emerald-400/10 px-3 py-2.5 text-[13px] leading-snug text-emerald-100 ring-1 ring-emerald-300/25">
              <span className="material-icons-round mt-px text-[18px] text-emerald-300">info</span>{note}
            </p>
          )}
          <ul className="grid grid-cols-2 gap-2">
            {tiles.map(x => (
              <li key={x.k} className="flex min-w-0 flex-col justify-center rounded-xl bg-black/30 px-3 py-2.5 ring-1 ring-white/[0.06]">
                <span className="truncate text-[11.5px] text-amber-100/60">{x.label}</span>
                <span className={`mt-0.5 flex items-center gap-1.5 truncate font-[family-name:var(--font-line)] text-[18px] leading-tight tabular-nums ${x.accent ? 'text-[#8dffa0]' : 'text-white'}`}>
                  {x.badge && badge(x.badge) && <GameIcon icon={badge(x.badge)} className="h-[24px] w-[21px]" />}{x.value}
                </span>
              </li>
            ))}
            <li className="col-span-2 flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2.5 ring-1 ring-white/[0.06]">
              <GameIcon icon={UI.coin} fit="cover" className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11.5px] text-amber-100/60">{T(`เหรียญอัพตั้งแต่ ${c.start <= 1 ? 'เริ่ม' : lvLabel(c.start)} จนเต็ม ${lvLabel(c.max)}`, `Coins from ${c.start <= 1 ? 'start' : lvLabel(c.start)} to ${lvLabel(c.max)}`)}</span>
                <span className="block truncate font-[family-name:var(--font-line)] text-[19px] leading-tight text-white tabular-nums">
                  {fmt(total)} <span className="text-[13px] text-amber-100/55">({short(total)})</span>
                </span>
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * พื้นการ์ด = แผ่นไม้ + ชั้นวาง วาดรวมเป็นภาพเดียวบน canvas ขนาด PSD (423×521) ครั้งเดียวแล้วใช้ซ้ำทุกใบ
 *   ถ้าวางทีละชิ้นด้วย cqw แต่ละชิ้นจะตกเศษพิกเซลไม่เท่ากัน → เห็นรอยต่อเป็นเส้นบางๆ ตามขนาดจอ
 *   ลำดับชั้นตาม PSD: ลายกลาง ×5 → ชั้นวางซ้าย → ชั้นวางกลาง → ท้าย → หัว → ชั้นวางขวา (กลับด้าน)
 */
let basePromise: Promise<string | null> | null = null
function buildBase(urls: { up: string; mid: string; bottom: string; shelf: string; shelfC: string }): Promise<string | null> {
  const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src })
  return Promise.all([load(urls.up), load(urls.mid), load(urls.bottom), load(urls.shelf), load(urls.shelfC)]).then(([up, mid, bottom, shelf, shelfC]) => {
    const S = 2   // วาด 2 เท่า → จอความละเอียดสูงไม่เบลอตอนย่อ
    const cv = document.createElement('canvas')
    cv.width = CW * S; cv.height = CH * S
    const g = cv.getContext('2d')
    if (!g) return null
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
    g.scale(S, S)
    for (let i = 0; i < 5; i++) g.drawImage(mid, 23, 34 + i * 88, 396, 88)
    g.drawImage(shelf, 16, 374, 190, 38)
    g.drawImage(shelfC, 206, 374, 30, 38)
    g.drawImage(bottom, 23, 473, 396, 48)
    g.drawImage(up, 23, -2, 396, 36)
    g.save(); g.translate(426, 374); g.scale(-1, 1); g.drawImage(shelf, 0, 0, 190, 38); g.restore()
    return cv.toDataURL('image/png')
  }).catch(() => null)
}

function CardBase() {
  const up = useIconUrl(UI.woodUp), mid = useIconUrl(UI.woodMid), bottom = useIconUrl(UI.woodBottom)
  const shelf = useIconUrl(SHELF), shelfC = useIconUrl(SHELF_C)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!up || !mid || !bottom || !shelf || !shelfC) return
    let live = true
    basePromise ??= buildBase({ up, mid, bottom, shelf, shelfC })
    basePromise.then(u => { if (live) setUrl(u) })
    return () => { live = false }
  }, [up, mid, bottom, shelf, shelfC])
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full" />
    : <span style={at(23, 0, 396, 521)} className="rounded-[5cqw] bg-[#8a5a2e]" />
}

/** ขนาดตัวเลขเลเวลในช่อง (PSD ใช้ 34px — ผู้ใช้ขอให้เล็กลง) */
const LV_PX = 27

/** แถวเลือกเลเวล: < − [ป้ายระดับ Lv. N] + > · กดค้าง − / + เพื่อเลื่อนต่อเนื่อง · แตะตัวเลขเพื่อพิมพ์ */
function LevelRow({ y, value, min, max, onChange, label, lang }: {
  y: number; value: number; min: number; max: number; onChange: (lv: number) => void; label: string; lang: L
}) {
  const [t, w] = split(value)
  const k = TIER_ORDER[t]
  const clamp = (lv: number) => Math.max(min, Math.min(max, lv))
  const valRef = useRef(value)
  valRef.current = value
  const go = (lv: number) => { const v = clamp(lv); if (v !== valRef.current) onChange(v) }
  const tierStep = (dir: 1 | -1) => go(join(Math.max(0, Math.min(5, t + dir)), w))
  const [text, setText] = useState<string | null>(null)
  const hold = useHold()
  const btnUrl = useBtnFace()
  const box = `flex items-center justify-center text-[#3a1c06] transition-[transform,filter] active:scale-95 hover:brightness-110 disabled:opacity-40 disabled:grayscale-[35%] disabled:active:scale-100 ${btnUrl ? '' : 'rounded-[1.65cqw] bg-[#ffd618]'}`
  const face = btnStyle(btnUrl)
  const tMin = split(min)[0], tMax = split(max)[0]
  return (
    <div role="group" aria-label={label}>
      <button type="button" style={{ ...at(45, y, 48, 45), ...face }} className={box} disabled={value <= min} onClick={() => (t > tMin ? tierStep(-1) : go(join(t, 1)))} aria-label={tr('ระดับก่อนหน้า (ระดับแรกแล้ว = เลเวล 1)', 'Previous tier (at lowest tier: level 1)')}><Chev dir={-1} /></button>
      <button type="button" style={{ ...at(96, y, 48, 45), ...face }} className={box} disabled={value <= min} {...hold(() => go(valRef.current - 1))} aria-label={tr('ลดเลเวล', 'Level down')}><Sign minus /></button>
      <div style={at(146, y, 151, 45)} className="rounded-[1.65cqw] bg-black/30" />
      {badge(k) && <span style={at(147, y, 46, 54)} className="pointer-events-none"><GameIcon icon={badge(k)} className="h-full w-full" /></span>}
      {/* PSD "Lv. 1": หมึกเริ่ม x197 (หลังป้าย) · สูง 25px = 34px · กึ่งกลางแถว · ไม่มีป้าย (ระดับปกติ) = กึ่งกลางช่อง */}
      <label className="absolute flex items-baseline whitespace-nowrap font-[family-name:var(--font-line)] text-white tabular-nums"
        style={{ left: u(k === 'N' ? 221.5 : 200), top: u(y + 22.5 - 0.415 * LV_PX), fontSize: u(LV_PX), lineHeight: 1, transform: k === 'N' ? 'translateX(-50%)' : undefined }}>
        <span>Lv.</span>
        <input type="text" inputMode="numeric" aria-label={`${label} (1–${PER})`} value={text ?? String(w)}
          onFocus={e => { setText(String(w)); e.target.select() }}
          onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 2); setText(v); const n = Number(v); if (v && n >= 1) go(join(t, Math.min(PER, n))) }}
          onBlur={() => setText(null)}
          style={{ width: `${Math.max(1, (text ?? String(w)).length) * 0.7}em`, marginLeft: '0.22em', lineHeight: 1, height: '1em' }}
          className="min-w-0 bg-transparent p-0 font-[inherit] text-white tabular-nums outline-none focus:underline decoration-amber-300 underline-offset-4" />
      </label>
      <button type="button" style={{ ...at(300, y, 48, 45), ...face }} className={box} disabled={value >= max} {...hold(() => go(valRef.current + 1))} aria-label={tr('เพิ่มเลเวล', 'Level up')}><Sign /></button>
      <button type="button" style={{ ...at(351, y, 48, 45), ...face }} className={box} disabled={value >= max} onClick={() => (t < tMax ? tierStep(1) : go(join(t, PER)))} aria-label={tr('ระดับถัดไป (ระดับสุดท้ายแล้ว = เลเวล 99)', 'Next tier (at highest tier: level 99)')}><Chev dir={1} /></button>
    </div>
  )
}

/** + / − ตามแบบ: '+' 17×17 · '-' 16×5 กึ่งกลางช่อง 48×45 (วาดเองให้กึ่งกลางพอดี ไม่ขึ้นกับเมตริกฟอนต์) */
function Sign({ minus }: { minus?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 17 17" style={{ width: u(17), height: u(17) }}>
      <rect x="0" y="6" width="17" height="5" rx="1.5" fill="currentColor" />
      {!minus && <rect x="6" y="0" width="5" height="17" rx="1.5" fill="currentColor" />}
    </svg>
  )
}

/** ลูกศร < > หนาแบบตัวอักษรในแบบ */
function Chev({ dir }: { dir: 1 | -1 }) {
  return (
    <svg aria-hidden viewBox="0 0 14 23" style={{ width: u(14), height: u(23) }}>
      <polyline points={dir < 0 ? '11.5,2.5 2.5,11.5 11.5,20.5' : '2.5,2.5 11.5,11.5 2.5,20.5'} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** กดครั้งเดียว = 1 ก้าว · กดค้าง 0.4 วิ = เลื่อนต่อเนื่อง (เร็วขึ้นเรื่อยๆ) */
export function useHold() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  useEffect(() => stop, [])
  return (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return
      fn()
      let delay = 380
      const tick = () => { fn(); delay = Math.max(40, delay * 0.82); timer.current = setTimeout(tick, delay) }
      timer.current = setTimeout(tick, delay)
    },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } },
  })
}
