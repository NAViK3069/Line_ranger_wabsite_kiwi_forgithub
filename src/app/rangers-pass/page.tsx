'use client'

// ====================================================
// /rangers-pass — เรนเจอร์พาส (Rangers Pass) จากข้อมูลเกมของเรา
//   ข้อมูล: /api/rangers-pass (src/lib/rangersPass.ts) — รางวัลรายเลเวล FREE/PAID ทุกซีซั่นที่กู้ได้ · ของในกล่อง · ป้อมพาส
//   หัวหน้า = ซีซั่น + ป้อมประจำซีซั่น
//   → แทร็กรางวัลแนวนอนแบบในเกม (ปัดซ้าย-ขวา: หัวเลเวล / แถวฟรี / แถวพาส) + แผงรายละเอียดของเลเวลที่เลือก
//   → สรุปทั้งซีซั่น (พับ/กางได้) → ป้อมพาสทุกซีซั่น
//   ราคาพาส · คะแนนที่ได้ต่อภารกิจ · วันเริ่ม-จบซีซั่น ไม่อยู่ในไฟล์เกม → ไม่แสดง
// ?s=64 → ชุดรางวัลของซีซั่นนั้น (มีเฉพาะซีซั่นที่ไฟล์รุ่นเก่ายังถอดได้)
// ====================================================

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { SFX, useSound } from '@/contexts/SoundContext'
import { apiFetch } from '@/lib/staticApi'
import { usePageLoading } from '@/lib/pageLoading'
import type { RangersPassData, RpLevel, RpSeason } from '@/lib/rangersPass'
import SiteHeader from '@/components/SiteHeader'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, ItemIcon, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { Section } from '../spacetrain/StSections'
import { towerThumb } from '../calendar/CalParts'
import { BoxModal, calendarHref, HexBadge, PassBar, TowerFull, monthOf, RewardRow, RewardTile, RP, sumRewards, type SumRow } from './RpParts'

export default function RangersPassPage() {
  const { lang: siteLang } = useLanguage()
  const lang: L = siteLang === 'th' ? 'th' : 'en'
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])
  const { play } = useSound()

  const [data, setData] = useState<RangersPassData | null>(null)
  const [failed, setFailed] = useState(false)
  usePageLoading(!data && !failed)
  const [idx, setIdx] = useState(0)
  const [box, setBox] = useState<string | null>(null)

  useEffect(() => {
    apiFetch('/api/rangers-pass').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: RangersPassData) => {
        // ยังไม่มีไฟล์ (ยังไม่ส่งตาราง rangers_pass_* ขึ้น gamedata / ยังไม่รัน Daily Data) / รูปแบบผิด → แจ้งว่ายังไม่มีข้อมูล
        if (!Array.isArray(d?.seasons) || !d.seasons.length || !d.seasons.at(-1)?.levels?.length || typeof d.items !== 'object') throw new Error('empty')
        setData(d)
        const s = Number(new URLSearchParams(location.search).get('s'))
        const at = s ? d.seasons.findIndex(x => x.s === s) : -1
        setIdx(at >= 0 ? at : d.seasons.length - 1)
      }).catch(() => setFailed(true))
  }, [])

  const last = (data?.seasons.length ?? 1) - 1
  const season = data?.seasons[idx] ?? null
  const isCurrent = idx === last
  const maxLv = season?.levels.length ?? 30
  const points = useMemo(() => data?.points.length ? data.points : Array(31).fill(500), [data])
  const total = useMemo(() => points.slice(0, maxLv).reduce((a, b) => a + b, 0), [points, maxLv])

  // จำซีซั่นไว้ใน URL
  useEffect(() => {
    if (!data || !season) return
    const u = new URL(location.href)
    if (!isCurrent && season.s) u.searchParams.set('s', String(season.s)); else u.searchParams.delete('s')
    u.searchParams.delete('p')   // ลิงก์เก่าของเครื่องคำนวณ (เอาออกแล้ว)
    history.replaceState(null, '', u)
  }, [data, season, isCurrent])

  const pickSeason = (i: number) => { play(SFX.select); setIdx(i); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const seasonLabel = (s: RpSeason) => s.s ? T(`ซีซั่น ${s.s}`, `Season ${s.s}`) : T('ซีซั่นไม่ทราบเลข', 'Unknown season')
  const closeBox = useCallback(() => setBox(null), [])

  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader icon="/home-icons/mission-rangerspass.webp" title={data ? tx(data.ui.EVENT_TITLE_RANGERS_PASS_BUFF, lang) || 'Rangers Pass' : 'Rangers Pass'}>
        {data && data.seasons.length > 1 && (
          <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 flex items-center gap-1.5">
            <label className="relative min-w-0 flex-1 sm:flex-none sm:w-[280px]">
              <span className="sr-only">{T('เลือกซีซั่น', 'Choose season')}</span>
              <select value={idx} onChange={e => pickSeason(Number(e.target.value))}
                className="w-full appearance-none rounded-xl bg-black/35 pl-3 pr-9 h-10 text-[14px] text-white ring-1 ring-white/10 outline-none focus:ring-yellow-300/50">
                {data.seasons.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => (
                  <option key={i} value={i} className="bg-[#140f2a]">
                    {seasonLabel(s)} · {monthOf(s.ym, lang, 'short')}{i === last ? T(' · ปัจจุบัน', ' · Now') : ''}
                  </option>
                ))}
              </select>
              <span className="material-icons-round pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">expand_more</span>
            </label>
            {!isCurrent && (
              <button onClick={() => pickSeason(last)} aria-label={T('กลับไปซีซั่นปัจจุบัน', 'Back to the current season')}
                className="shrink-0 inline-flex items-center justify-center gap-1 rounded-xl bg-yellow-400/15 w-10 sm:w-auto sm:px-3 h-10 text-[13px] text-yellow-50 ring-1 ring-yellow-300/30 hover:bg-yellow-400/25">
                <span className="material-icons-round text-[18px]">first_page</span><span className="hidden sm:inline">{T('ปัจจุบัน', 'Current')}</span>
              </button>
            )}
          </div>
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && (
          <p className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#140f2a]/95 px-5 py-12 text-center text-gray-300">
            <span className="material-icons-round mb-2 block text-[40px] text-gray-500">hourglass_empty</span>
            {T('ยังไม่มีข้อมูลเรนเจอร์พาส — กำลังเตรียมข้อมูลจากไฟล์เกม ลองใหม่ภายหลัง', 'Rangers Pass data is not available yet — it is being prepared from the game files. Please check back later.')}
          </p>
        )}
        {!data && !failed && <div className="h-[300px] rounded-2xl bg-white/[0.04] animate-pulse" />}

        {data && season && (
          <>
            <Hero data={data} season={season} current={isCurrent} lang={lang} T={T} total={total} perLv={points[0] ?? 500} />
            {/* key = ซีซั่น → เปลี่ยนซีซั่นแล้วแทร็กเริ่มที่เลเวล 1 ใหม่ */}
            <Track key={idx} data={data} season={season} lang={lang} T={T} onBox={setBox} points={points} />
            <Summary key={`sum-${idx}`} data={data} season={season} lang={lang} T={T} />
            <History data={data} lang={lang} T={T} active={season} onPick={pickSeason} />
          </>
        )}
      </main>
      {data && box && <BoxModal code={box} data={data} lang={lang} T={T} onClose={closeBox} old={!isCurrent} />}
    </div>
  )
}

// ── หัวหน้า: ซีซั่น + ป้อมประจำซีซั่น (พื้นหลังห้องพาสของเกม) ──
function Hero({ data, season, current, lang, T, total, perLv }: { data: RangersPassData; season: RpSeason; current: boolean; lang: L; T: Tfn; total: number; perLv: number }) {
  const tower = season.tw ? data.towers.find(t => t.id === season.tw) : undefined
  const stats = [
    { k: 'lv', icon: RP.hex, v: `${season.levels.length}`, l: T('เลเวลพาส', 'Pass levels') },
    { k: 'pt', icon: RP.point, v: fmt(perLv), l: T('คะแนนต่อเลเวล', 'Points per level') },
    { k: 'tot', icon: RP.point, v: short(total), l: T('คะแนนถึงเลเวลสุดท้าย', 'Points to max level') },
    { k: 'box', icon: RP.bonusBox, v: data.points.length > season.levels.length ? fmt(data.points[season.levels.length]) : '—', l: T('ต่อหีบโบนัส (หลัง MAX)', 'Per bonus chest (after MAX)') },
  ]
  const how = tx(data.ui.TUTORIAL_PASS_STEP5_TXT, lang)
  return (
    <section className="relative overflow-hidden rounded-2xl border border-purple-200/20 bg-[#1b1240] shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
      <GameIcon icon={RP.bg} fit="cover" className="absolute inset-0 w-full h-full opacity-80" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#140c2e]/95 via-[#140c2e]/75 to-[#140c2e]/25" />
      {/* ริบบิ้นมุม "EVENT" ของเกม */}
      <GameIcon icon={RP.eventBadge(lang)} alt="Event" className="pointer-events-none absolute left-0 top-0 z-10 h-[66px] w-[70px] sm:h-[84px] sm:w-[89px] drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" />
      <div className="relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,360px)] md:items-center gap-3 sm:gap-4 p-3 sm:p-5 lg:px-6">
        <div className="min-w-0">
          <GameIcon icon={RP.labelPaid(lang)} alt="Rangers Pass" className="ml-[30px] sm:ml-[40px] h-[46px] sm:h-[58px] w-auto drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {season.s && <span className="rounded-md bg-yellow-400/25 px-2 text-[11px] font-bold leading-6 text-yellow-50 ring-1 ring-yellow-300/40">{T(`ซีซั่น ${season.s}`, `SEASON ${season.s}`)}</span>}
            {season.ym && <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-2 text-[11.5px] font-semibold leading-6 text-white ring-1 ring-white/15"><span className="material-icons-round text-[15px]">event</span>{monthOf(season.ym, lang)}</span>}
            {current
              ? <span className="rounded-md bg-emerald-400/20 px-2 text-[11px] font-bold leading-6 text-emerald-100 ring-1 ring-emerald-300/40">{T('ซีซั่นปัจจุบัน', 'Current season')}</span>
              : <span className="rounded-md bg-white/10 px-2 text-[11px] font-bold leading-6 text-gray-200 ring-1 ring-white/20">{T('ซีซั่นที่ผ่านมา', 'Past season')}</span>}
          </div>
          {tower && (
            <p className="mt-2.5 font-[family-name:var(--font-line)] text-[18px] sm:text-[22px] leading-snug text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
              <span className="block text-[12px] sm:text-[13px] font-sans font-semibold text-yellow-200/90">{T('สกินป้อมประจำซีซั่น (ได้เมื่อซื้อพาส)', 'Season tower skin (with the pass)')}</span>
              {tx(tower.n, lang)}
            </p>
          )}
          {how && <p className="mt-1.5 flex items-start gap-1.5 text-[12px] sm:text-[13px] leading-snug text-white/80 max-w-[560px]"><GameIcon icon={RP.point} className="mt-0.5 h-4 w-4 shrink-0" />{how}</p>}
          <ul className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5 lg:gap-2">
            {stats.map(x => (
              <li key={x.k} className="flex flex-col gap-0.5 rounded-xl bg-black/40 px-2.5 py-1.5 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="flex items-center gap-1.5">
                  <GameIcon icon={x.icon} className="h-7 w-7 shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
                  <span className="font-[family-name:var(--font-line)] text-[17px] lg:text-[19px] leading-none text-white tabular-nums">{x.v}</span>
                </span>
                <span className="block truncate text-[10.5px] lg:text-[11.5px] leading-tight text-gray-300" title={x.l}>{x.l}</span>
              </li>
            ))}
          </ul>
        </div>
        {/* ป้อมของซีซั่น — รูปต้นฉบับเต็มผืน 432×228 (ไม่ตัดขอบ) บนออร่า · ออร่าอยู่ในกรอบของตัวเองทั้งวง ไม่โดนขอบการ์ดตัด */}
        <div className="relative flex h-[210px] sm:h-[250px] items-center justify-center">
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[210px] w-[210px] sm:h-[250px] sm:w-[250px] -translate-x-1/2 -translate-y-1/2">
            <span className="rp-aura absolute inset-0 rounded-full" />
            <span className="rp-rays absolute inset-0 rounded-full" />
          </span>
          {season.tw
            ? (() => {
                // eslint-disable-next-line @next/next/no-img-element
                const img = <img src={towerThumb(season.tw)} alt={tower ? tx(tower.n, lang) : ''} draggable={false}
                  className="pointer-events-none block h-auto w-[300px] sm:w-[340px] max-w-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]" style={{ aspectRatio: '432 / 228' }} />
                return season.ym
                  ? <Link href={calendarHref(season.ym)} className="relative block transition-transform hover:-translate-y-0.5" title={T('ดูเดือนนี้ในปฏิทิน', 'See this month in the calendar')}>{img}</Link>
                  : <span className="relative block">{img}</span>
              })()
            : <GameIcon icon={RP.ticketPaid} className="relative h-28 w-40" />}
          <GameIcon icon={RP.ticketPaid} className="absolute bottom-1 right-1 h-10 w-[58px] rotate-[-8deg] drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]" />
        </div>
      </div>
    </section>
  )
}

/** จอ ≥ 640px (sm) — ขนาดช่องในแทร็ก (หน้าโหลดข้อมูลฝั่ง client อยู่แล้ว จึงไม่มีปัญหา hydration) */
function useWide() {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const mq = matchMedia('(min-width: 640px)')
    const on = () => setWide(mq.matches)
    on(); mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

// ── แทร็กรางวัลแนวนอน (แบบหน้าพาสในเกม) + แผงรายละเอียดเลเวลที่เลือก ──
//   คอลัมน์ละ 1 เลเวล: หัวหกเหลี่ยมบนเส้นทาง · แถวฟรี · แถวพาส (บางเลเวล 2 ชิ้น) · คอลัมน์สุดท้าย = หีบโบนัส (MAX)
//   คอลัมน์ป้ายด้านซ้ายติดอยู่กับที่ (sticky) · มือถือปัด · จอใหญ่มีปุ่มเลื่อน
/** แถวหลอดเลเวล: ครึ่งบนสีพื้นฟรี · ครึ่งล่างสีพื้นพาส (หลอดอยู่ตรงรอยต่อแบบในเกม) */
const SPLIT = 'linear-gradient(to bottom, #262d4a 50%, #3a1764 50%)'

function Track({ data, season, lang, T, onBox, points }: {
  data: RangersPassData; season: RpSeason; lang: L; T: Tfn; onBox: (c: string) => void; points: number[]
}) {
  const { play } = useSound()
  const wide = useWide()
  const n = season.levels.length
  const bonusLv = data.bonus ? n + 1 : null
  const [sel, setSel] = useState(1)
  const [edge, setEdge] = useState<{ l: boolean; r: boolean }>({ l: false, r: true })
  const ref = useRef<HTMLDivElement>(null)

  const tile = wide ? 60 : 50
  const colW = wide ? 86 : 70
  const labW = wide ? 112 : 54
  const freeH = tile + 18
  const paidH = tile * 2 + 6 + 14
  const barH = wide ? 50 : 44
  const barPx = wide ? 15 : 13   // สัดส่วนหลอด 22 : ช่อง 116 ของเกม (ขยายนิดให้เห็นแถบสีชัดบนจอเล็ก)

  const cum = (lv: number) => points.slice(0, lv).reduce((a, b) => a + b, 0)
  const level: RpLevel | undefined = season.levels.find(L => L.lv === sel)

  const onScroll = () => {
    const sc = ref.current
    if (!sc) return
    setEdge({ l: sc.scrollLeft > 4, r: sc.scrollLeft + sc.clientWidth < sc.scrollWidth - 4 })
  }
  useEffect(onScroll, [wide])
  /** เลือกเลเวล + เลื่อนคอลัมน์นั้นมาไว้กลางแทร็ก (เลื่อนเฉพาะแนวนอน ไม่ดึงหน้าเลื่อนขึ้นลง) */
  const go = (lv: number, sound = true) => {
    const max = bonusLv ?? n
    const v = Math.max(1, Math.min(max, lv))
    if (sound) play(SFX.select)
    setSel(v)
    const sc = ref.current, col = sc?.querySelector<HTMLElement>(`[data-lv="${v}"]`)
    if (sc && col) sc.scrollTo({ left: col.offsetLeft - labW - (sc.clientWidth - labW) / 2 + col.offsetWidth / 2, behavior: 'smooth' })
  }
  const page = (dir: 1 | -1) => { const sc = ref.current; if (sc) sc.scrollBy({ left: dir * (sc.clientWidth - labW) * 0.85, behavior: 'smooth' }) }
  const jumps = [1, 10, 20, n, ...(bonusLv ? [bonusLv] : [])].filter((v, i, a) => a.indexOf(v) === i)

  const featured = season.levels.reduce((a, L) => a + [...L.f, ...L.p].filter(r => r.h).length, 0)

  return (
    <Section icon={RP.ticketPaid} title={T('รางวัลแต่ละเลเวล', 'Rewards by level')}
      right={<span className="text-[12px] text-gray-400 tabular-nums">{T(`${n} เลเวล · รางวัลเด่น ${featured} ชิ้น`, `${n} levels · ${featured} featured`)}</span>}>
      {/* ทางลัดเลเวล + ปุ่มเลื่อน */}
      <div className="mb-2.5 flex items-center gap-1.5">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {jumps.map(v => (
            <button key={v} type="button" onClick={() => go(v)} aria-pressed={sel === v}
              className={`h-8 shrink-0 rounded-full px-3 text-[12.5px] font-semibold ring-1 transition-colors ${sel === v ? 'bg-yellow-300 text-[#2a1600] ring-yellow-200' : 'bg-white/[0.05] text-gray-200 ring-white/10 hover:bg-white/10'}`}>
              {v === bonusLv ? T('โบนัส', 'Bonus') : v === n ? 'MAX' : `Lv.${v}`}
            </button>
          ))}
        </div>
        <div className="hidden sm:flex shrink-0 gap-1">
          {([-1, 1] as const).map(d => (
            <button key={d} type="button" onClick={() => page(d)} disabled={d < 0 ? !edge.l : !edge.r} aria-label={d < 0 ? T('เลื่อนซ้าย', 'Scroll left') : T('เลื่อนขวา', 'Scroll right')}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-white ring-1 ring-white/10 hover:bg-white/15 disabled:opacity-30">
              <span className="material-icons-round text-[20px]">{d < 0 ? 'chevron_left' : 'chevron_right'}</span>
            </button>
          ))}
        </div>
      </div>

      {/* แทร็ก */}
      <div className="relative -mx-3 sm:mx-0">
        <div ref={ref} onScroll={onScroll}
          className="overflow-x-auto overscroll-x-contain snap-x snap-mandatory sm:rounded-xl sm:ring-1 sm:ring-white/[0.08] [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]"
          style={{ scrollPaddingLeft: labW }}>
          <div className="flex w-max">
            {/* ป้ายแถว (ติดซ้าย) — แบบในเกม: ฟรีด้านบน · หลอดเลเวลตรงกลาง · พาสด้านล่าง */}
            <div className="sticky left-0 z-20 flex shrink-0 flex-col shadow-[6px_0_10px_-4px_rgba(0,0,0,0.6)]" style={{ width: labW }}>
              <div className="flex flex-col items-center justify-center gap-1 bg-[#262d4a] px-1" style={{ height: freeH + barH / 2 }}>
                {wide ? <GameIcon icon={RP.labelFree(lang)} alt="Free Pass" className="h-6 w-auto" /> : <GameIcon icon={RP.ticketFree} alt="" className="h-7 w-10" />}
                <span className="text-[10px] font-semibold text-sky-200/90">{wide ? T('ทุกคนได้', 'Everyone') : T('ฟรี', 'Free')}</span>
              </div>
              <div className="flex flex-col items-center justify-center gap-1 bg-[#3a1764] px-1" style={{ height: barH / 2 + paidH }}>
                {wide ? <GameIcon icon={RP.labelPaid(lang)} alt="Rangers Pass" className="h-9 w-auto" /> : <GameIcon icon={RP.ticketPaid} alt="" className="h-7 w-10" />}
                <span className="flex items-center gap-0.5 text-[10px] font-semibold text-yellow-200/90"><GameIcon icon={RP.lock} className="h-3.5 w-3.5" />{wide ? T('ต้องซื้อพาส', 'Pass only') : T('พาส', 'Pass')}</span>
              </div>
            </div>

            {season.levels.map(L => {
              const on = sel === L.lv
              const first = L.lv === 1, last = L.lv === n && !bonusLv
              return (
                <button key={L.lv} type="button" data-lv={L.lv} onClick={() => go(L.lv)} aria-pressed={on}
                  aria-label={T(`เลเวล ${L.lv}`, `Level ${L.lv}`)}
                  className="group relative flex shrink-0 snap-start flex-col outline-none" style={{ width: colW }}>
                  <span className="flex items-center justify-center bg-[#262d4a]" style={{ height: freeH }}>
                    {L.f.map((r, i) => <RewardTile key={i} r={r} side="f" data={data} lang={lang} size={tile} />)}
                  </span>
                  {/* หลอดเลเวล (ต่อเนื่องทุกคอลัมน์) + หกเหลี่ยมกลางหลอด */}
                  <span className="relative flex items-center justify-center" style={{ height: barH, background: SPLIT }}>
                    <PassBar className={`${first ? 'left-1/2 rounded-l-[5px]' : 'left-0'} ${last ? 'right-1/2 rounded-r-[5px]' : 'right-0'}`} height={barPx} />
                    <span className="relative flex"><HexBadge n={L.lv} on={on} size={wide ? 40 : 36} /></span>
                  </span>
                  <span className="flex flex-col items-center justify-start gap-1.5 bg-[#3a1764] pt-1" style={{ height: paidH }}>
                    {L.p.map((r, i) => <RewardTile key={i} r={r} side="p" data={data} lang={lang} size={tile} lock />)}
                  </span>
                  {/* ไฮไลต์คอลัมน์ที่เลือก */}
                  <span aria-hidden className={`pointer-events-none absolute inset-0 transition-opacity ${on ? 'bg-yellow-200/[0.07] opacity-100' : 'opacity-0 group-hover:opacity-100 bg-white/[0.04]'}`} />
                  <span aria-hidden className={`pointer-events-none absolute inset-[1px] rounded-lg ring-2 ring-inset transition-opacity ${on ? 'ring-yellow-300/80 opacity-100' : 'ring-transparent opacity-0'} group-focus-visible:opacity-100 group-focus-visible:ring-cyan-300/80`} />
                </button>
              )
            })}

            {/* หีบโบนัส (หลังเลเวลสุดท้าย — ทุกคนได้) */}
            {bonusLv && data.bonus && (
              <button type="button" data-lv={bonusLv} onClick={() => go(bonusLv)} aria-pressed={sel === bonusLv} aria-label={T('หีบโบนัส', 'Bonus chest')}
                className="group relative flex shrink-0 snap-start flex-col" style={{ width: colW + 24 }}>
                <span className="flex items-end justify-center bg-[#262d4a] pb-1" style={{ height: freeH }}>
                  <GameIcon icon={RP.bonusBox} className="h-[62px] w-14 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)] transition-transform group-hover:-translate-y-0.5" />
                </span>
                <span className="relative flex items-center justify-center" style={{ height: barH, background: SPLIT }}>
                  <PassBar className="left-0 right-1/2 rounded-r-[5px]" height={barPx} />
                  <span className="relative rounded-full bg-gradient-to-b from-yellow-200 to-amber-500 px-2.5 text-[11px] font-black leading-6 text-[#3a1d00] shadow ring-2 ring-[#2a0d4d]">MAX</span>
                </span>
                <span className="flex flex-col items-center justify-start gap-0.5 bg-[#3a1764] px-1 pt-2" style={{ height: paidH }}>
                  <span className="text-center text-[11px] font-semibold leading-tight text-yellow-100">{T('หีบโบนัส', 'Bonus chest')}</span>
                  <span className="text-center text-[10px] leading-tight text-gray-300">{T('ทุกคนได้', 'Everyone')}</span>
                  {points[n] ? <span className="text-[10px] text-gray-300 tabular-nums">{T(`ทุก ${fmt(points[n])}`, `every ${fmt(points[n])}`)}</span> : null}
                </span>
                <span aria-hidden className={`pointer-events-none absolute inset-0 ${sel === bonusLv ? 'bg-yellow-200/[0.07]' : ''}`} />
                <span aria-hidden className={`pointer-events-none absolute inset-[1px] rounded-lg ring-2 ring-inset ${sel === bonusLv ? 'ring-yellow-300/80' : 'ring-transparent'}`} />
              </button>
            )}
          </div>
        </div>
        {/* เงาบอกว่าเลื่อนต่อได้ */}
        <span aria-hidden className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#140f2a] to-transparent transition-opacity sm:rounded-r-xl ${edge.r ? 'opacity-100' : 'opacity-0'}`} />
      </div>

      {/* แผงรายละเอียดของเลเวลที่เลือก */}
      <div className="mt-3 overflow-hidden rounded-xl bg-gradient-to-br from-[#221545] to-[#160f2e] ring-1 ring-white/10" aria-live="polite">
        <div className="flex items-center gap-2.5 border-b border-white/[0.07] px-3 py-2">
          {sel === bonusLv
            ? <GameIcon icon={RP.bonusBox} className="h-10 w-9 shrink-0" />
            : <span className="flex shrink-0 px-1"><HexBadge n={sel} on size={38} /></span>}
          <div className="min-w-0 flex-1">
            <p className="font-[family-name:var(--font-line)] text-[16px] leading-tight text-white">
              {sel === bonusLv ? (tx(data.items[`MINI_GACHA:${data.bonus}`]?.name, lang) || T('หีบโบนัสแบบสุ่ม', 'Bonus Random Chests')) : T(`เลเวล ${sel}`, `Level ${sel}`)}
            </p>
            <p className="text-[11.5px] text-gray-400 tabular-nums">
              {sel === bonusLv
                ? T(`หลังเลเวล ${n} · ทุก ${fmt(points[n] ?? 600)} คะแนน ได้ 1 หีบ (ซ้ำได้)`, `After level ${n} · 1 chest every ${fmt(points[n] ?? 600)} points (repeatable)`)
                : T(`คะแนนสะสม ${fmt(cum(sel))} คะแนน`, `${fmt(cum(sel))} total points`)}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            {([-1, 1] as const).map(d => (
              <button key={d} type="button" onClick={() => go(sel + d)} disabled={d < 0 ? sel <= 1 : sel >= (bonusLv ?? n)}
                aria-label={d < 0 ? T('เลเวลก่อนหน้า', 'Previous level') : T('เลเวลถัดไป', 'Next level')}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-white ring-1 ring-white/10 hover:bg-white/15 disabled:opacity-30">
                <span className="material-icons-round text-[20px]">{d < 0 ? 'chevron_left' : 'chevron_right'}</span>
              </button>
            ))}
          </div>
        </div>
        {sel === bonusLv && data.bonus ? (
          <div className="p-3">
            <p className="text-[12.5px] leading-relaxed text-gray-300">{tx(data.ui.TUTORIAL_PASS_STEP4_TXT, lang)}</p>
            <button type="button" onClick={() => onBox(data.bonus!)}
              className="mt-2.5 inline-flex h-10 items-center gap-1 rounded-xl bg-fuchsia-500/20 px-4 text-[13px] font-semibold text-fuchsia-50 ring-1 ring-fuchsia-300/30 hover:bg-fuchsia-500/35">
              <span className="material-icons-round text-[18px]">inventory_2</span>{T('ดูของในหีบ + โอกาส', 'Contents & odds')}
            </button>
          </div>
        ) : level && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3">
            {([['f', level.f], ['p', level.p]] as const).map(([side, list]) => (
              <div key={side}>
                <p className={`mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider ${side === 'f' ? 'text-sky-200' : 'text-yellow-200'}`}>
                  <span className={`h-2 w-2 rounded-full ${side === 'f' ? 'bg-sky-300' : 'bg-yellow-300'}`} />
                  {side === 'f' ? T('ฟรีพาส · ทุกคนได้', 'Free Pass · everyone') : T('เรนเจอร์พาส · ต้องซื้อพาส', 'Rangers Pass · pass owners')}
                </p>
                <ul className="space-y-1.5">
                  {list.map((r, i) => <RewardRow key={i} r={r} side={side} data={data} lang={lang} T={T} onBox={onBox} />)}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </Section>
  )
}

// ── สรุปทั้งซีซั่น (พับ/กาง) — แยกหมวด · แถบสัดส่วนฟรี (ฟ้า) / พาสเพิ่ม (เหลือง) ──
const GROUPS: { k: string; th: string; en: string; types: string[] }[] = [
  { k: 'cur', th: 'สกุลเงิน', en: 'Currency', types: ['GEM', 'COIN', 'VC_RUBY', 'RUBY', 'CRYSTAL3'] },
  { k: 'tix', th: 'ตั๋ว · ขนนก · บูสเตอร์', en: 'Tickets, feathers & boosters', types: ['P_GACHA', 'HEART', 'SCND_HEART', 'EXP_BOOST'] },
  { k: 'leo', th: 'เรนเจอร์ · ลีโอนาร์ด', en: 'Rangers & Leonards', types: ['UNIT', 'TALENT_PIECE'] },
  { k: 'mat', th: 'วัตถุดิบ', en: 'Materials', types: ['EV_MTRL'] },
  { k: 'box', th: 'กล่อง', en: 'Chests', types: ['MINI_GACHA'] },
  { k: 'twr', th: 'สกินป้อม', en: 'Tower skin', types: ['T_SKIN'] },
]

function Summary({ data, season, lang, T }: { data: RangersPassData; season: RpSeason; lang: L; T: Tfn }) {
  const { play } = useSound()
  const [open, setOpen] = useState(false)
  const rows = useMemo(() => sumRewards(season.levels, data), [season, data])
  const groups = useMemo(() => {
    const used = new Set<string>()
    const out = GROUPS.map(g => {
      const list = rows.filter(r => g.types.includes(data.items[r.i]?.type ?? ''))
      list.forEach(r => used.add(r.i))
      return { ...g, list }
    })
    const rest = rows.filter(r => !used.has(r.i))
    if (rest.length) out.push({ k: 'etc', th: 'อื่นๆ', en: 'Other', types: [], list: rest })
    return out.filter(g => g.list.length)
  }, [rows, data])
  // ไฮไลต์บนหัว (เห็นได้ตอนพับ): เพชร / เหรียญ / รูบี้ / ตั๋วกาชา ยอดรวมเมื่อมีพาส
  const peek = rows.filter(r => ['GEM', 'COIN', 'VC_RUBY', 'P_GACHA'].includes(data.items[r.i]?.type ?? ''))
  const toggle = () => { play(open ? SFX.close : SFX.open); setOpen(o => !o) }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#140f2a]/95 overflow-hidden">
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls="rp-summary"
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-white/[0.03]">
        <GameIcon icon={RP.point} className="h-7 w-7 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]" />
        <span className="min-w-0 flex-1">
          <span className="block font-[family-name:var(--font-line)] text-[17px] leading-tight text-white">{T('สรุปรางวัลทั้งซีซั่น', 'Season totals')}</span>
          <span className="mt-1 flex flex-wrap gap-1">
            {peek.map(r => (
              <span key={r.i} className="inline-flex items-center gap-1 rounded-full bg-black/35 py-0.5 pl-0.5 pr-2 text-[11.5px] text-gray-100 ring-1 ring-white/10 tabular-nums">
                <ItemIcon icon={data.items[r.i]?.icon} alt="" className="h-5 w-5" />{short(r.f + r.p)}
              </span>
            ))}
          </span>
        </span>
        <span className={`material-icons-round shrink-0 rounded-full bg-white/[0.06] p-1 text-[22px] text-gray-200 ring-1 ring-white/10 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>expand_more</span>
      </button>

      {/* กาง/พับแบบลื่น (grid-rows 0fr ↔ 1fr) */}
      <div id="rp-summary" className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-white/10 p-3 space-y-3.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-gray-400">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-4 rounded-full bg-sky-400" />{T('ฟรีพาส', 'Free Pass')}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-4 rounded-full bg-yellow-300" />{T('ซื้อพาสได้เพิ่ม', 'Added by the pass')}</span>
              <span className="ml-auto">{T('ไม่รวมหีบโบนัสหลัง MAX', 'Excludes bonus chests after MAX')}</span>
            </div>
            {groups.map(g => (
              <div key={g.k}>
                <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-wider text-gray-400">{T(g.th, g.en)}</p>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {g.list.map(r => <SumItem key={r.i} r={r} data={data} lang={lang} T={T} />)}
                </ul>
              </div>
            ))}
            <p className="text-[11.5px] text-gray-500">{T('ราคาพาสไม่อยู่ในไฟล์เกม', 'The pass price is not in the game files')}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function SumItem({ r, data, lang, T }: { r: SumRow; data: RangersPassData; lang: L; T: Tfn }) {
  const it = data.items[r.i]
  const tot = r.f + r.p
  const fPct = tot ? (r.f / tot) * 100 : 0
  const only = r.f === 0
  return (
    <li className="flex items-center gap-2.5 rounded-xl bg-black/25 p-2 ring-1 ring-white/[0.06]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.04]">
        {it?.type === 'T_SKIN' ? <TowerFull id={it.code} w={38} h={38} /> : <ItemIcon icon={it?.icon} alt="" className="h-8 w-8" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-[13px] text-white">{tx(it?.name, lang)}</span>
          <span className="shrink-0 font-[family-name:var(--font-line)] text-[15px] text-white tabular-nums">{fmt(tot)}</span>
        </span>
        <span className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/10">
          <span className="h-full bg-sky-400" style={{ width: `${fPct}%` }} />
          <span className="h-full bg-yellow-300" style={{ width: `${100 - fPct}%` }} />
        </span>
        <span className="mt-1 flex items-center gap-2 text-[11px] tabular-nums">
          {only
            ? <span className="rounded bg-yellow-300/15 px-1.5 font-bold leading-[18px] text-yellow-100">{T('มีแค่ในพาส', 'Pass only')}</span>
            : <span className="text-sky-200">{T('ฟรี', 'Free')} {fmt(r.f)}</span>}
          {r.p > 0 && !only && <span className="text-yellow-200">{T('พาส', 'Pass')} +{fmt(r.p)}</span>}
        </span>
      </span>
    </li>
  )
}

// ── ประวัติป้อมพาสทุกซีซั่น (S1 → ปัจจุบัน) · ลิงก์ไปเดือนนั้นในปฏิทิน ──
function History({ data, lang, T, active, onPick }: { data: RangersPassData; lang: L; T: Tfn; active: RpSeason; onPick: (i: number) => void }) {
  const [all, setAll] = useState(false)
  const pass = useMemo(() => data.towers.filter(t => t.s).sort((a, b) => (b.s ?? 0) - (a.s ?? 0)), [data])
  const limited = useMemo(() => data.towers.filter(t => !t.s), [data])
  const bySeason = useMemo(() => new Map(data.seasons.map((s, i) => [s.s, i])), [data])
  const shown = all ? pass : pass.slice(0, 12)
  return (
    <Section icon={RP.deco} title={T('ป้อมพาสทุกซีซั่น', 'Every pass tower')}
      right={<span className="text-[12px] text-gray-400">{T(`${pass.length} ซีซั่น · กดดูเดือนนั้นในปฏิทิน`, `${pass.length} seasons · opens the month in the calendar`)}</span>}>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
        {shown.map(t => {
          const si = bySeason.get(t.s!)
          const on = active.s === t.s
          return (
            <li key={t.id} className={`relative rounded-xl ring-1 transition-colors ${on ? 'bg-yellow-300/10 ring-yellow-300/40' : 'bg-white/[0.03] ring-white/[0.07] hover:bg-white/[0.06]'}`}>
              <Link href={calendarHref(t.ym)} className="flex flex-col items-center gap-1 px-1.5 pb-2 pt-1.5">
                <TowerFull id={t.id} w={120} h={64} spread={1.5} />
                <span className="w-full min-w-0 text-center leading-tight">
                  <span className="block text-[11px] font-bold text-yellow-200 tabular-nums">S{t.s} · {monthOf(t.ym, lang, 'short')}</span>
                  <span className="block truncate text-[12px] text-white" title={tx(t.n, lang)}>{tx(t.n, lang)}</span>
                </span>
              </Link>
              {on && <span className="absolute left-1.5 top-1.5 rounded bg-yellow-300 px-1 text-[9.5px] font-black leading-4 text-[#2a1600]">{T('กำลังดู', 'Viewing')}</span>}
              {si != null && !on && (
                <button onClick={() => onPick(si)} title={T('ดูรางวัลซีซั่นนี้', 'See this season\'s rewards')} aria-label={T(`ดูรางวัลซีซั่น ${t.s}`, `See season ${t.s} rewards`)}
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/25 text-purple-100 ring-1 ring-purple-300/30 hover:bg-purple-500/40">
                  <span className="material-icons-round text-[18px]">redeem</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {pass.length > 12 && (
        <button onClick={() => setAll(a => !a)} className="mt-2 w-full rounded-xl bg-white/[0.05] h-9 text-[13px] text-gray-200 ring-1 ring-white/10 hover:bg-white/10">
          {all ? T('ย่อ', 'Show less') : T(`ดูทั้งหมด ${pass.length} ซีซั่น`, `Show all ${pass.length} seasons`)}
        </button>
      )}
      {limited.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[12px] font-semibold text-gray-300">{T('ป้อมลิมิเต็ด (ไม่ใช่รางวัลพาส)', 'Limited towers (not pass rewards)')}</p>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
            {limited.map(t => (
              <li key={t.id}>
                <Link href={calendarHref(t.ym)} className="flex flex-col items-center gap-1 rounded-xl bg-white/[0.03] px-1.5 pb-2 pt-1.5 ring-1 ring-white/[0.07] hover:bg-white/[0.06]">
                  <TowerFull id={t.id} w={120} h={64} spread={1.5} />
                  <span className="w-full min-w-0 text-center leading-tight">
                    <span className="block text-[11px] font-bold text-gray-300">{monthOf(t.ym, lang, 'short')}</span>
                    <span className="block truncate text-[12px] text-white" title={tx(t.n, lang)}>{tx(t.n, lang)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}
