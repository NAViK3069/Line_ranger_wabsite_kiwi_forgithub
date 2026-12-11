'use client'

// ====================================================
// /calendar — ปฏิทินอีเว้นท์ Line Rangers รายเดือน
//   ข้อมูล: /api/calendar (src/lib/calendar.ts) — ไฟล์เดียวทั้งหมด (~80 KB)
//   ตาราง 12 เดือน (คอม 3 คอลัมน์ × 4 แถว · แท็บเล็ต 2 · มือถือ 1 คอลัมน์) → กดเดือน = หน้าต่างรายละเอียด (MonthDetail)
//   ทุกรายการมีป้ายความมั่นใจ: เกมประกาศแล้ว / พบในข้อมูลเดือนนี้ / คาดจากรอบเดิม
//   ?y=2025 = ปีนั้น · ?m=8 = เปิดเดือนนั้น (แชร์ลิงก์ได้)
// ====================================================

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SiteHeader from '@/components/SiteHeader'
import { useLanguage } from '@/contexts/LanguageContext'
import { SFX, useSound } from '@/contexts/SoundContext'
import { apiFetch } from '@/lib/staticApi'
import { usePageLoading } from '@/lib/pageLoading'
import { GameIcon } from '../infinity-tower/atlas'
import { eventBossIcon, thumb as grThumb } from '../guild-raid/GrParts'
import type { CalendarData, CalMonth } from '@/lib/calendar'
import { CONF, ConfBadge, EL_LABEL, EL_STRIP, GearTile, monthName, TagChip, TowerTile, UnitTile, yearLabel, ymKey, type L, type Tfn } from './CalParts'

const MonthDetail = dynamic(() => import('./MonthDetail'), { ssr: false })

type Show = 'units' | 'gears' | 'events'

/** เดือนปัจจุบันตามเวลาไทย */
function thaiNowYm() {
  const d = new Date(Date.now() + 7 * 3600_000)
  return ymKey(d.getUTCFullYear(), d.getUTCMonth() + 1)
}

export default function CalendarPage() {
  const { lang: rawLang } = useLanguage()
  const lang: L = rawLang === 'th' ? 'th' : 'en'
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])
  const { play } = useSound()

  const [data, setData] = useState<CalendarData | null>(null)
  const [failed, setFailed] = useState(false)
  usePageLoading(!data && !failed)
  const [year, setYear] = useState<number>(() => Number(thaiNowYm().slice(0, 4)))
  const [open, setOpen] = useState<string | null>(null)
  const [show, setShow] = useState<Show[]>(['units', 'gears', 'events'])
  const nowYm = useMemo(() => thaiNowYm(), [])

  useEffect(() => {
    apiFetch('/api/calendar').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: CalendarData) => {
        // ยังไม่มีไฟล์ (ยังไม่รัน Daily Data หลังเพิ่มหน้านี้) / รูปแบบผิด → แจ้งว่าโหลดไม่ได้
        if (!d || typeof d.months !== 'object' || !Array.isArray(d.years) || !d.years.length || typeof d.units !== 'object') throw new Error('empty')
        setData(d)
        const q = new URLSearchParams(location.search)
        const y = Number(q.get('y')), m = Number(q.get('m'))
        const yy = d.years.includes(y) ? y : d.years.includes(Number(nowYm.slice(0, 4))) ? Number(nowYm.slice(0, 4)) : d.years.at(-1)!
        setYear(yy)
        if (m >= 1 && m <= 12) setOpen(ymKey(yy, m))
      }).catch(() => setFailed(true))
  }, [nowYm])

  // จำปี/เดือนที่เปิดไว้ใน URL
  useEffect(() => {
    if (!data) return
    const u = new URL(location.href)
    u.searchParams.set('y', String(year))
    if (open) u.searchParams.set('m', String(Number(open.slice(4)))); else u.searchParams.delete('m')
    history.replaceState(null, '', u)
  }, [data, year, open])

  // ปุ่มปีที่เลือกอยู่ให้อยู่กลางแถบ (มือถือแถบปีเลื่อนแนวนอน)
  useEffect(() => {
    document.querySelector<HTMLElement>(`[data-year="${year}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [year, data])

  const pickYear = (y: number) => { if (!data?.years.includes(y)) return; play(SFX.tab); setYear(y) }
  const openMonth = (k: string | null) => { play(k ? SFX.open : SFX.close); setOpen(k) }

  const yearStats = useMemo(() => {
    if (!data) return null
    let units = 0, gears = 0, g9 = 0
    const collabs: { k: string; name: string; c: CalMonth['gr'] }[] = []
    for (let m = 1; m <= 12; m++) {
      const k = ymKey(year, m)
      units += data.units[k]?.length ?? 0
      gears += data.gears[k]?.length ?? 0
      g9 += (data.gears[k] ?? []).filter(g => g.g >= 9).length
      const gr = data.months[k]?.gr
      if (gr) collabs.push({ k, name: gr.name ? T(gr.name.th, gr.name.en) : T('คอลแลบใหม่', 'New collab'), c: gr })
    }
    return { units, gears, g9, collabs }
  }, [data, year, T])

  const toggle = (s: Show) => { play(SFX.click); setShow(v => (v.includes(s) ? v.filter(x => x !== s) : [...v, s])) }
  const yi = data ? data.years.indexOf(year) : -1

  return (
    <div className="min-h-screen">
      <SiteHeader icon="/home-icons/mission-calendar.webp" title={T('ปฏิทินอีเว้นท์', 'Event Calendar')}>
        {data && (
          <div className="max-w-6xl mx-auto px-2 sm:px-4 pb-2">
            {/* เลือกปี — ปุ่มก่อน/ถัดไป + แถบปีเลื่อนแนวนอน (ขอบจางบอกว่าเลื่อนได้) */}
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => pickYear(data.years[yi - 1])} disabled={yi <= 0}
                className="shrink-0 w-9 h-9 rounded-full bg-white/5 ring-1 ring-white/10 flex items-center justify-center disabled:opacity-30 hover:bg-white/10" aria-label={T('ปีก่อน', 'Previous year')}>
                <span className="material-icons-round text-[22px]">chevron_left</span>
              </button>
              <div className="relative flex-1 min-w-0">
                <div className="overflow-x-auto no-scrollbar [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
                  <div className="flex gap-1.5 w-max mx-auto px-4">
                    {data.years.map(y => {
                      const on = y === year, fut = y > Number(data.now.slice(0, 4))
                      return (
                        <button key={y} type="button" data-year={y} onClick={() => pickYear(y)} aria-pressed={on}
                          className={`h-9 px-3.5 rounded-full text-sm font-black tabular-nums transition-colors ring-1
                            ${on ? 'bg-gradient-to-br from-violet-400 to-fuchsia-600 text-white ring-white/30 shadow-[0_4px_14px_-4px_rgba(217,70,239,0.7)]'
                              : fut ? 'border border-dashed border-amber-300/40 ring-0 text-amber-100/60 hover:text-amber-50' : 'bg-white/5 text-white/60 ring-white/10 hover:text-white hover:bg-white/10'}`}>
                          {yearLabel(y, lang)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => pickYear(data.years[yi + 1])} disabled={yi >= data.years.length - 1}
                className="shrink-0 w-9 h-9 rounded-full bg-white/5 ring-1 ring-white/10 flex items-center justify-center disabled:opacity-30 hover:bg-white/10" aria-label={T('ปีถัดไป', 'Next year')}>
                <span className="material-icons-round text-[22px]">chevron_right</span>
              </button>
            </div>
          </div>
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-7">
        {failed && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-center text-white/70">
            <span className="material-icons-round text-4xl text-white/30">event_busy</span>
            <p className="mt-2">{T('ยังโหลดปฏิทินไม่ได้ — ข้อมูลกำลังอัปเดต ลองใหม่ภายหลัง', 'The calendar is not available yet — data is updating, please try again later.')}</p>
          </div>
        )}

        {data && yearStats && (
          <>
            {/* หัวปี: ตัวเลขสรุป + คอลแลบทั้งปี + คำอธิบายป้าย */}
            <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-violet-600/25 via-fuchsia-600/10 to-transparent p-4 sm:p-5">
              <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 w-56 h-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
              <div className="relative flex flex-col lg:flex-row lg:items-center gap-4">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/home-icons/mission-calendar.webp" alt="" width={64} height={64} className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl ring-1 ring-white/20 shadow-lg shadow-black/40" />
                  <div>
                    <h1 className="font-line text-2xl sm:text-3xl font-black text-white leading-none">{T(`ปฏิทินปี ${yearLabel(year, lang)}`, `${year} Calendar`)}</h1>
                    <p className="mt-1.5 text-xs sm:text-sm text-white/60">{T('อีเว้นท์ · เรนเจอร์ใหม่ · เกียร์ใหม่ รายเดือน', 'Events, new rangers & gears by month')}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 lg:ml-auto">
                  {[
                    { v: yearStats.units, th: 'เรนเจอร์ใหม่', en: 'New rangers', icon: 'person_add', cls: 'text-emerald-300' },
                    { v: yearStats.gears, th: 'เกียร์ใหม่', en: 'New gears', icon: 'sword', cls: 'text-amber-300' },
                    { v: yearStats.collabs.length, th: 'คอลแลบ', en: 'Collabs', icon: 'handshake', cls: 'text-sky-300' },
                  ].map(s => (
                    <div key={s.en} className="rounded-xl bg-black/25 ring-1 ring-white/10 px-3 py-2 text-center min-w-[88px]">
                      {/* ไอคอนทุกช่องอยู่ในกล่องสูงเท่ากัน — ดาบเป็น SVG (Material Icons Round ไม่มีรูปดาบ) */}
                      <span className={`flex h-6 items-center justify-center ${s.cls}`}>
                        {s.icon === 'sword'
                          ? <svg viewBox="0 0 24 24" aria-hidden className="h-[22px] w-[22px] fill-current">
                              <path d="M19.5 2.5 21.5 2.5 21.5 4.5 11.4 14.6 9.4 12.6Z" />
                              <path d="M6.2 13.4 10.6 17.8 9.2 19.2 7.8 17.8 5.3 20.3A1.4 1.4 0 0 1 3.7 18.7L6.2 16.2 4.8 14.8Z" />
                            </svg>
                          : <span className="material-icons-round text-[20px] leading-none">{s.icon}</span>}
                      </span>
                      <div className="text-xl font-black tabular-nums text-white leading-tight">{s.v}</div>
                      <div className="text-[10px] text-white/55 whitespace-nowrap">{T(s.th, s.en)}</div>
                    </div>
                  ))}
                </div>
              </div>
              {yearStats.collabs.length > 0 && (
                <div className="relative mt-4 flex flex-wrap gap-1.5">
                  {yearStats.collabs.map(c => (
                    <button key={c.k} type="button" onClick={() => openMonth(c.k)}
                      className={`inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-0.5 text-xs font-semibold ring-1 transition-colors hover:bg-white/15
                        ${c.c?.c === 'p' ? 'border border-dashed border-amber-400/60 ring-0 bg-amber-500/5 text-amber-100/80' : 'bg-white/[0.07] ring-white/15 text-white/90'}`}>
                      <span className="rounded-full bg-white/10 px-1.5 text-[10px] font-bold text-white/70">{monthName(Number(c.k.slice(4)), lang).slice(0, lang === 'th' ? 4 : 3)}</span>
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="relative mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-white/60">
                <span className="font-semibold text-white/70">{T('ที่มาของข้อมูล:', 'Data source:')}</span>
                {(['a', 'd', 'p'] as const).map(c => <ConfBadge key={c} c={c} T={T} />)}
              </div>
            </section>

            {/* ตัวกรองส่วนที่แสดงในการ์ด — มือถือเต็มความกว้าง 3 ช่อง */}
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/25 p-1 ring-1 ring-white/10 sm:inline-grid sm:w-auto">
                {([['units', 'เรนเจอร์', 'Rangers'], ['gears', 'เกียร์', 'Gears'], ['events', 'อีเว้นท์', 'Events']] as [Show, string, string][]).map(([k, th, en]) => {
                  const on = show.includes(k)
                  return (
                    <button key={k} type="button" onClick={() => toggle(k)} aria-pressed={on}
                      className={`h-9 sm:px-5 rounded-lg text-[13px] font-bold transition-colors ${on ? 'bg-gradient-to-br from-violet-500/80 to-fuchsia-600/80 text-white shadow' : 'text-white/40 hover:text-white/70'}`}>
                      {T(th, en)}
                    </button>
                  )
                })}
              </div>
              <span className="hidden sm:inline ml-auto text-[11px] text-white/40">{T('กดเดือนเพื่อดูรายละเอียด', 'Click a month for details')}</span>
            </div>

            {/* ตาราง 12 เดือน */}
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <MonthCard key={m} data={data} k={ymKey(year, m)} m={m} lang={lang} T={T} show={show}
                  isNow={ymKey(year, m) === nowYm} onOpen={() => openMonth(ymKey(year, m))} />
              ))}
            </div>

          </>
        )}
      </main>

      {data && open && (
        <MonthDetail data={data} k={open} lang={lang} T={T} onClose={() => openMonth(null)}
          onNav={k => { play(SFX.tab); if (Number(k.slice(0, 4)) !== year && data.years.includes(Number(k.slice(0, 4)))) setYear(Number(k.slice(0, 4))); setOpen(k) }} />
      )}
    </div>
  )
}

// ── การ์ดเดือน ──
function MonthCard({ data, k, m, lang, T, show, isNow, onOpen }: {
  data: CalendarData; k: string; m: number; lang: L; T: Tfn; show: Show[]; isNow: boolean; onOpen: () => void
}) {
  const mo = data.months[k] ?? {}
  const units = data.units[k] ?? []
  const gears = data.gears[k] ?? []
  const future = k > data.now
  // ไร้ธาตุ (เช่น none) = ไม่ใส่รูป/ชื่อธาตุ
  const el = mo.ev?.el && EL_LABEL[mo.ev.el] ? mo.ev.el : ''
  const empty = !units.length && !gears.length && !mo.tw?.length && !mo.ev && !mo.gr && !mo.st && !mo.lab && !mo.sp?.length && !mo.notes?.length
  // การ์ดเต็มความกว้างช่อง: เรนเจอร์และเกียร์แถวละ 6 (ขนาดคำนวณจากความกว้างจริงของการ์ดเดือน)
  const [wRef, w] = useWidth()
  const events = monthEvents(mo, el, T)
  const towers = mo.tw ?? []
  const cells = events.length + towers.length
  const UNIT_COLS = 6, GEAR_COLS = 6, GAP = 6
  const unitSize = w ? Math.floor((w - GAP * (UNIT_COLS - 1)) / UNIT_COLS) : 46
  const gearSize = w ? Math.floor((w - GAP * (GEAR_COLS - 1)) / GEAR_COLS) : 42

  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
      className={`group relative flex flex-col overflow-hidden rounded-2xl text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400
        ${future ? 'border border-dashed border-amber-300/35 bg-white/[0.025]' : 'border border-white/10 bg-[#1a1030]/80 hover:bg-[#21143b]'}
        ${isNow ? 'ring-2 ring-fuchsia-400/80 shadow-[0_0_30px_-8px_rgba(217,70,239,0.7)]' : 'hover:shadow-[0_10px_30px_-14px_rgba(167,139,250,0.6)]'}`}>
      {/* แถบสีตามธาตุสเตจอีเว้นท์ */}
      <div className={`h-1 w-full bg-gradient-to-r ${EL_STRIP[el] ?? 'from-white/20 via-white/5'} to-transparent ${mo.ev?.c === 'p' ? 'opacity-50' : ''}`} />

      {/* หัวการ์ด */}
      <div className="relative flex items-start gap-2 px-3 pt-2.5">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="font-line text-lg font-black text-white leading-none">{monthName(m, lang)} <span className="text-white/45">{yearLabel(Number(k.slice(0, 4)), lang)}</span></span>
            {isNow && <span className="rounded-full bg-fuchsia-500 px-1.5 py-px text-[9px] font-black text-white">{T('เดือนนี้', 'NOW')}</span>}
          </div>
          {future && !isNow && <span className="mt-1 inline-flex"><ConfBadge c="p" T={T} /></span>}
        </div>
        {/* แบนเนอร์คอลแลบลอยมุมขวาบน (absolute) — ไม่ดันความสูงหัวการ์ด เรนเจอร์จึงเริ่มบรรทัดเดียวกับเดือนที่ไม่มีแบนเนอร์ */}
        {mo.bn && <GameIcon icon={{ atlas: 'gbpvp', frame: mo.bn }} alt={T('คอลแลบ', 'Collab')}
          className="pointer-events-none absolute right-2.5 top-2.5 h-9 w-[78px] drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />}
        <div className={`ml-auto flex flex-wrap justify-end gap-1 max-w-[60%] ${mo.bn ? 'mr-[84px]' : ''}`}>
          {(mo.tags ?? []).filter(t => !(mo.bn && t.k === 'collab')).map(t => <TagChip key={t.k} k={t.k} c={t.c} T={T} />)}
        </div>
      </div>

      <div className="flex-1 px-3 pb-2.5 pt-2 space-y-2">
        {/* เรนเจอร์ใหม่ */}
        {show.includes('units') && units.length > 0 && (
          <div>
            <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-white/50">
              {T('เรนเจอร์', 'Rangers')}
            </div>
            <div ref={wRef} className="grid gap-x-1.5 gap-y-1" style={{ gridTemplateColumns: `repeat(${UNIT_COLS}, minmax(0, 1fr))` }}>
              {units.map(u => <UnitTile key={u.id} u={u} size={unitSize} T={T} />)}
            </div>
          </div>
        )}

        {/* เกียร์ใหม่ */}
        {show.includes('gears') && gears.length > 0 && (
          <div>
            <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-white/50">
              {T('เกียร์', 'Gears')}
            </div>
            <div ref={units.length ? undefined : wRef} className="grid gap-x-1.5 gap-y-1" style={{ gridTemplateColumns: `repeat(${GEAR_COLS}, minmax(0, 1fr))` }}>
              {gears.map(g => <GearTile key={g.id} g={g} size={gearSize} T={T} />)}
            </div>
          </div>
        )}

        {mo.pu && (show.includes('units') || show.includes('gears')) && (
          <div className="rounded-lg border border-dashed border-white/10 px-2 py-2 text-center text-[11px] text-white/40">
            {T('เรนเจอร์/เกียร์ใหม่ — รอข้อมูลเกม', 'New rangers/gears — waiting for game data')}
          </div>
        )}
        {empty && !mo.pu && <div className="py-4 text-center text-xs text-white/30">{T('ไม่มีข้อมูล', 'No data')}</div>}
      </div>

      {/* อีเว้นท์ของเดือน — ส่วนแยกท้ายการ์ด (อยู่ล่างสุดเสมอ การ์ดแถวเดียวกันจึงตรงกัน)
          ทุกอีเว้นท์ใช้ช่องมาตรฐานเดียวกัน (ไอคอน · ชื่อ · รายละเอียด 1 บรรทัด) กริด 2 คอลัมน์ · จำนวนคี่ ช่องสุดท้ายเต็มแถว */}
      {show.includes('events') && (events.length > 0 || towers.length > 0) && (
        <div className="border-t border-white/10 bg-gradient-to-b from-white/[0.05] to-black/25 px-3 pb-3 pt-2">
          <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold text-white/50">
            {T('อีเว้นท์', 'Events')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {/* สกินป้อมของเดือน (ช่องแรก ก่อนอีเว้นท์) — ไม่มีกรอบ ขนาดเท่ากันทุกป้อม สูงเท่าช่องอีเว้นท์ (ไม่ดันแถว) แบบป้อมในฉาก /main-stage */}
            {towers.map((t, i) => (
              <div key={t.id} title={`${T(t.n.th, t.n.en)} · ${t.s ? `Rangers Pass S${t.s}` : T('ป้อมลิมิเต็ด', 'Limited tower')}`}
                className={`flex h-12 min-w-0 items-center gap-1.5 pr-1 ${cells % 2 === 1 && i === cells - 1 ? 'col-span-2' : ''}`}>
                <TowerTile id={t.id} h={48} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[12px] font-bold text-white">{T(t.n.th, t.n.en)}</span>
                  <span className="block truncate py-px text-[10.5px] text-white/60">{t.s ? T(`ป้อมพาส S${t.s}`, `Pass tower S${t.s}`) : T('ป้อมลิมิเต็ด', 'Limited tower')}</span>
                </span>
              </div>
            ))}
            {events.map((e, i) => <EventTile key={e.key} e={e} T={T} wide={cells % 2 === 1 && towers.length + i === cells - 1} />)}
          </div>
        </div>
      )}
    </div>
  )
}

interface CalEvent {
  key: string; c: 'a' | 'd' | 'p'; label: string; sub: React.ReactNode; title: string; tone: string
  icon: React.ReactNode
}

/** อีเว้นท์ทั้งหมดของเดือนเป็นรายการมาตรฐาน (ลำดับคงที่) — เพิ่มอีเว้นท์ชนิดใหม่ที่นี่ที่เดียว */
function monthEvents(mo: CalendarData['months'][string], el: string, T: Tfn): CalEvent[] {
  const home = (src: string) => /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt="" className="h-full w-full rounded-lg object-cover" />
  const out: CalEvent[] = []
  if (mo.gr) {
    const name = mo.gr.name ? T(mo.gr.name.th, mo.gr.name.en) : T('คอลแลบใหม่ (ยังไม่ประกาศ)', 'New collab (TBA)')
    out.push({
      key: 'gr', c: mo.gr.c, label: T('อีเว้นท์เหรด', 'Event Raid'), sub: name, title: `${T('อีเว้นท์กิลด์เหรด', 'Event Guild Raid')} · ${name}`,
      tone: 'from-orange-500/20 to-red-600/5 ring-orange-300/30',
      // รูปบอสอีเวนต์เรดของเกม (atlas event_guild_raid_collabo — ชุดเดียวกับ /guild-raid?tab=event)
      icon: mo.gr.guardian
        ? <GameIcon icon={eventBossIcon(mo.gr.guardian) ?? grThumb(mo.gr.guardian)} className="h-full w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]" />
        : home('/home-icons/mission-guildraid.webp'),
    })
  }
  if (mo.ev) {
    const elName = el ? T(`ศัตรูธาตุ${EL_LABEL[el][0]}`, `${EL_LABEL[el][1]} enemies`) : ''
    const no = mo.ev.no ? T(`ครั้งที่ ${mo.ev.no}`, `#${mo.ev.no}`) : ''
    out.push({
      key: 'ev', c: mo.ev.c, label: T('สเตจอีเว้นท์', 'Event Stage'), title: [T('สเตจอีเว้นท์', 'Event Stage'), elName, no].filter(Boolean).join(' · '),
      tone: 'from-pink-500/20 to-fuchsia-600/5 ring-pink-300/30', icon: home('/home-icons/mission-event-stage.webp'),
      // ไร้ธาตุ = ไม่ใส่รูป/ชื่อธาตุ
      // รูปธาตุอยู่นอกส่วนที่ตัดข้อความ (truncate) — ไม่โดนตัดแหว่ง
      sub: <span className="flex items-center gap-1">{el && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/tierlist/el-${el}.png`} alt="" className="h-3.5 w-3.5 shrink-0" />}<span className="truncate">{elName || no || T('อีเว้นท์ประจำเดือน', 'Monthly event')}</span></span>,
    })
  }
  if (mo.st) out.push({
    key: 'st', c: mo.st.c, label: T('รถไฟอวกาศ', 'Space Train'), title: T('รถไฟอวกาศ', 'Space Train'),
    sub: mo.st.no ? T(`ซีซั่น ${mo.st.no}`, `Season ${mo.st.no}`) : T('รอบใหม่', 'New round'),
    tone: 'from-violet-500/20 to-purple-700/5 ring-violet-300/30', icon: home('/home-icons/mission-spacetrain.webp'),
  })
  if (mo.lab) out.push({
    key: 'lab', c: mo.lab.c, label: T('เขาวงกต', 'Labyrinth'), title: T('เขาวงกต', 'Labyrinth'),
    sub: T(`ซีซั่น ${mo.lab.no}`, `Season ${mo.lab.no}`),
    tone: 'from-indigo-500/20 to-violet-700/5 ring-indigo-300/30', icon: home('/home-icons/mission-labyrinth.webp'),
  })
  if (mo.sp?.length) out.push({
    key: 'sp', c: 'd', label: T('ดาวพิเศษ', 'Special Planet'), title: mo.sp.map(s => T(s.name.th, s.name.en)).join(' · '),
    sub: `${T(mo.sp[0].name.th, mo.sp[0].name.en)}${mo.sp.length > 1 ? ` +${mo.sp.length - 1}` : ''}`,
    tone: 'from-sky-500/20 to-indigo-600/5 ring-sky-300/30', icon: home('/home-icons/mission-special-stage.webp'),
  })
  if (mo.notes?.length) out.push({
    key: 'notes', c: 'a', label: T('ประกาศจากเกม', 'Notices'), title: mo.notes.map(n => T(n.title.th || n.title.en, n.title.en)).join(' · '),
    sub: `${T(mo.notes[0].title.th || mo.notes[0].title.en, mo.notes[0].title.en)}${mo.notes.length > 1 ? ` +${mo.notes.length - 1}` : ''}`,
    tone: 'from-emerald-500/20 to-teal-600/5 ring-emerald-300/30',
    icon: <span className="material-icons-round flex h-full w-full items-center justify-center rounded-lg bg-emerald-500/20 text-[20px] text-emerald-300">campaign</span>,
  })
  return out
}

/** ช่องอีเว้นท์มาตรฐาน — สูงเท่ากันทุกช่อง · ข้อความยาวตัดด้วย … · คาดการณ์ = กรอบประ + ป้าย "คาด" */
function EventTile({ e, T, wide }: { e: CalEvent; T: Tfn; wide: boolean }) {
  const p = e.c === 'p'
  return (
    <div title={`${e.title}${p ? ` · ${T(CONF.p.th, CONF.p.en)}` : ''}`}
      className={`flex h-12 min-w-0 items-center gap-2 rounded-xl py-1 pl-1 pr-2 ${wide ? 'col-span-2' : ''}
        ${p ? 'border border-dashed border-amber-300/50 bg-amber-500/[0.06]' : `bg-gradient-to-br ring-1 ${e.tone}`}`}>
      <span className={`h-10 w-10 shrink-0 ${p ? 'opacity-70' : ''}`}>{e.icon}</span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="flex items-center gap-1">
          <span className="truncate text-[12px] font-bold text-white">{e.label}</span>
          {p && <span className="shrink-0 rounded bg-amber-400/20 px-1 text-[9px] font-bold text-amber-200">{T('คาด', 'Est.')}</span>}
        </span>
        <span className="block truncate py-px text-[10.5px] text-white/60">{e.sub}</span>
      </span>
    </div>
  )
}

/** ความกว้างจริงของกล่อง (ResizeObserver) — ใช้คำนวณขนาดการ์ดให้เต็มแถว */
function useWidth(): [(el: HTMLDivElement | null) => void, number] {
  const [w, setW] = useState(0)
  const ro = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect()
    if (!el) return
    ro.current = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.current.observe(el)
  }, [])
  return [ref, w]
}
