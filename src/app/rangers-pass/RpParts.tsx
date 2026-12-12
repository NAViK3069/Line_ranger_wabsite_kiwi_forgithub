'use client'

// ====================================================
// ชิ้นส่วนของหน้า /rangers-pass: ช่องรางวัล (กรอบช่องแบบในเกม) · ป๊อปอัปของในกล่อง · ตัวช่วยรวมรางวัล
//   รูปทั้งหมด: atlas ของเกม (rangerspass / common_popup_ui / mini_gacha — ของเราหรือ mirror) · ภาพเรนเจอร์/ป้อม/วัตถุดิบ = <img> ตรงจาก lerico
// ====================================================

import Link from 'next/link'
import { useEffect } from 'react'
import type { TIcon, TItem } from '@/lib/infinityTower'
import type { RangersPassData, RpBox, RpLevel, RpReward } from '@/lib/rangersPass'
import { GameIcon, useIconUrl } from '../infinity-tower/atlas'
import { fmt, ItemIcon, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { SFX, useSound } from '@/contexts/SoundContext'
import { towerThumb } from '../calendar/CalParts'
import { LOCALE } from '@/i18n/langs'
import { IMG_LANG } from '@/i18n/langs'

export const RP = {
  freeHi: { atlas: 'rpass', frame: 'rangerspass_pass_list_free_bg02.png' } as TIcon,
  paidHi: { atlas: 'rpass', frame: 'rangerspass_pass_list_rangers_bg02.png' } as TIcon,
  hex: { atlas: 'rpass', frame: 'rangerspass_pass_level_bg01.png' } as TIcon,
  hexOn: { atlas: 'rpass', frame: 'rangerspass_pass_level_bg02.png' } as TIcon,
  bar: { atlas: 'rpass', frame: 'rangerspass_pass_list_bar.png' } as TIcon,
  hexOff: { atlas: 'rpass', frame: 'rangerspass_pass_level_bg03.png' } as TIcon,
  ticketFree: { atlas: 'rpass', frame: 'rangerspass_pass_ticket_free.png' } as TIcon,
  ticketPaid: { atlas: 'rpass', frame: 'rangerspass_pass_ticket_rangers.png' } as TIcon,
  bonusBox: { atlas: 'rpass', frame: 'rangerspass_pass_bonusbox.png' } as TIcon,
  bg: { atlas: 'rpass', frame: 'rangerspass_main_bg.png' } as TIcon,
  deco: { atlas: 'rpass', frame: 'rangerspass_main_bg_deco01.png' } as TIcon,
  lock: { atlas: 'rpass16', frame: 'rangerspass_pass_list_lock02.png' } as TIcon,
  point: { atlas: 'popup', frame: 'pop_gift_icon_rangerspass.png' } as TIcon,
  labelFree: (lang: L): TIcon => ({ atlas: 'rpass', frame: `ml_rangerspass_pass_free_${IMG_LANG[lang]}.png` }),
  labelPaid: (lang: L): TIcon => ({ atlas: 'rpass', frame: `ml_rangerspass_pass_rangers_${IMG_LANG[lang]}.png` }),
  /** ริบบิ้นมุมซ้ายบน "EVENT / อีเว้นท์" (110×104) */
  eventBadge: (lang: L): TIcon => ({ atlas: 'rpass', frame: `ml_rangerspass_mission_event_badge_${IMG_LANG[lang]}.png` }),
}

/** เดือน YYYYMM → ข้อความ */
export const monthOf = (ym: string | null, lang: L, style: 'long' | 'short' = 'long') =>
  ym ? new Date(Number(ym.slice(0, 4)), Number(ym.slice(4)) - 1, 1).toLocaleDateString(lang === 'en' ? 'en-US' : LOCALE[lang], { month: style, year: 'numeric' }) : ''
export const calendarHref = (ym: string) => `/calendar?y=${ym.slice(0, 4)}&m=${Number(ym.slice(4))}`

/** ไอเทมนี้กดไปไหนได้ */
export function itemLink(it: TItem | undefined, data: RangersPassData): string | null {
  if (!it) return null
  if (it.type === 'EV_MTRL') return `/materials-book?m=${encodeURIComponent(it.code)}`
  if (it.type === 'T_SKIN') { const t = data.towers.find(x => x.id === it.code); return t ? calendarHref(t.ym) : null }
  return null
}

/** จำนวนแบบสั้นบนช่อง (500,000 → 500K) */
const cellCount = (n: number) => (n >= 10000 ? short(n) : fmt(n))

/**
 * ช่องรางวัล (รูปอย่างเดียว ไม่มีปุ่ม) — กรอบช่องของเกม: ฟรี = น้ำเงิน · พาส = ม่วง · ช่องเด่น (isOnHighlight) = ฟ้าอ่อน/เหลือง + เรืองแสง
 * จำนวนมุมขวาล่างแบบตัวเลขในเกม · size = ความกว้าง/สูง (px)
 */
export function RewardTile({ r, side, data, lang, size, lock }: { r: RpReward; side: 'f' | 'p'; data: RangersPassData; lang: L; size: number; lock?: boolean }) {
  const it = data.items[r.i]
  // แบบในเกม: ช่องฟรี = ฟ้าอ่อน · ช่องพาส = เหลือง · ช่องเด่น = แสงชมพู/ขาวในช่อง + ดาววิบวับ (bp_bg_shine)
  const frame = side === 'f' ? RP.freeHi : RP.paidHi
  const icon = Math.round(size * 0.74)
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px]" style={{ width: size, height: size }} title={tx(it?.name, lang)}>
      <GameIcon icon={frame} fit="cover" className="absolute inset-0 h-full w-full" />
      {r.h && <span aria-hidden className={`absolute inset-[3px] rounded-[8px] ${side === 'f' ? 'rp-hl-f' : 'rp-hl-p'}`} />}
      {it?.type === 'T_SKIN'
        ? <TowerFull id={it.code} w={Math.round(size * 0.86)} h={Math.round(size * 0.86)} />
        : <span className="relative flex" style={{ width: icon, height: icon }}><ItemIcon icon={it?.icon} alt="" className="h-full w-full drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]" /></span>}
      {r.h && <Sparkles />}
      {lock && <GameIcon icon={RP.lock} className="absolute right-[3px] top-[3px] h-[26%] w-[26%]" />}
      {r.n > 1 && (
        <span className="absolute inset-x-0 bottom-[2px] text-center font-[family-name:var(--font-line)] leading-none text-white tabular-nums [-webkit-text-stroke:3px_#1b1030] [paint-order:stroke_fill]"
          style={{ fontSize: Math.max(11, Math.round(size * 0.24)) }}>{cellCount(r.n)}</span>
      )}
    </span>
  )
}

/**
 * รูปป้อมต้นฉบับเต็มผืน (twrNN-thum.png 432×228 · ป้อมอยู่กลาง กว้างได้ถึง ~64% ของผืน) — ไม่ครอป ไม่มีขอบตัด
 * ขยายให้ตัวป้อมเต็มกล่อง w×h: ส่วนใสสองข้างล้นออกนอกกล่องได้ (มองไม่เห็น · ไม่รับคลิก)
 * spread = ความกว้างตัวป้อม (วัดจากกึ่งกลาง ×2) ÷ ความสูงรูป — วัดจากไฟล์จริง: ป้อมรางวัลพาส S36+ ≤ 1.29 · ป้อมเก่าสุด (twr12/26) 1.5
 */
export function TowerFull({ id, w, h, spread = 1.3 }: { id: string; w: number; h: number; spread?: number }) {
  const ih = Math.min(h, w / spread)
  return (
    <span className="relative inline-block shrink-0" style={{ width: w, height: h }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={towerThumb(id)} alt="" loading="lazy" draggable={false}
        className="pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]"
        style={{ height: ih, width: Math.round(ih * 432 / 228) }} />
    </span>
  )
}

/** ดาววิบวับบนช่องเด่น (วาดเอง — แบบ bp_bg_shine ของเกม: ดาว 4 แฉก + จุดแสง กะพริบสลับกัน) */
function Sparkles() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      <span className="rp-star" style={{ left: '14%', top: '16%', width: '42%', animationDelay: '0s' }} />
      <span className="rp-star" style={{ left: '66%', top: '52%', width: '34%', animationDelay: '-0.9s' }} />
      <span className="rp-star" style={{ left: '22%', top: '66%', width: '24%', animationDelay: '-1.6s' }} />
      <span className="rp-dot" style={{ left: '74%', top: '20%', animationDelay: '-0.4s' }} />
      <span className="rp-dot" style={{ left: '46%', top: '82%', animationDelay: '-1.2s' }} />
    </span>
  )
}

/** หลอดเลเวล = rangerspass_pass_list_bar.png (ชิ้นแนวตั้ง 6×22 ทุกคอลัมน์สีเหมือนกัน) ยืดตามแนวนอน แบบที่เกมทำ */
export function PassBar({ className = '', height }: { className?: string; height: number }) {
  const url = useIconUrl(RP.bar)
  return <span aria-hidden className={`absolute top-1/2 -translate-y-1/2 overflow-hidden ${className}`}
    style={{ height, backgroundImage: url ? `url(${url})` : undefined, backgroundSize: '100% 100%', backgroundColor: url ? undefined : '#8804e4' }} />
}

/**
 * หกเหลี่ยมเลเวล — size = ความกว้างตัวหกเหลี่ยม (bg01 58×54)
 * bg02 (เลเวลที่เลือก) กว้าง 72×66 เพราะมีออร่า แต่ตัวหกเหลี่ยมเท่า bg01 → วาดใหญ่กว่าตามสัดส่วนจริง ไม่บีบ
 * ตัวเลขอยู่กลางช่องในของหกเหลี่ยม (สูงกว่ากึ่งกลางรูปนิดหน่อย เพราะขอบล่างมีเงา)
 */
export function HexBadge({ n, on, size }: { n: number | string; on?: boolean; size: number }) {
  const k = size / 58
  const h = Math.round(54 * k)
  return (
    <span className="relative block shrink-0" style={{ width: size, height: h }}>
      {on
        ? <span className="absolute" style={{ left: -7 * k, top: -6 * k, width: 72 * k, height: 66 * k }}><GameIcon icon={RP.hexOn} className="h-full w-full" /></span>
        : <GameIcon icon={RP.hex} className="absolute inset-0 h-full w-full" />}
      <span className="absolute inset-x-0 flex items-center justify-center font-[family-name:var(--font-line)] leading-none text-white tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]"
        // ตัวหกเหลี่ยม (ไม่นับเงาล่าง) อยู่แถว y 1–51 จาก 54 → กึ่งกลาง y≈26 · ฟอนต์ LINE มีที่ว่างหัวมากกว่าท้าย → ดันลง 0.18em (วัดหมึกตัวเลขจริงให้ตรงกลางหกเหลี่ยม)
        style={{ top: 1 * k, height: 50 * k, fontSize: Math.round(size * (String(n).length > 2 ? 0.27 : 0.32)), paddingTop: '0.18em' }}>{n}</span>
    </span>
  )
}

/** แถวรางวัลในแผงรายละเอียด: ช่อง + ชื่อ + จำนวน + ปุ่ม (ดูของในกล่อง / สมุดวัตถุดิบ / ปฏิทิน) */
export function RewardRow({ r, side, data, lang, T, onBox }: { r: RpReward; side: 'f' | 'p'; data: RangersPassData; lang: L; T: Tfn; onBox: (code: string) => void }) {
  const it = data.items[r.i]
  const name = tx(it?.name, lang)
  const box = it?.type === 'MINI_GACHA' && data.boxes[it.code] ? it.code : null
  const href = itemLink(it, data)
  const btn = 'inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-2.5 text-[12px] font-semibold ring-1 transition-colors'
  return (
    <li className="flex items-center gap-2.5 rounded-xl bg-black/25 p-2 ring-1 ring-white/[0.06]">
      <RewardTile r={r} side={side} data={data} lang={lang} size={48} />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] leading-snug text-white line-clamp-2 [overflow-wrap:anywhere]">{name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-gray-400">
          <span className="font-[family-name:var(--font-line)] text-[13px] text-gray-100 tabular-nums">×{fmt(r.n)}</span>
          {r.h && <span className={`rounded px-1.5 text-[10.5px] font-bold leading-[18px] ${side === 'f' ? 'bg-sky-300/15 text-sky-100' : 'bg-yellow-300/15 text-yellow-100'}`}>{T('รางวัลเด่น', 'Featured')}</span>}
        </span>
      </span>
      {box && <button type="button" onClick={() => onBox(box)} className={`${btn} bg-fuchsia-500/15 text-fuchsia-50 ring-fuchsia-300/30 hover:bg-fuchsia-500/30`}>{T('ดูของ', 'Contents')}<span className="material-icons-round text-[16px]">chevron_right</span></button>}
      {href && <Link href={href} className={`${btn} bg-cyan-400/10 text-cyan-50 ring-cyan-300/25 hover:bg-cyan-400/25`}>{it?.type === 'T_SKIN' ? T('ปฏิทิน', 'Calendar') : T('รายละเอียด', 'Details')}<span className="material-icons-round text-[16px]">chevron_right</span></Link>}
    </li>
  )
}

/** ป๊อปอัปของในกล่อง (โอกาส % ต่อชิ้น · กล่องเลือก = เลือกเองได้ N อย่าง) */
export function BoxModal({ code, data, lang, T, onClose, old }: { code: string; data: RangersPassData; lang: L; T: Tfn; onClose: () => void; old: boolean }) {
  const { play } = useSound()
  const box: RpBox | undefined = data.boxes[code]
  const it = data.items[`MINI_GACHA:${code}`]
  useEffect(() => {
    play(SFX.open)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [play, onClose])
  if (!box) return null
  const close = () => { play(SFX.close); onClose() }
  const list = [...box.list].sort((a, b) => b.p - a.p)
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4" onClick={close} role="dialog" aria-modal="true" aria-label={tx(it?.name, lang)}>
      <div className="relative w-full sm:max-w-lg max-h-[86vh] overflow-hidden rounded-t-2xl sm:rounded-2xl border border-purple-300/25 bg-[#1a1036] shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 border-b border-white/10 px-3 py-2.5">
          <ItemIcon icon={code === data.bonus ? RP.bonusBox : it?.icon} alt="" className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="font-[family-name:var(--font-line)] text-[16px] leading-tight text-white">{tx(it?.name, lang) || code}</p>
            <p className="text-[12px] text-gray-300">
              {box.select
                ? T(`เลือกเองได้ ${box.pick} อย่าง จาก ${box.list.length} อย่าง`, `Choose ${box.pick} of ${box.list.length}`)
                : box.pick > 1 ? T(`สุ่มได้ ${box.pick} อย่าง จาก ${box.list.length} อย่าง`, `${box.pick} random picks of ${box.list.length}`)
                : T(`สุ่มได้ 1 อย่าง จาก ${box.list.length} อย่าง`, `1 random pick of ${box.list.length}`)}
            </p>
          </div>
          <button onClick={close} aria-label={T('ปิด', 'Close')} className="flex h-9 w-9 items-center justify-center rounded-full text-gray-300 hover:bg-white/10">
            <span className="material-icons-round">close</span>
          </button>
        </div>
        {old && <p className="mx-3 mt-2.5 rounded-lg bg-amber-400/10 px-3 py-1.5 text-[12px] text-amber-100 ring-1 ring-amber-300/20">{T('ของในกล่องเป็นชุดปัจจุบัน (ไฟล์เกมไม่เก็บของในกล่องของซีซั่นก่อน)', 'Contents are the current set (the game files do not keep older seasons\' box contents)')}</p>}
        <ul className="overflow-y-auto p-3 space-y-1.5">
          {list.map((e, i) => {
            const x = data.items[e.i]
            const href = itemLink(x, data)
            const name = tx(x?.name, lang)
            const body = (
              <>
                <ItemIcon icon={x?.icon} alt={name} className="h-10 w-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[13px] ${href ? 'text-cyan-100' : 'text-gray-100'}`}>{name}</span>
                  {!box.select && (
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-yellow-300" style={{ width: `${Math.min(100, e.p / Math.max(...list.map(z => z.p)) * 100)}%` }} />
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-[family-name:var(--font-line)] text-[14px] text-white tabular-nums">×{fmt(e.n)}</span>
                  {!box.select && <span className="block text-[11.5px] text-yellow-200 tabular-nums">{e.p}%</span>}
                </span>
              </>
            )
            return (
              <li key={i}>
                {href
                  ? <Link href={href} className="flex items-center gap-2.5 rounded-lg bg-black/25 p-1.5 ring-1 ring-white/[0.06] hover:bg-white/[0.06]">{body}</Link>
                  : <div className="flex items-center gap-2.5 rounded-lg bg-black/25 p-1.5 ring-1 ring-white/[0.06]">{body}</div>}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** ลำดับชนิดของในสรุป (ค่าเงิน → ตั๋ว → เรนเจอร์ → วัตถุดิบ → กล่อง → ป้อม) */
const TYPE_ORDER = ['GEM', 'COIN', 'VC_RUBY', 'RUBY', 'P_GACHA', 'HEART', 'SCND_HEART', 'UNIT', 'TALENT_PIECE', 'EV_MTRL', 'CRYSTAL3', 'EXP_BOOST', 'MINI_GACHA', 'T_SKIN']
export interface SumRow { i: string; f: number; p: number }
/** รวมรางวัลถึงเลเวล upto (ทั้งฟรีและพาส) ต่อไอเทม */
export function sumRewards(levels: RpLevel[], data: RangersPassData, upto = Infinity): SumRow[] {
  const m = new Map<string, SumRow>()
  for (const L of levels) {
    if (L.lv > upto) continue
    for (const [side, list] of [['f', L.f], ['p', L.p]] as const) for (const r of list) {
      const row = m.get(r.i) ?? { i: r.i, f: 0, p: 0 }
      row[side] += r.n
      m.set(r.i, row)
    }
  }
  const ord = (k: string) => { const t = data.items[k]?.type ?? ''; const i = TYPE_ORDER.indexOf(t); return i < 0 ? 99 : i }
  return [...m.values()].sort((a, b) => ord(a.i) - ord(b.i) || a.i.localeCompare(b.i))
}
