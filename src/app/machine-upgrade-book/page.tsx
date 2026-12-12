'use client'

// ====================================================
// /machine-upgrade-book — สมุดอัปเกรดปราสาท (หน้า "อัพเกรด" ในแล็บของเกม) จากข้อมูลเกมของเรา
//   ข้อมูล: /api/machine-upgrade (src/lib/machineUpgrade.ts) — 17 หมวด · ค่าสถานะ + ค่าใช้จ่ายรายเลเวลรวม 1–594
//   หัวหน้า (ห้องแล็บ) → เครื่องคำนวณ (เลเวลผู้เล่น + เลเวลแต่ละหมวด → อัพได้ถึงไหน ใช้เหรียญเท่าไร ค่าก่อน/หลัง)
//   → การ์ดหมวด (แผ่นไม้แบบในเกม) → ระดับไหนปลดล็อกอะไร → กราฟการเติบโต → ตารางค่าสถานะรายเลเวล (1/5/25)
// ====================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { SFX, useSound } from '@/contexts/SoundContext'
import { apiFetch } from '@/lib/staticApi'
import { usePageLoading } from '@/lib/pageLoading'
import type { MachineUpgradeData, MuCat, MuTierKey } from '@/lib/machineUpgrade'
import SiteHeader from '@/components/SiteHeader'
import { GameIcon, langAtlas } from '../infinity-tower/atlas'
import { IMG_LANG } from '@/i18n/langs'
import { fmt, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { Section } from '../spacetrain/StSections'
import { badge, UpgradeCard } from './MuCard'
import { PlayerPanel, SetAllPanel, TotalBar } from './MuControls'
import { Growth, StatTable } from './MuData'
import {
  catIcon, catName, Coins, TIER_ACCENT, costBetween, fmtVal, LevelPicker, LvChip, lvLabel, PER, split, stepCost, TIER_ABBR, TIER_ORDER, TIER_STYLE,
  TierBadge, totalCost, TYPE_OF, UI, valAt, WoodPanel,
} from './MuParts'
import { pickText } from '@/i18n/langs'

const ICON = '/home-icons/mission-machine-upgrade.webp'
const STORE = 'mu-calc-v1'

export default function MachineUpgradePage() {
  const { lang: siteLang } = useLanguage()
  const lang: L = siteLang
  const T: Tfn = useLanguage().T

  const [data, setData] = useState<MachineUpgradeData | null>(null)
  const [failed, setFailed] = useState(false)
  usePageLoading(!data && !failed)

  useEffect(() => {
    apiFetch('/api/machine-upgrade').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MachineUpgradeData) => {
        // ยังไม่มีไฟล์ (ยังไม่ส่งตาราง machine_upgrade ขึ้น gamedata / ยังไม่รัน Daily Data) / รูปแบบผิด → แจ้งว่ายังไม่มีข้อมูล
        if (!Array.isArray(d?.cats) || !d.cats.length || !Array.isArray(d.tiers) || !d.cats.every(c => Array.isArray(c.val) && Array.isArray(c.cost))) throw new Error('empty')
        setData(d)
      }).catch(() => setFailed(true))
  }, [])

  const title = T('สมุดอัปเกรดปราสาท', 'Upgrade Book')
  const jump = useMemo(() => [
    { id: 'calc', l: T('คำนวณ', 'Calculator'), i: 'calculate' },
    { id: 'tiers', l: T('ระดับ', 'Tiers'), i: 'military_tech' },
    { id: 'chart', l: T('กราฟ', 'Chart'), i: 'show_chart' },
    { id: 'table', l: T('ตาราง', 'Table'), i: 'table_rows' },
  ], [T])

  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader icon={ICON} title={title}>
        {data && (
          <JumpNav items={jump} label={T('ไปยังส่วน', 'Jump to')} />
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && (
          <p className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-[#140f2a]/95 px-5 py-12 text-center text-gray-300">
            <span className="material-icons-round mb-2 block text-[40px] text-gray-500">hourglass_empty</span>
            {T('ยังไม่มีข้อมูลการอัพเกรด — กำลังเตรียมข้อมูลจากไฟล์เกม ลองใหม่ภายหลัง', 'Upgrade data is not available yet — it is being prepared from the game files. Please check back later.')}
          </p>
        )}
        {!data && !failed && <div className="h-[300px] rounded-2xl bg-white/[0.04] animate-pulse" />}

        {data && (
          <>
            <Hero d={data} lang={lang} T={T} />
            <Calculator d={data} lang={lang} T={T} />
            <Timeline d={data} lang={lang} T={T} />
            <Growth d={data} lang={lang} T={T} />
            <StatTable d={data} lang={lang} T={T} />
          </>
        )}
      </main>
    </div>
  )
}

const anchor = 'scroll-mt-[112px]'

// ── เมนูไปยังส่วน: 4 ช่องเท่ากันพอดีจอ (ไม่ต้องเลื่อนข้าง) · ไฮไลต์ส่วนที่กำลังดู ──
function JumpNav({ items, label }: { items: { id: string; l: string; i: string }[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id)
  useEffect(() => {
    const els = items.map(j => document.getElementById(j.id)).filter((e): e is HTMLElement => !!e)
    if (!els.length) return
    // ส่วนที่ "กำลังดู" = ส่วนสุดท้ายที่หัวของมันเลื่อนผ่านเส้นใต้แถบหัวเว็บ
    const pick = () => {
      const line = 140
      let cur = els[0].id
      for (const e of els) if (e.getBoundingClientRect().top - line <= 0) cur = e.id
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = els[els.length - 1].id
      setActive(cur)
    }
    // คำนวณไม่เกินเฟรมละครั้ง (เลื่อนจอเร็วๆ ไม่กินเครื่อง)
    let raf = 0
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; pick() }) }
    pick()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [items])
  return (
    <nav aria-label={label} className="mx-auto max-w-6xl px-3 pb-2.5 sm:px-4">
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-black/35 p-1 ring-1 ring-white/10 sm:inline-grid sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
        {items.map(j => {
          const on = j.id === active
          return (
            <a key={j.id} href={`#${j.id}`} aria-current={on ? 'location' : undefined}
              className={`flex h-[46px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11.5px] font-semibold leading-none transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-4 sm:text-[12.5px] ${on ? 'bg-amber-300 text-[#3a1c06] shadow-[0_2px_8px_-2px_rgba(252,211,77,0.6)]' : 'text-gray-300 hover:bg-white/[0.07] hover:text-white'}`}>
              <span className={`material-icons-round text-[19px] sm:text-[17px] ${on ? 'text-[#3a1c06]' : 'text-amber-300'}`}>{j.i}</span>
              <span className="max-w-full truncate">{j.l}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}

// ── หัวหน้า: ห้องแล็บของเกม + ภาพรวม ──
function Hero({ d, lang, T }: { d: MachineUpgradeData; lang: L; T: Tfn }) {
  const stats = [
    { k: 'c', v: `${d.cats.length}`, l: T('หมวดอัพเกรด', 'Categories') },
    { k: 't', v: `${d.tiers.length} × ${PER}`, l: T('ระดับ × เลเวล', 'Tiers × levels') },
    { k: 'm', v: lvLabel(d.levels), l: T('เลเวลสูงสุด', 'Highest level'), tip: T(`เลเวลรวม ${d.levels}`, `Overall ${d.levels}`) },
    { k: 'x', v: short(totalCost(d)), l: T('อัพเต็มทุกหมวด', 'To max all'), coin: true, tip: fmt(totalCost(d)) },
  ]
  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#0e1620] ring-1 ring-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
      {/* พื้นหลังห้องแล็บของเกม + ไล่มืดให้อ่านง่าย (มือถือมืดทั้งแผ่น · จอกว้างเปิดฝั่งขวา) */}
      <GameIcon icon={UI.bg} fit="cover" className="absolute inset-0 h-full w-full" />
      <div aria-hidden className="absolute inset-0 bg-[#0b1119]/80 md:bg-transparent md:bg-gradient-to-r md:from-[#0b1119]/95 md:via-[#0b1119]/80 md:to-[#0b1119]/30" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0b1119] to-transparent" />

      <div className="relative p-4 sm:p-5 lg:px-6 lg:py-5">
        {/* แถวบน: ข้อความ | ภาพประกอบ (เติมพื้นที่ขวาบน) */}
        <div className="flex items-center gap-6">
        <div className="min-w-0 flex-1">
          {/* ป้าย "อัพเกรด" ของเกม (th 156×52 · en 158×42 · ja 208×42 · tw 74×44 · ko ไม่มี = en) */}
          <GameIcon icon={{ atlas: langAtlas('upgml', lang), frame: `ml_upgrade_main_upgrade_${IMG_LANG[lang]}.png` }} alt={T('อัพเกรด', 'Upgrade')}
            className={`${({ th: 'h-[34px] w-[102px]', ja: 'h-[28px] w-[139px]', tw: 'h-[30px] w-[50px]', en: 'h-[28px] w-[105px]', ko: 'h-[28px] w-[105px]' } as const)[IMG_LANG[lang]]} drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]`} />
          <h1 className="mt-2 font-[family-name:var(--font-line)] text-[26px] leading-tight text-white sm:text-[32px]">
            {T('สมุดอัปเกรดปราสาท', 'Upgrade Book')}
          </h1>
          <p className="mt-1.5 max-w-[560px] text-[13px] leading-relaxed text-gray-300 sm:text-[13.5px]">
            {T('ทุกหมวดในหน้า "อัพเกรด" ของแล็บ — ค่าสถานะ ค่าเหรียญ และเลเวลที่ปลดล็อก จากไฟล์เกมล่าสุด · อัพแต่ละหมวดแยกกัน และอัพเกินเลเวลผู้เล่นไม่ได้',
              'Every category on the lab "Upgrade" screen — stats, coin costs and unlock tiers from the latest game files. Each category levels up on its own and can never pass your player level.')}
          </p>
        </div>
        {/* ภาพประกอบ (จอกว้าง): ไอคอน 3 ชิ้นกระจายเต็มพื้นที่ขวาบน ข้างชื่อหน้า (กลางใหญ่) */}
        <div aria-hidden className="relative hidden h-[150px] w-[300px] shrink-0 items-center justify-center md:flex xl:w-[440px]">
          <span className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,rgba(255,200,90,0.22),rgba(255,200,90,0.05)_65%,transparent)]" />
          <div className="relative flex w-full items-center justify-evenly">
            {(['HP', 'ATCK', 'SCND_LCKY_CHANCE'] as const).map((t, i) => {
              const c = d.cats.find(x => x.t === t)
              return c && <GameIcon key={t} icon={catIcon(c)} className={`${i === 1 ? 'h-[110px] w-[116px] xl:h-[128px] xl:w-[134px]' : 'h-[78px] w-[82px] xl:h-[92px] xl:w-[96px]'} shrink-0 drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)]`} />
            })}
          </div>
        </div>
        </div>

          {/* ลำดับระดับ + ตัวเลขสรุป — มือถือ/แท็บเล็ต: สองแถว · จอคอม: แถวเดียวกัน (ไม่สูงเกิน) */}
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2 xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-2.5">
            <ol className="grid grid-cols-6 gap-1 sm:gap-1.5 xl:w-[330px]" aria-label={T('ลำดับระดับ', 'Tier order')}>
              {TIER_ORDER.map((k, i) => {
                const b = badge(k), name = pickText(d.tiers[i]?.n, lang) || k
                return (
                  <li key={k} title={name} className="flex h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-black/40 px-0.5 ring-1 ring-white/10 backdrop-blur-sm"
                    style={{ boxShadow: `inset 0 -2px 0 ${TIER_ACCENT[k]}` }}>
                    {b && <GameIcon icon={b} className="h-7 w-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]" />}
                    <span className={`max-w-full truncate text-[10.5px] font-semibold leading-none ${TIER_STYLE[k].text}`}>{TIER_ABBR[k] || T('ปกติ', 'Normal')}</span>
                  </li>
                )
              })}
            </ol>
            <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {stats.map(x => (
                <li key={x.k} title={x.tip} className="flex h-[56px] min-w-0 flex-col justify-center rounded-xl bg-black/40 px-3 ring-1 ring-white/10 backdrop-blur-sm">
                  <span className="flex items-center gap-1.5 whitespace-nowrap font-[family-name:var(--font-line)] text-[19px] leading-none tabular-nums text-white">
                    {x.coin && <GameIcon icon={UI.coin} className="h-5 w-5" />}{x.v}
                  </span>
                  <span className="mt-1 block truncate text-[11px] leading-tight text-gray-400" title={x.l}>{x.l}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
    </section>
  )
}

// ── เครื่องคำนวณ ──
interface CalcState { player: number; cur: Record<string, number>; tgt: Record<string, number | null> }

function Calculator({ d, lang, T }: { d: MachineUpgradeData; lang: L; T: Tfn }) {
  const { play } = useSound()
  const fresh = useCallback((): CalcState => ({ player: d.levels, cur: Object.fromEntries(d.cats.map(c => [c.t, c.start])), tgt: {} }), [d])
  // คอมโพเนนต์นี้แสดงหลังโหลดข้อมูลฝั่ง client แล้วเท่านั้น → อ่าน localStorage ตอนสร้าง state ได้เลย (ไม่มีปัญหา hydration)
  const [st, setSt] = useState<CalcState>(() => {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null') as CalcState | null
      if (s && typeof s.player === 'number') return { player: s.player, cur: { ...fresh().cur, ...s.cur }, tgt: s.tgt ?? {} }
    } catch { /* ค่าเสีย = เริ่มใหม่ */ }
    return fresh()
  })
  useEffect(() => { localStorage.setItem(STORE, JSON.stringify(st)) }, [st])

  const player = Math.max(1, Math.min(d.levels, st.player))
  const rows = d.cats.map(c => {
    const cur = Math.max(c.start, Math.min(c.max, st.cur[c.t] ?? c.start))
    const cap = Math.min(c.max, player)
    const locked = player < c.start
    const want = st.tgt[c.t]
    const tgt = locked ? cur : Math.max(cur, Math.min(cap, want ?? cap))
    return { c, cur, cap, locked, tgt, custom: want != null, cost: costBetween(c, cur, tgt) }
  })
  const total = rows.reduce((a, r) => a + r.cost, 0)
  const toMax = rows.reduce((a, r) => a + costBetween(r.c, r.cur, r.c.max), 0)

  const set = (fn: (s: CalcState) => CalcState) => setSt(s => fn(s))
  const setCur = (t: string, lv: number) => { play(SFX.tick); set(s => ({ ...s, cur: { ...s.cur, [t]: lv } })) }
  const setTgt = (t: string, lv: number | null) => { play(SFX.tick); set(s => ({ ...s, tgt: { ...s.tgt, [t]: lv } })) }

  return (
    <div id="calc" className={anchor}>
      <Section icon={UI.coin} title={T('คำนวณค่าอัพเกรด', 'Upgrade calculator')}
        right={<span className="text-[12px] text-gray-400">{T('บันทึกไว้ในเครื่องนี้', 'Saved on this device')}</span>}>
        {/* ยอดรวม — แถวเต็มกว้าง */}
        <TotalBar total={total} toMax={toMax} upgrading={rows.filter(r => r.cost > 0).length} cats={d.cats.length} T={T} />

        {/* เลเวลผู้เล่น | ตั้งเลเวลทุกหมวด (สไตล์เดียวกับ /exp-calculator) */}
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <PlayerPanel player={player} d={d} lang={lang} T={T} unlocked={rows.filter(r => !r.locked).length} maxed={rows.filter(r => r.cur >= r.c.max).length}
            onChange={lv => { play(SFX.tick); set(s => ({ ...s, player: lv })) }} />
          <SetAllPanel d={d} lang={lang} T={T}
            onSetAll={lv => { play(SFX.click); set(s => ({ ...s, cur: Object.fromEntries(d.cats.map(c => [c.t, Math.max(c.start, Math.min(c.max, lv))])) })) }}
            onReset={() => { play(SFX.reset); setSt(fresh()) }} />
        </div>

        {/* การ์ดอัพเกรดแต่ละหมวด (แบบ upgrade.psd) */}
        <ul className="mt-3 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3">
          {rows.map(r => (
            <li key={r.c.t} className="mx-auto w-full max-w-[423px] min-w-0">
              <UpgradeCard r={r} d={d} lang={lang} T={T} onCur={lv => setCur(r.c.t, lv)} onTgt={lv => setTgt(r.c.t, lv)} />
            </li>
          ))}
        </ul>

      </Section>
    </div>
  )
}

// ── ระดับ: ปลดล็อก / ตันที่ระดับไหน ──

function Timeline({ d, lang, T }: { d: MachineUpgradeData; lang: L; T: Tfn }) {
  return (
    <div id="tiers" className={anchor}>
      <Section icon={<span className="material-icons-round text-[24px] text-amber-300">military_tech</span>} title={T('แต่ละระดับปลดล็อกอะไร', 'What each tier unlocks')}
        right={<span className="inline-flex items-center gap-1 text-[12px] text-gray-400"><span className="material-icons-round text-[15px] text-emerald-300">redeem</span>{T('เลเวลแรกของระดับ = ฟรี', 'First level of a tier is free')}</span>}>
        <ol className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">
          {d.tiers.map((t, i) => {
            const lo = i * PER + 1, hi = (i + 1) * PER
            const opens = d.cats.filter(c => Math.max(1, c.start) >= lo && Math.max(1, c.start) <= hi)
            const ends = d.cats.filter(c => c.max === hi)
            const b = badge(t.k), acc = TIER_ACCENT[t.k], st = TIER_STYLE[t.k]
            return (
              <li key={t.k} className="relative flex flex-col overflow-hidden rounded-2xl bg-[#17111f] ring-1 ring-white/10"
                style={{ boxShadow: `inset 3px 0 0 ${acc}` }}>
                {/* หัวการ์ด: ป้ายระดับ · ชื่อ · ช่วงเลเวล · ลำดับขั้น */}
                <div className="flex h-[64px] items-center gap-3 border-b border-white/[0.06] pl-4 pr-3"
                  style={{ backgroundImage: `linear-gradient(90deg, ${acc}2e, transparent 75%)` }}>
                  {b && <GameIcon icon={b} className="h-11 w-10 shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />}
                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-[family-name:var(--font-line)] text-[16px] leading-tight ${st.text}`}>{pickText(t.n, lang)}</p>
                    <p className="mt-0.5 text-[11.5px] tabular-nums text-gray-400">
                      {T('เลเวลรวม', 'Overall')} <span className="font-semibold text-gray-200">{lo}–{hi}</span>
                      {t.k !== 'N' && <><span className="mx-1.5 text-gray-600">·</span>{lvLabel(lo)}–{lvLabel(hi)}</>}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-300 ring-1 ring-white/10">{i + 1}/{d.tiers.length}</span>
                </div>
                {/* เนื้อหา: ปลดล็อก + ตันที่ระดับนี้ */}
                <div className="flex flex-1 flex-col gap-3 p-3 pl-4">
                  <TierGroup icon="lock_open" tone="text-emerald-300" label={T('ปลดล็อก', 'Unlocks')} count={opens.length} cats={opens} lang={lang}
                    empty={T('ไม่มีหมวดใหม่', 'No new categories')} />
                  {ends.length > 0 && (
                    <TierGroup icon="workspace_premium" tone="text-amber-300" label={T(`ตันที่ ${lvLabel(hi)}`, `Maxes at ${lvLabel(hi)}`)} count={ends.length} cats={ends} lang={lang} />
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </Section>
    </div>
  )
}

/** กลุ่มหมวดในการ์ดระดับ: หัวข้อ + จำนวน · หมวดเรียงกริด 2 คอลัมน์ ขนาดเท่ากันทุกชิ้น */
function TierGroup({ icon, tone, label, count, cats, lang, empty }: {
  icon: string; tone: string; label: string; count: number; cats: MuCat[]; lang: L; empty?: string
}) {
  return (
    <div>
      <p className={`mb-1.5 flex items-center gap-1 text-[12px] font-semibold ${tone}`}>
        <span className="material-icons-round text-[16px]">{icon}</span>{label}
        <span className="ml-auto text-[11px] font-normal tabular-nums text-gray-500">{count}</span>
      </p>
      {cats.length ? (
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-1.5">
          {cats.map(c => <CatPill key={c.t} c={c} lang={lang} />)}
        </ul>
      ) : <p className="rounded-xl bg-white/[0.03] px-2.5 py-2 text-[12px] text-gray-500 ring-1 ring-white/[0.06]">{empty}</p>}
    </div>
  )
}

function CatPill({ c, lang }: { c: MuCat; lang: L }) {
  const name = catName(c, lang)
  return (
    <li className="flex min-h-[42px] min-w-0 items-center gap-1.5 rounded-xl bg-white/[0.04] py-1 pl-1 pr-2 ring-1 ring-white/[0.08]" title={name}>
      <GameIcon icon={catIcon(c)} className="h-8 w-8 shrink-0" />
      <span className="line-clamp-2 min-w-0 text-[12px] leading-[1.3] text-gray-100">{name}</span>
    </li>
  )
}
