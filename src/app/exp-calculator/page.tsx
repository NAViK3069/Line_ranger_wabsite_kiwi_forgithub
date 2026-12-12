'use client'

// ====================================================
// /exp-calculator — คำนวณ EXP ผู้เล่น
//   ข้อมูล: /api/exp-calculator (src/lib/expCalc.ts) — ข้อมูลเกมจริงทั้งหมด
//     levels[L-1] = EXP ที่ต้องใช้จากเลเวลรวม L → L+1 · เลเวลรวม = ระดับ × 99 + เลเวลในระดับ
//     ด่านที่ให้ EXP: สเตจหลัก (ปกติ / Hard / Extreme) · สเตจพิเศษ · สเตจจุติ — ขนนก + EXP ต่อรอบ
//   ผู้เล่นเห็นเลเวลแบบในเกม: ระดับ (Normal → Super Legend) + เลเวล 1–99 + หลอด
//     → ป้ายเลเวลชุดเดียวกับ /lobby (LevelBadge) ทั้งตอนนี้และหลังฟาร์ม
//   ด่าน: เพิ่มได้หลายด่าน (ปุ่ม +) แต่ละด่านใส่จำนวนครั้ง · ผลรวม = ขนนก / EXP / เลเวลหลังได้ EXP
//   บัฟ (เปิดพร้อมกันได้): สมบัติ +9% (ค่าเริ่ม = เปิด) · กระป๋องบูสเตอร์ +50% · วันพิเศษ EXP x2
//   จำค่าที่ใส่ไว้ใน localStorage (เปิดหน้าใหม่ได้ค่าเดิม)
// ====================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch, LERICO_ORIGIN } from '@/lib/staticApi'
import type { TIcon } from '@/lib/infinityTower'
import type { ExpCalcData, ExpCat } from '@/lib/expCalc'
import { PROFILE_TIERS } from '../lobby/profile'
import { TIER_ORDER, TIER_STYLE } from '../machine-upgrade-book/MuParts'
import SiteHeader from '@/components/SiteHeader'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, tx, type L } from '../main-stage/StageParts'
import LevelBadge from './LevelBadge'
import StagePicker, { spBtnOf, Thumb } from './StagePicker'
import { SpBtnArt } from '../special-stage/PlanetLayer'
import { LevelArt } from '../advent-stage/LevelChoice'
import type { AdvDiff } from '@/lib/adventStage'
import { StageBtnArt, btnFor } from '../main-stage/StageBtn'
import { CAT, diffOf, findStage, IC, stageLabel, type Tfn } from './stages'
import { SFX } from '@/contexts/SoundContext'

/** เลเวลต่อระดับ (594 = 6 ระดับ × 99) */
const PER_TIER = 99
const STORE_KEY = 'kiwi:exp-calc:v1'

/** สูตร EXP ผู้เล่นต่อรอบ (ตามที่ผู้ใช้ให้มา — ห้ามแก้) · bonusPercent = บัฟสมบัติ (9 หรือ 0) */
function playerExp(baseExp: number, doubleExpDay: boolean, expBoostCan: boolean, bonusPercent: number) {
  return Math.round(baseExp * (doubleExpDay ? 2 : 1) * (expBoostCan ? 1.5 : 1) * (1 + bonusPercent / 100))
}

/** เลเวลรวมหลังได้ EXP เพิ่ม — levels[L-1] = EXP ที่ต้องใช้จาก L → L+1 */
function levelAfter(levels: number[], maxLevel: number, level: number, have: number) {
  let lv = level, rest = have
  while (lv < maxLevel && levels[lv - 1] != null && rest >= levels[lv - 1]) { rest -= levels[lv - 1]; lv++ }
  const need = lv < maxLevel ? levels[lv - 1] ?? null : null
  return { level: lv, rest, need }
}
/** รูบี้จากการเลื่อนเลเวล: ถึงเลเวล from+1 … to (ruby[L-1] = รูบี้ตอนถึงเลเวล L) */
function rubyBetween(ruby: number[] | undefined, from: number, to: number) {
  let n = 0
  if (ruby) for (let L = from + 1; L <= to; L++) n += ruby[L - 1] ?? 0
  return n
}
const splitLevel = (total: number) => ({ tier: Math.floor((total - 1) / PER_TIER), lv: ((total - 1) % PER_TIER) + 1 })

const TIER_TH = ['ธรรมดา', 'มาสเตอร์', 'ซุปเปอร์มาสเตอร์', 'อัลตร้า', 'เลเจนด์', 'ซุปเปอร์เลเจนด์']

interface Entry { id: number; cat: ExpCat; stage: string; times: string }
interface Saved { tier: number; lv: number; gauge?: number; exp?: number; treasure: boolean; boostCan: boolean; doubleDay: boolean; entries: Entry[] }

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
const toInt = (v: string, min: number, max: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? clamp(n, min, max) : min }
function duration(ms: number, T: Tfn) {
  const m = Math.round(ms / 60000)
  if (m < 60) return `${m} ${T('นาที', 'min')}`
  const h = Math.floor(m / 60), d = Math.floor(h / 24)
  if (d >= 1) return `${d} ${T('วัน', 'd')} ${h % 24} ${T('ชม.', 'h')}`
  return `${h} ${T('ชม.', 'h')} ${m % 60} ${T('นาที', 'min')}`
}

export default function ExpCalculatorPage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useCallback((th, en) => (lang === 'th' ? th : en), [lang])

  const [data, setData] = useState<ExpCalcData | null>(null)
  const [failed, setFailed] = useState(false)

  const [tier, setTier] = useState(0)
  const [lvText, setLvText] = useState('1')
  /** EXP ที่มีอยู่ในเลเวลนี้ (ข้อความในช่อง — ตัวเลขล้วน) · หลอด % คิดจากค่านี้ */
  const [expText, setExpText] = useState('0')
  const [treasure, setTreasure] = useState(true)
  const [boostCan, setBoostCan] = useState(false)
  const [doubleDay, setDoubleDay] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([])
  const [picking, setPicking] = useState(false)
  /** ปุ่มเป้า: id ของด่านที่เปิดหน้าต่างเลเวลเป้าหมายอยู่ */
  const [targetFor, setTargetFor] = useState<number | null>(null)
  const [restored, setRestored] = useState(false)

  useEffect(() => {
    apiFetch('/api/exp-calculator').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: ExpCalcData) => {
        // ข้อมูลยังไม่ถูก emit (ยังไม่รัน Daily Data หลังเพิ่มหน้านี้) / รูปแบบเก่า → แจ้งว่าโหลดไม่ได้
        if (!d?.levels?.length || !d.cats?.normal?.length) throw new Error('empty')
        setData(d)
        let saved: Saved | null = null
        try { saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') } catch { /* ค่าเสีย = เริ่มใหม่ */ }
        if (saved) {
          setTier(clamp(saved.tier | 0, 0, PROFILE_TIERS.length - 1)); setLvText(String(clamp(saved.lv | 0, 1, PER_TIER)))
          setExpText(String(Math.max(0, Math.floor(Number(saved.exp ?? 0)) || 0))); setTreasure(!!saved.treasure); setBoostCan(!!saved.boostCan); setDoubleDay(!!saved.doubleDay)
          setEntries((saved.entries ?? []).filter(e => findStage(d, e.cat, e.stage)))
        } else {
          // ครั้งแรก: ด่านสุดท้ายของสเตจหลักปกติ (ด่านที่คนฟาร์มบ่อย)
          const last = d.cats.normal[d.cats.normal.length - 1]
          const st = last?.stages[last.stages.length - 1]
          if (st) setEntries([{ id: 1, cat: 'normal', stage: st.c, times: '10' }])
        }
        setRestored(true)
      }).catch(() => setFailed(true))
  }, [])

  const lv = toInt(lvText, 1, PER_TIER)
  useEffect(() => {
    if (!restored) return
    const s: Saved = { tier, lv, exp: Number(expText) || 0, treasure, boostCan, doubleDay, entries }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)) } catch { /* โหมดส่วนตัว */ }
  }, [restored, tier, lv, expText, treasure, boostCan, doubleDay, entries])

  const maxLevel = data?.maxLevel ?? PER_TIER * PROFILE_TIERS.length
  const curTotal = clamp(tier * PER_TIER + lv, 1, maxLevel)

  const calc = useMemo(() => {
    if (!data) return null
    const need0 = data.levels[curTotal - 1] ?? 0
    // เปลี่ยนระดับ/เลเวลแล้ว EXP เดิมอาจเกินหลอดของเลเวลใหม่ → ตัดไว้ที่ need − 1 (ไม่แก้ค่าในช่อง)
    const startExp = curTotal < maxLevel ? clamp(Math.floor(Number(expText) || 0), 0, Math.max(0, need0 - 1)) : 0
    const rows = entries.map(e => {
      const f = findStage(data, e.cat, e.stage)
      const times = toInt(e.times, 0, 9_999_999)
      const perRun = f ? playerExp(f.stage.e, doubleDay, boostCan, treasure ? 9 : 0) : 0
      return { e, f, times, perRun, exp: perRun * times, feathers: (f?.stage.h ?? 0) * times, coin: (f?.stage.g ?? 0) * times }
    })
    const totalExp = rows.reduce((n, r) => n + r.exp, 0)
    const feathers = rows.reduce((n, r) => n + r.feathers, 0)
    const coin = rows.reduce((n, r) => n + r.coin, 0)
    const after = levelAfter(data.levels, maxLevel, curTotal, startExp + totalExp)
    const ruby = rubyBetween(data.ruby, curTotal, after.level)
    return { rows, totalExp, feathers, coin, ruby, after, startExp, need0 }
  }, [data, entries, curTotal, maxLevel, expText, doubleDay, boostCan, treasure])

  const nextId = () => entries.reduce((m, e) => Math.max(m, e.id), 0) + 1
  const addStage = (cat: ExpCat, stage: string) => { setEntries(es => [...es, { id: nextId(), cat, stage, times: '1' }]); setPicking(false) }
  const setTimes = (id: number, times: string) => setEntries(es => es.map(e => (e.id === id ? { ...e, times } : e)))
  const remove = (id: number) => { setEntries(es => es.filter(e => e.id !== id)); setTargetFor(t => (t === id ? null : t)) }

  const after = calc ? splitLevel(calc.after.level) : null
  const gauge = calc && calc.need0 > 0 ? (calc.startExp / calc.need0) * 100 : 0
  const setGaugePct = (pct: number) => { if (calc) setExpText(String(Math.min(Math.max(0, calc.need0 - 1), Math.round((calc.need0 * pct) / 100)))) }
  const afterGauge = calc ? (calc.after.need ? (calc.after.rest / calc.after.need) * 100 : 100) : 0
  const gained = calc ? calc.after.level - curTotal : 0
  const isMax = calc?.after.need == null
  /** ข้อมูลรุ่นใหม่ (มีรูบี้ต่อเลเวล + เงินต่อรอบ) — รุ่นเก่ายังไม่ emit → ซ่อนรูบี้/เงิน */
  const rewards = Array.isArray(data?.ruby)

  const buffs = [
    { on: treasure, set: setTreasure, th: 'บัฟสมบัติ', en: 'Treasure buff', tag: '+9%', icon: { url: `${LERICO_ORIGIN}/res/ar13_keyitem/ar13_c.png` } as TIcon, tone: 'from-amber-300 to-orange-500', ring: 'ring-amber-300/60' },
    { on: boostCan, set: setBoostCan, th: 'กระป๋องบูสเตอร์', en: 'Booster can', tag: '+50%', icon: IC.can, tone: 'from-sky-300 to-blue-600', ring: 'ring-sky-300/60' },
    { on: doubleDay, set: setDoubleDay, th: 'วันพิเศษ EXP x2', en: 'Double EXP day', tag: '+100%', icon: IC.exp, tone: 'from-fuchsia-400 to-pink-600', ring: 'ring-fuchsia-300/60' },
  ]
  const mult = (doubleDay ? 2 : 1) * (boostCan ? 1.5 : 1) * (treasure ? 1.09 : 1)

  return (
    <div className="relative min-h-screen pb-28 sm:pb-12">
      <SiteHeader icon="/home-icons/mission-exp-calculator.webp" title="EXP Calculator" />

      <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-3 sm:pt-5 space-y-3 sm:space-y-4">
        {failed && <p className="py-16 text-center text-gray-300">{T('โหลดข้อมูลคำนวณ EXP ไม่ได้', 'Could not load the EXP data')}</p>}
        {!data && !failed && (
          <>
            <div className="h-[260px] rounded-3xl bg-white/[0.04] animate-pulse" />
            <div className="h-[140px] rounded-3xl bg-white/[0.04] animate-pulse" />
          </>
        )}

        {data && calc && after && (
          <>
            {/* ── ผลลัพธ์: ป้ายเลเวลตอนนี้ → หลังฟาร์ม ── */}
            <section className="relative overflow-hidden rounded-3xl border border-white/10 p-3 sm:p-5" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #3a2366 0%, #1c1230 55%, #140d22 100%)' }}>
              <div aria-hidden className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[420px] h-[220px] rounded-full bg-amber-300/10 blur-3xl" />
              {/* ตอนนี้ → หลังฟาร์ม · มือถือ: ป้ายเลเวลอย่างเดียว · จอใหญ่: ป้ายโปรไฟล์เต็ม (แบบ /lobby) · คอลัมน์ขนาดคงที่ ตัวเลขเปลี่ยนแล้วไม่เลื่อน */}
              <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 max-w-md sm:max-w-none mx-auto">
                <LevelSide label={T('ตอนนี้', 'Now')} tierKey={PROFILE_TIERS[tier].key} tierName={T(TIER_TH[tier], PROFILE_TIERS[tier].label)} lv={lv} gauge={gauge} />
                <div className="flex flex-col items-center gap-1.5 w-[76px] sm:w-[136px]">
                  <span className="material-icons-round text-[28px] sm:text-[38px] text-amber-300 drop-shadow-[0_0_12px_rgba(252,211,77,0.5)]">double_arrow</span>
                  <span className={`max-w-full truncate rounded-full px-2 py-0.5 text-[11px] sm:text-[13px] font-bold tabular-nums ring-1 whitespace-nowrap ${gained > 0 ? 'bg-amber-400/20 text-amber-100 ring-amber-300/50' : 'bg-white/5 text-gray-400 ring-white/10'}`}>
                    +{gained} {T('เลเวล', gained === 1 ? 'level' : 'levels')}
                  </span>
                  {/* รูบี้ที่ได้ตอนเลื่อนเลเวล (ตอนนี้ → หลังฟาร์ม) */}
                  {rewards && (
                    <span title={T('รูบี้ที่ได้จากการเลื่อนเลเวล', 'Rubies from level-ups')}
                      className={`max-w-full inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap text-[12px] sm:text-[14px] font-bold tabular-nums ${calc.ruby > 0 ? 'text-white' : 'text-gray-500'}`}>
                      <GameIcon icon={IC.ruby} className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${calc.ruby > 0 ? '' : 'grayscale opacity-50'}`} />
                      <span className="truncate">+{fmt(calc.ruby)}</span>
                    </span>
                  )}
                </div>
                <LevelSide label={T('หลังฟาร์ม', 'After')} tierKey={PROFILE_TIERS[after.tier].key} tierName={T(TIER_TH[after.tier], PROFILE_TIERS[after.tier].label)} lv={after.lv} gauge={afterGauge} glow />
              </div>

              {/* มือถือ: ขนนก | เงิน · EXP เต็มแถว (เลขยาว) · หลอดเต็มแถว — จอใหญ่: ขนนก | EXP | เงิน · หลอดเต็มแถว */}
              <div className="relative mt-3 sm:mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                <Stat icon={<GameIcon icon={IC.heart} className="w-5 h-5" />} label={T('ขนนกที่ใช้ทั้งหมด', 'Total feathers')} value={fmt(calc.feathers)}
                  sub={data.heartRegenMs > 0 && calc.feathers > 0 ? `${T('ฟื้นเองครบใน', 'Regen time')} ≈ ${duration(calc.feathers * data.heartRegenMs, T)}` : undefined} />
                <Stat icon={<GameIcon icon={IC.exp} className="w-5 h-5" />} label={T('EXP ที่ได้ทั้งหมด', 'Total EXP')} value={fmt(calc.totalExp)}
                  sub={`×${Math.round(mult * 1000) / 1000} ${T('จากบัฟ', 'from buffs')}`} className={rewards ? 'order-3 sm:order-none col-span-2 sm:col-span-1' : ''} />
                {rewards && (
                  <Stat icon={<GameIcon icon={IC.coin} className="w-5 h-5" />} label={T('เงินที่ได้ทั้งหมด', 'Total coins')} value={fmt(calc.coin)}
                    sub={T('ไม่รวมบัฟเงิน', 'No coin buffs')} className="order-2 sm:order-none" />
                )}
                <div className={`${rewards ? 'order-4 sm:order-none col-span-2 sm:col-span-3' : 'col-span-2 sm:col-span-1'} h-[84px] sm:h-[92px] flex flex-col justify-center rounded-2xl bg-black/30 ring-1 ring-white/10 px-3 min-w-0`}>
                  <span className="flex items-center gap-1.5 text-[12px] text-gray-400 whitespace-nowrap"><span className="material-icons-round text-[18px] text-amber-300">trending_up</span>{T('หลอดเลเวลถัดไป', 'Next level')}</span>
                  {/* MAX กับหลอดใช้ความสูงเท่ากัน (สามแถว) — สลับกันแล้วการ์ดไม่ยืด/หด */}
                  <span className="block mt-0.5 h-[22px] text-[15px] font-bold text-white tabular-nums truncate">
                    {isMax ? <span className="text-amber-200">MAX</span> : <>{fmt(calc.after.rest)} <span className="text-gray-500 font-normal">/ {fmt(calc.after.need!)}</span></>}
                  </span>
                  <div className="mt-1 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 transition-[width] duration-200" style={{ width: `${isMax ? 100 : clamp(afterGauge, 0, 100)}%` }} /></div>
                  <span className="block mt-1 h-[16px] text-[11.5px] text-gray-400 tabular-nums truncate">
                    {isMax ? T('เลเวลสูงสุดแล้ว', 'Max level reached') : `${T('ขาดอีก', 'Need')} ${fmt(calc.after.need! - calc.after.rest)} EXP`}
                  </span>
                </div>
              </div>
            </section>

            {/* ── เลเวลตอนนี้: ระดับ + เลเวล + หลอด ── */}
            <section className="rounded-3xl border border-white/10 bg-[#181026]/95 p-3 sm:p-4 space-y-3">
              <h2 className="flex items-center gap-2 font-[family-name:var(--font-line)] text-[16px] text-white">
                <GameIcon icon={IC.medal} className="w-6 h-6 shrink-0" />{T('เลเวลของคุณตอนนี้', 'Your current level')}
              </h2>
              <div role="group" aria-label={T('ระดับ', 'Rank')} className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {PROFILE_TIERS.map((t, i) => <TierBtn key={t.key} i={i} on={tier === i} onClick={() => setTier(i)} T={T} />)}
              </div>
              {/* มือถือ: แถวละช่อง ป้ายชื่อคอลัมน์เดียวกัน · จอใหญ่: สามช่องในแถวเดียว */}
              <div className="grid grid-cols-[56px_minmax(0,1fr)] sm:grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 sm:gap-x-6">
                <div className="contents sm:flex sm:items-center sm:gap-2">
                  <span className="text-[13px] text-gray-300">{T('เลเวล', 'Level')}</span>
                  <div><Stepper value={lvText} onChange={setLvText} onBlur={() => setLvText(String(lv))} min={1} max={PER_TIER}
                    label={T('เลเวล', 'Level')} T={T} /></div>
                </div>
                {/* หลอด: ลากเป็น % หรือพิมพ์ EXP ตรงๆ — สองช่องผูกกัน (ค่าจริงเก็บเป็น EXP) */}
                <label className="contents sm:flex sm:items-center sm:gap-2.5">
                  <span className="text-[13px] text-gray-300">{T('หลอด', 'Gauge')}</span>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input type="range" min={0} max={100} step={1} value={Math.floor(gauge)} onChange={e => setGaugePct(Number(e.target.value))}
                      disabled={curTotal >= maxLevel} aria-label={T('หลอด %', 'Gauge %')}
                      className="flex-1 sm:flex-none sm:w-32 min-w-0 h-1.5 cursor-pointer accent-amber-300 disabled:opacity-30" />
                    <span className="w-9 shrink-0 text-right text-[13px] font-semibold tabular-nums text-white">{Math.floor(gauge)}%</span>
                  </span>
                </label>
                <label className="contents sm:flex sm:items-center sm:gap-2 sm:min-w-0">
                  <span className="inline-flex items-center gap-1 text-[13px] text-gray-300"><GameIcon icon={IC.exp} className="w-4 h-4" />EXP</span>
                  <span className="flex items-center gap-2 min-w-0">
                    <input type="text" inputMode="numeric" value={expText ? fmt(Number(expText)) : ''} placeholder="0"
                      disabled={curTotal >= maxLevel} aria-label={T('EXP ที่มีในเลเวลนี้', 'EXP into this level')}
                      onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(0, 15); setExpText(d) }}
                      onBlur={() => setExpText(String(calc.startExp))}
                      className="flex-1 sm:flex-none sm:w-40 min-w-0 h-10 rounded-xl bg-black/40 px-3 text-right text-[15px] font-bold tabular-nums text-white ring-1 ring-white/10 outline-none disabled:opacity-30" />
                    {curTotal < maxLevel
                      ? <span className="shrink-0 text-[12px] tabular-nums text-gray-500 whitespace-nowrap">/ {fmt(calc.need0)}</span>
                      : <span className="shrink-0 text-[12px] text-amber-200">MAX</span>}
                  </span>
                </label>
              </div>
            </section>

            {/* ── บัฟ (เปิดพร้อมกันได้) ── */}
            <section className="rounded-3xl border border-white/10 bg-[#181026]/95 p-3 sm:p-4">
              <h2 className="flex items-center gap-2 font-[family-name:var(--font-line)] text-[16px] text-white mb-2.5">
                <GameIcon icon={IC.can} className="w-6 h-6 shrink-0" />{T('บัฟ EXP', 'EXP buffs')}
                <span className="ml-auto text-[12px] font-sans text-gray-500">{T('เปิดพร้อมกันได้', 'Stackable')}</span>
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {buffs.map(b => (
                  <button key={b.tag} onClick={() => b.set(!b.on)} aria-pressed={b.on}
                    className={`relative h-full flex flex-col sm:flex-row items-center justify-start sm:items-center gap-1.5 sm:gap-3 rounded-2xl p-2.5 sm:px-3 text-center sm:text-left ring-1 transition-all active:scale-[0.98] ${b.on ? `bg-white/[0.08] ${b.ring} shadow-[0_6px_20px_-10px_rgba(255,255,255,0.35)]` : 'bg-white/[0.02] ring-white/10 hover:bg-white/[0.05]'}`}>
                    {/* ภาพของเกม: สมบัติสว่านเลเซอร์อเนกประสงค์ (ar13 · ความสามารถ เพิ่ม EXP) · กระป๋องบูสเตอร์ · EXP */}
                    <span className={`shrink-0 flex items-center justify-center w-11 h-11 transition ${b.on ? 'drop-shadow-[0_3px_6px_rgba(0,0,0,0.5)]' : 'grayscale opacity-40'}`}>
                      <GameIcon icon={b.icon} className="w-full h-full" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[12px] sm:text-[14px] font-semibold leading-tight min-h-[2lh] sm:min-h-0 ${b.on ? 'text-white' : 'text-gray-400'}`}>{T(b.th, b.en)}</span>
                      <span className={`block text-[12px] font-bold ${b.on ? 'text-amber-200' : 'text-gray-600'}`}>{b.tag}</span>
                    </span>
                    <span aria-hidden className={`hidden sm:block relative shrink-0 w-10 h-6 rounded-full transition-colors ${b.on ? 'bg-emerald-400' : 'bg-white/15'}`}>
                      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${b.on ? 'translate-x-4' : ''}`} />
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* ── ด่านที่จะเล่น ── */}
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 px-1 font-[family-name:var(--font-line)] text-[16px] text-white">
                <span className="material-icons-round text-[20px] text-emerald-300">flag</span>{T('ด่านที่จะเล่น', 'Stages to play')}
                {calc.rows.length > 0 && <span className="text-[12px] font-sans text-gray-500">{calc.rows.length} {T('ด่าน', calc.rows.length === 1 ? 'stage' : 'stages')}</span>}
              </h2>
              {calc.rows.map(({ e, f, perRun, exp, feathers, coin }) => f && (
                <StageCard key={e.id} cat={e.cat} f={f} perRun={perRun} exp={exp} feathers={feathers} coin={rewards ? coin : null} times={e.times}
                  onTimes={v => setTimes(e.id, v)} onRemove={() => remove(e.id)} lang={lang} T={T}
                  canTarget={perRun > 0 && curTotal < maxLevel} onTarget={() => setTargetFor(e.id)} />
              ))}
              <button data-sound={SFX.open} onClick={() => setPicking(true)}
                className="group w-full flex flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-white/20 bg-white/[0.02] py-6 sm:py-8 text-gray-400 hover:border-amber-300/60 hover:bg-amber-300/[0.04] hover:text-amber-100 transition-colors">
                <span className="flex items-center justify-center w-12 h-12 rounded-full bg-white/[0.06] ring-1 ring-white/15 group-hover:bg-amber-300/20 group-hover:ring-amber-300/50 transition">
                  <span className="material-icons-round text-[30px]">add</span>
                </span>
                <span className="text-[13px] font-semibold">{T('เพิ่มด่าน', 'Add a stage')}</span>
                <span className="text-[11.5px] text-gray-500">{T('สเตจหลัก · สเตจพิเศษ · สเตจจุติ', 'Main · Special · Advent')}</span>
              </button>
            </section>
          </>
        )}
      </main>

      {/* สรุปติดล่างจอ (มือถือ) — เลื่อนไปแก้ด่านด้านล่างแล้วยังเห็นผล */}
      {data && calc && after && (
        <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#120a20]/95 backdrop-blur px-4 py-2.5 flex items-center gap-3">
          <span className="font-[family-name:var(--font-line)] text-[15px] text-white whitespace-nowrap">
            Lv.{lv} <span className="text-amber-300">→</span> <span className="text-amber-200">{T(TIER_TH[after.tier], PROFILE_TIERS[after.tier].label)} {after.lv}</span>
          </span>
          <span className="ml-auto text-right text-[11.5px] leading-tight text-gray-400">
            <span className="flex items-center justify-end gap-1"><GameIcon icon={IC.exp} className="w-3.5 h-3.5" /><span className="text-white font-semibold">{fmt(calc.totalExp)}</span></span>
            <span className="flex items-center justify-end gap-1"><GameIcon icon={IC.heart} className="w-3.5 h-3.5" />{fmt(calc.feathers)}</span>
          </span>
        </div>
      )}

      {(() => {
        const row = targetFor != null ? calc?.rows.find(r => r.e.id === targetFor) : undefined
        if (!data || !calc || !row?.f || row.perRun <= 0 || curTotal >= maxLevel) return null
        return (
          <TargetDialog levels={data.levels} maxLevel={maxLevel} cur={curTotal} startExp={calc.startExp}
            others={calc.totalExp - row.exp} perRun={row.perRun} featherPerRun={row.f.stage.h}
            ruby={data.ruby} coinPerRun={Array.isArray(data.ruby) ? row.f.stage.g ?? 0 : null}
            stageName={`${tx(row.f.group.name, lang)} · ${stageLabel(row.e.cat, row.f.stage, T)}`}
            initial={calc.after.level > curTotal ? calc.after.level : curTotal + 1}
            onConfirm={n => { setTimes(row.e.id, String(n)); setTargetFor(null) }} onClose={() => setTargetFor(null)} T={T} />
        )
      })()}

      {picking && data && <StagePicker data={data} lang={lang} T={T} onPick={addStage} onClose={() => setPicking(false)} />}
    </div>
  )
}

/** ป้ายระดับของเกม (level_badge_*.png ชุดเดียวกับ /machine-upgrade-book · ธรรมดาไม่มีป้าย) */
const TIER_BADGE: (TIcon | null)[] = [null, 'master', 'super', 'ultra', 'legend', 'superlegend'].map(b => (b ? { atlas: 'mucom', frame: `level_badge_${b}.png` } : null))
/** ชื่อบนปุ่ม (สั้น ไม่ให้ตัดคำ) — ชื่อเต็มอยู่ใน title */
const TIER_BTN: [string, string][] = [['ธรรมดา', 'Normal'], ['มาสเตอร์', 'Master'], ['ซุปเปอร์', 'Super'], ['อัลตร้า', 'Ultra'], ['เลเจนด์', 'Legend'], ['ซ.เลเจนด์', 'S.Legend']]

/** ปุ่มระดับ — ป้ายระดับด้านหน้า + เลือกแล้วพื้นสีประจำระดับ ขอบสว่าง เงาเรือง (แบบ /machine-upgrade-book) */
function TierBtn({ i, on, disabled, onClick, T }: { i: number; on: boolean; disabled?: boolean; onClick: () => void; T: Tfn }) {
  const st = TIER_STYLE[TIER_ORDER[i]], b = TIER_BADGE[i]
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} title={T(TIER_TH[i], PROFILE_TIERS[i].label)}
      className={`relative flex h-10 min-w-0 items-center justify-center gap-1 overflow-hidden rounded-xl px-1 text-[12.5px] font-semibold leading-tight ring-1 transition active:scale-95 disabled:pointer-events-none disabled:opacity-25 ${on ? `${st.ring} ring-2 text-white shadow-[0_4px_14px_-6px_rgba(255,255,255,0.45)]` : 'bg-white/[0.03] text-gray-400 ring-white/10 hover:bg-white/[0.07]'}`}>
      {on && <span className={`absolute inset-0 ${st.chip}`} />}
      {b && <GameIcon icon={b} className="relative h-7 w-6 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)]" />}
      <span className="relative truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">{T(...TIER_BTN[i])}</span>
    </button>
  )
}

/** ป้ายเลเวล (ตอนนี้ / หลังฟาร์ม) + ชื่อระดับและเลเวลใต้ป้าย — กว้างคงที่ */
function LevelSide({ label, tierKey, tierName, lv, gauge, glow }: {
  label: string; tierKey: (typeof PROFILE_TIERS)[number]['key']; tierName: string; lv: number; gauge: number; glow?: boolean
}) {
  return (
    <div className="flex flex-col items-center min-w-0">
      <span className={`mb-1 text-[11px] sm:text-[12px] font-semibold uppercase tracking-wider ${glow ? 'text-amber-200/80' : 'text-gray-400'}`}>{label}</span>
      <div className="relative">
        {glow && <div aria-hidden className="absolute inset-2 sm:inset-4 rounded-full bg-amber-300/25 sm:bg-amber-300/20 blur-2xl" />}
        <LevelBadge badge tier={tierKey} level={lv} gauge={gauge} size={84} className="relative sm:hidden" />
        <LevelBadge tier={tierKey} level={lv} gauge={gauge} size={200} className="relative hidden sm:block" />
      </div>
      <span className={`sm:hidden mt-1 max-w-full truncate text-[12px] font-semibold ${glow ? 'text-amber-100' : 'text-gray-200'}`}>{tierName} {lv}</span>
    </div>
  )
}

/** การ์ดตัวเลขสรุป — สูงคงที่ ข้อความบรรทัดเดียว (ตัวเลขเปลี่ยนแล้วการ์ด/แถวไม่ขยับ) */
function Stat({ icon, label, value, sub, className = '' }: { icon: React.ReactNode; label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className={`h-[84px] sm:h-[92px] flex ${className} flex-col justify-center rounded-2xl bg-black/30 ring-1 ring-white/10 px-3 min-w-0`}>
      <span className="flex items-center gap-1.5 text-[12px] text-gray-400 whitespace-nowrap truncate">{icon}{label}</span>
      <span className="block mt-0.5 text-[20px] sm:text-[22px] font-bold text-white leading-tight tabular-nums truncate" title={value}>{value}</span>
      <span className="block h-[16px] text-[11.5px] text-gray-500 tabular-nums truncate" title={sub}>{sub ?? ''}</span>
    </div>
  )
}

/** ช่องตัวเลข − ค่า + · step10 = มีปุ่ม −10 / +10 ที่ขอบซ้าย/ขวาเพิ่ม (จำนวนครั้ง) */
function Stepper({ value, onChange, onBlur, min, max, label, T, wide, step10 }: {
  value: string; onChange: (v: string) => void; onBlur?: () => void; min: number; max: number; label: string; T: Tfn; wide?: boolean; step10?: boolean
}) {
  const n = toInt(value, min, max)
  const btn = 'shrink-0 w-9 h-10 flex items-center justify-center rounded-lg text-gray-200 hover:bg-white/10 active:scale-95 disabled:opacity-30'
  const btn10 = 'shrink-0 w-8 sm:w-9 h-10 flex items-center justify-center rounded-lg text-[12px] font-bold tabular-nums text-amber-200/90 hover:bg-white/10 active:scale-95 disabled:opacity-30'
  return (
    <div className={`${step10 ? 'flex w-full sm:inline-flex sm:w-auto' : 'inline-flex'} items-center rounded-xl bg-black/40 ring-1 ring-white/10`}>
      {step10 && (
        <button type="button" data-sound={SFX.tick} onClick={() => onChange(String(Math.max(min, n - 10)))} disabled={n <= min} aria-label={T('ลด 10', 'Decrease by 10')} className={`${btn10} border-r border-white/10 rounded-r-none`}>−10</button>
      )}
      <button type="button" data-sound={SFX.tick} onClick={() => onChange(String(Math.max(min, n - 1)))} disabled={n <= min} aria-label={T('ลด', 'Decrease')} className={btn}>
        <span className="material-icons-round text-[20px]">remove</span>
      </button>
      <input type="text" inputMode="numeric" value={value} aria-label={label}
        onChange={e => { const d = e.target.value.replace(/\D/g, ''); onChange(d ? String(Math.min(max, Number(d))) : '') }}
        onBlur={onBlur ?? (() => onChange(String(n)))}
        className={`${step10 ? 'flex-1 min-w-0 w-0 sm:flex-none sm:w-[84px]' : wide ? 'w-20' : 'w-12'} h-10 bg-transparent text-center text-[16px] font-bold text-white tabular-nums outline-none`} />
      <button type="button" data-sound={SFX.tick} onClick={() => onChange(String(Math.min(max, n + 1)))} disabled={n >= max} aria-label={T('เพิ่ม', 'Increase')} className={btn}>
        <span className="material-icons-round text-[20px]">add</span>
      </button>
      {step10 && (
        <button type="button" data-sound={SFX.tick} onClick={() => onChange(String(Math.min(max, n + 10)))} disabled={n >= max} aria-label={T('เพิ่ม 10', 'Increase by 10')} className={`${btn10} border-l border-white/10 rounded-l-none`}>+10</button>
      )}
    </div>
  )
}

function StageCard({ cat, f, perRun, exp, feathers, coin, times, onTimes, onRemove, canTarget, onTarget, lang, T }: {
  cat: ExpCat
  f: NonNullable<ReturnType<typeof findStage>>
  perRun: number; exp: number; feathers: number; times: string
  /** เงินรวมของด่านนี้ · null = ข้อมูลรุ่นเก่า (ไม่แสดง) */
  coin: number | null
  onTimes: (v: string) => void; onRemove: () => void
  canTarget: boolean; onTarget: () => void
  lang: L; T: Tfn
}) {
  const m = CAT[cat], s = f.stage, d = diffOf(s.d)
  const plate = s.n != null ? String(s.n) : s.l
  const isMain = m.family === 'main' && !!f.group.land && !!f.group.tower
  return (
    <div className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r ${m.card} via-[#1a1128]/95 to-[#181026]/95 p-2.5 sm:p-3`}>
      <button data-sound={SFX.reset} onClick={onRemove} aria-label={T('ลบด่านนี้', 'Remove this stage')}
        className="absolute top-2 right-2 z-10 w-8 h-8 flex items-center justify-center rounded-full text-gray-500 hover:bg-white/10 hover:text-rose-300">
        <span className="material-icons-round text-[20px]">close</span>
      </button>
      <div className="grid grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2.5">
        {isMain ? (
          // สเตจหลัก: ฉากพื้นที่ + ปุ่มด่านแบบหน้า /main-stage (ภาพเดียวกับในเกม)
          <div className="relative w-[96px] h-[80px] sm:w-[120px] sm:h-[100px] mr-2 mb-2">
            <Thumb g={f.group} cat={cat} className="w-full h-full" />
            <div className="absolute -right-3 -bottom-3 flex flex-col items-center drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]">
              <StageBtnArt b={btnFor(cat as 'normal' | 'hard' | 'extreme', f.group.season ?? 1)} no={s.n ?? 0} boss={!!s.b} className="w-[48px] sm:w-[56px]" />
              {s.b ? (
                <span className="-mt-1 rounded-full bg-black/75 px-1.5 text-[10px] leading-4 font-bold text-amber-200 ring-1 ring-amber-300/40">{s.n}</span>
              ) : null}
            </div>
          </div>
        ) : m.family === 'special' ? (
          // สเตจพิเศษ: ดาวของเกม + ปุ่มด่านแบบหน้า /special-stage (ด่านสุดท้าย = หัวกะโหลก)
          <div className="relative w-[96px] h-[80px] sm:w-[120px] sm:h-[100px] mr-2 mb-2">
            <Thumb g={f.group} cat={cat} className="w-full h-full" />
            <div className="absolute -right-3 -bottom-3 drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]">
              <SpBtnArt {...spBtnOf(f.group, s.c)} lit={!f.group.off} className="relative w-[52px] sm:w-[62px]" />
            </div>
          </div>
        ) : m.family === 'advent' && f.group.unit ? (
          // สเตจจุติ: ตัวเรนเจอร์จุติ + ปุ่มระดับของเกม
          <div className="relative w-[96px] h-[80px] sm:w-[120px] sm:h-[100px] mr-2 mb-2">
            {/* ตัวเรนเจอร์จุติ (<unit>-thum.png) — ไม่มีวิหาร */}
            <Thumb g={f.group} cat={cat} className="w-full h-full" />
            <div className="absolute -right-3 -bottom-3 drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]">
              <LevelArt diff={s.d as AdvDiff} name={d ? T(d.th, d.en) : ''} lang={lang} className="relative w-[44px] sm:w-[52px]" />
            </div>
          </div>
        ) : (
        <div className="relative">
          <Thumb g={f.group} cat={cat} className="w-[76px] h-[76px] sm:w-[92px] sm:h-[92px]" />
          {/* ป้ายเลขด่าน */}
          <span className="absolute -bottom-1.5 -right-1.5 min-w-[34px] h-[34px] px-1 flex items-center justify-center rounded-full ring-2 ring-[#3b2414] shadow-[0_3px_8px_rgba(0,0,0,0.6)]"
            style={{ background: 'radial-gradient(circle at 35% 30%, #fff3c4, #f2b84b 55%, #a8641c)' }}>
            <span className="font-[family-name:var(--font-line)] text-[13px] text-[#4a2a0c] leading-none">{plate}</span>
          </span>
        </div>
        )}
        <div className="min-w-0 pr-8 sm:pr-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/40 pl-0.5 pr-2 h-6 ring-1 ring-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.icon} alt="" width={20} height={20} className="w-5 h-5 rounded" />
              <span className="text-[11.5px] font-semibold text-gray-200">{T(...m.title)}</span>
            </span>
            {m.mode && <span className={`rounded-full px-2 h-6 inline-flex items-center text-[11.5px] font-bold ring-1 ${m.tone}`}>{T(...m.mode)}</span>}
            {d && <span className={`rounded-full bg-black/40 px-2 h-6 inline-flex items-center text-[11.5px] font-bold ring-1 ring-white/10 ${d.tone}`}>{T(d.th, d.en)}</span>}
          </div>
          <p className="mt-1 font-[family-name:var(--font-line)] text-[15px] sm:text-[17px] text-white leading-snug truncate">{tx(f.group.name, lang)}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-gray-300">
            <span className="text-gray-400">{stageLabel(cat, s, T)}</span>
            <span className="inline-flex items-center gap-1"><GameIcon icon={IC.exp} className="w-4 h-4" /><span className="font-semibold text-white tabular-nums">{fmt(perRun)}</span><span className="text-gray-500">/{T('ครั้ง', 'run')}</span></span>
            <span className="inline-flex items-center gap-1"><GameIcon icon={IC.heart} className="w-4 h-4" />{s.h}<span className="text-gray-500">/{T('ครั้ง', 'run')}</span></span>
            {coin != null && <span className="inline-flex items-center gap-1"><GameIcon icon={IC.coin} className="w-4 h-4" /><span className="tabular-nums">{fmt(s.g ?? 0)}</span><span className="text-gray-500">/{T('ครั้ง', 'run')}</span></span>}
            {s.x != null && s.x < 999 && <span className="text-gray-500">{T('เข้าได้', 'Limit')} {s.x}/{T('วัน', 'day')}</span>}
          </p>
        </div>
        {/* มือถือ: แถวปุ่มจำนวนครั้งเต็มกว้าง + ช่องสรุป 3 ช่อง (ขนนก · EXP · เงิน) · จอใหญ่: คอลัมน์ขวา */}
        <div className="col-span-2 sm:col-span-1 sm:w-[364px] flex flex-col sm:items-end gap-2 sm:gap-1.5 rounded-2xl sm:rounded-none bg-black/25 sm:bg-transparent p-2 sm:p-0 sm:pr-8 sm:pt-1">
          <div className="flex w-full sm:w-auto items-center gap-2">
            <label className="flex flex-1 sm:flex-none min-w-0 items-center gap-2">
              <Stepper value={times} onChange={onTimes} min={0} max={9999999} label={T('จำนวนครั้ง', 'Times played')} T={T} wide step10 />
              <span className="hidden sm:inline text-[13px] font-semibold text-gray-300">{T('ครั้ง', 'runs')}</span>
            </label>
            {/* ปุ่มเป้า: ตั้งเลเวลที่อยากไปถึง → ใส่จำนวนครั้งของด่านนี้ให้ */}
            <button type="button" data-sound={SFX.open} onClick={onTarget} disabled={!canTarget}
              aria-label={T('ตั้งเลเวลเป้าหมาย', 'Set a target level')} title={T('ตั้งเลเวลเป้าหมาย', 'Set a target level')}
              className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-amber-300/15 text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-300/25 active:scale-95 disabled:opacity-30 disabled:pointer-events-none">
              <span className="material-icons-round text-[22px]">track_changes</span>
            </button>
          </div>
          <div className="sm:hidden rounded-xl bg-black/30 ring-1 ring-white/[0.06] px-2.5 py-1 divide-y divide-white/[0.06]">
            <MiniTotal icon={IC.heart} label={T('ขนนก', 'Feathers')} value={fmt(feathers)} />
            <MiniTotal icon={IC.exp} label="EXP" value={fmt(exp)} tone="text-amber-200" />
            {coin != null && <MiniTotal icon={IC.coin} label={T('เงิน', 'Coins')} value={fmt(coin)} />}
          </div>
          <div className="hidden sm:block ml-auto shrink-0 text-right text-[12px] leading-tight whitespace-nowrap">
            <span className="flex items-center justify-end gap-1 text-gray-300"><GameIcon icon={IC.heart} className="w-4 h-4" /><span className="font-semibold text-white tabular-nums">{fmt(feathers)}</span> {T('ขนนก', 'feathers')}</span>
            <span className="flex items-center justify-end gap-1 text-gray-400"><GameIcon icon={IC.exp} className="w-4 h-4" /><span className="tabular-nums text-amber-200">{fmt(exp)}</span> EXP</span>
            {coin != null && <span className="flex items-center justify-end gap-1 text-gray-400"><GameIcon icon={IC.coin} className="w-4 h-4" /><span className="font-semibold tabular-nums text-white">{fmt(coin)}</span> {T('เงิน', 'coins')}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}

/** แถวสรุปใต้ปุ่มจำนวนครั้ง (มือถือ) — ไอคอน + ชื่อทางซ้าย · ตัวเลขเต็มทางขวา (เลขยาวสุด 9,999,999 ครั้งก็ไม่ตัด) */
function MiniTotal({ icon, label, value, tone = 'text-white' }: { icon: TIcon; label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="flex items-center gap-1.5 text-[12px] text-gray-400"><GameIcon icon={icon} className="w-4 h-4 shrink-0" />{label}</span>
      <span className={`ml-auto min-w-0 text-[13.5px] font-bold tabular-nums truncate ${tone}`} title={value}>{value}</span>
    </div>
  )
}

/**
 * EXP ที่ยังขาดเพื่อไปถึงเลเวลรวม target (จาก cur + startExp ในหลอด) — ข้อมูลเลเวลขาดช่วง = ไปไม่ถึง (Infinity)
 * ใช้ลำดับเดียวกับ levelAfter (บวกทีละเลเวล) → จำนวนครั้งที่ได้ถึงเป้าแน่นอน
 */
function expToReach(levels: number[], cur: number, startExp: number, target: number) {
  let need = 0
  for (let L = cur; L < target; L++) {
    const x = levels[L - 1]
    if (x == null || !Number.isFinite(x)) return Infinity
    need += x
  }
  return Math.max(0, need - startExp)
}

/** หน้าต่างเลเวลเป้าหมาย — เลือกระดับ + เลเวล (ต้องสูงกว่าเลเวลตอนนี้) แล้วใส่จำนวนครั้งของด่านนี้ให้ */
function TargetDialog({ levels, maxLevel, cur, startExp, others, perRun, featherPerRun, ruby, coinPerRun, stageName, initial, onConfirm, onClose, T }: {
  levels: number[]; maxLevel: number; cur: number; startExp: number
  /** EXP จากด่านอื่นในรายการ (นับรวมด้วย) */
  others: number; perRun: number; featherPerRun: number; stageName: string
  /** รูบี้ต่อเลเวล (ไม่มี = ข้อมูลรุ่นเก่า) · เงินต่อรอบของด่านนี้ (null = ไม่แสดง) */
  ruby?: number[]; coinPerRun: number | null
  initial: number; onConfirm: (runs: number) => void; onClose: () => void; T: Tfn
}) {
  const lo = cur + 1, hi = maxLevel
  const init = splitLevel(clamp(initial, lo, hi))
  const [tTier, setTTier] = useState(init.tier)
  const [lvText, setLvText] = useState(String(init.lv))

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [onClose])

  // ช่วงเลเวลที่เลือกได้ในระดับนี้ (เลเวลรวม lo..hi)
  const range = (t: number) => ({ min: clamp(lo - t * PER_TIER, 1, PER_TIER), max: clamp(hi - t * PER_TIER, 1, PER_TIER) })
  const tierOk = (t: number) => t * PER_TIER + PER_TIER >= lo && t * PER_TIER + 1 <= hi
  const { min, max } = range(tTier)
  const tLv = toInt(lvText, min, max)
  const target = clamp(tTier * PER_TIER + tLv, lo, hi)
  const tgt = splitLevel(target)
  const pickTier = (t: number) => { if (!tierOk(t)) return; const r = range(t); setTTier(t); setLvText(String(clamp(toInt(lvText, 1, PER_TIER), r.min, r.max))) }

  const needExp = expToReach(levels, cur, startExp, target)
  const missing = Math.max(0, needExp - others)
  const runs = Number.isFinite(missing) ? Math.ceil(missing / perRun) : Infinity
  const ok = Number.isFinite(runs) && runs <= 9_999_999
  const curS = splitLevel(cur)
  // หลอดของป้าย: ตอนนี้ = EXP ในหลอดจริง · เป้าหมาย = ผลหลังเล่นครบจำนวนครั้ง (EXP ที่เหลือในเลเวลนั้น — อาจเกินเป้าถ้า 1 ครั้งได้หลายเลเวล)
  const curGauge = levels[cur - 1] ? (startExp / levels[cur - 1]) * 100 : 0
  const res = ok ? levelAfter(levels, maxLevel, cur, startExp + others + runs * perRun) : null
  const shown = res ? splitLevel(res.level) : tgt
  const shownGauge = res ? (res.need ? (res.rest / res.need) * 100 : 100) : 0
  const over = res != null && res.level > target
  const rubyGain = res && ruby ? rubyBetween(ruby, cur, res.level) : 0

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={T('เลเวลเป้าหมาย', 'Target level')}
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-white/10 bg-[#170f25] shadow-2xl p-4 space-y-3.5">
        <div className="flex items-start gap-2">
          <span className="material-icons-round text-[24px] text-amber-300 mt-0.5">track_changes</span>
          <div className="min-w-0 flex-1">
            <h2 className="font-[family-name:var(--font-line)] text-[17px] text-white">{T('เลเวลเป้าหมาย', 'Target level')}</h2>
            <p className="text-[12px] text-gray-400 truncate">{stageName}</p>
          </div>
          <button type="button" data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')}
            className="-mt-1 -mr-1 w-9 h-9 flex items-center justify-center rounded-full text-gray-400 hover:bg-white/10 hover:text-white">
            <span className="material-icons-round text-[22px]">close</span>
          </button>
        </div>

        {/* ตอนนี้ → เป้าหมาย */}
        <div className="flex items-center justify-center gap-1 sm:gap-3">
          <div className="flex flex-col items-center w-[128px]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{T('ตอนนี้', 'Now')}</span>
            <LevelBadge badge tier={PROFILE_TIERS[curS.tier].key} level={curS.lv} gauge={curGauge} size={72} />
            <span className="mt-0.5 max-w-full truncate text-[12px] text-gray-300">{T(TIER_TH[curS.tier], PROFILE_TIERS[curS.tier].label)} {curS.lv}</span>
          </div>
          <span className="material-icons-round text-[26px] text-amber-300">double_arrow</span>
          <div className="flex flex-col items-center w-[128px]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80">{T('เป้าหมาย', 'Target')}</span>
            <LevelBadge badge tier={PROFILE_TIERS[shown.tier].key} level={shown.lv} gauge={shownGauge} size={72} />
            <span className="mt-0.5 max-w-full truncate text-[12px] font-semibold text-amber-100">{T(TIER_TH[shown.tier], PROFILE_TIERS[shown.tier].label)} {shown.lv}</span>
          </div>
        </div>

        <div role="group" aria-label={T('ระดับเป้าหมาย', 'Target rank')} className="grid grid-cols-3 gap-1.5">
          {PROFILE_TIERS.map((t, i) => <TierBtn key={t.key} i={i} on={tTier === i} disabled={!tierOk(i)} onClick={() => pickTier(i)} T={T} />)}
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-gray-300">{T('เลเวล', 'Level')} <span className="text-gray-500">({min}–{max})</span></span>
          <Stepper value={lvText} onChange={setLvText} onBlur={() => setLvText(String(tLv))} min={min} max={max} label={T('เลเวลเป้าหมาย', 'Target level')} T={T} />
        </div>

        {/* ผล: ต้องเล่นด่านนี้กี่ครั้ง */}
        <div className="rounded-2xl bg-black/30 ring-1 ring-white/10 px-3 py-2.5">
          {ok ? (
            <>
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] text-gray-300">{T('ต้องเล่นด่านนี้', 'Runs of this stage')}</span>
                <span className="text-[22px] font-bold tabular-nums text-amber-200">{fmt(runs)} <span className="text-[13px] font-semibold text-gray-300">{T('ครั้ง', runs === 1 ? 'run' : 'runs')}</span></span>
              </p>
              <p className="mt-0.5 flex flex-wrap justify-end gap-x-3 text-[12px] text-gray-400">
                <span className="inline-flex items-center gap-1"><GameIcon icon={IC.heart} className="w-4 h-4" /><span className="tabular-nums text-white">{fmt(runs * featherPerRun)}</span> {T('ขนนก', 'feathers')}</span>
                <span className="inline-flex items-center gap-1"><GameIcon icon={IC.exp} className="w-4 h-4" />{T('ขาดอีก', 'Missing')} <span className="tabular-nums text-white">{fmt(missing)}</span> EXP</span>
              </p>
              {/* ของที่ได้: รูบี้จากเลื่อนเลเวล (ตอนนี้ → เป้าหมาย) · เงินจากด่านนี้ตามจำนวนครั้ง */}
              {(ruby || coinPerRun != null) && (
                <div className="mt-2 pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
                  {ruby && (
                    <div className="min-w-0">
                      <span className="block text-[11.5px] text-gray-400">{T('รูบี้จากเลื่อนเลเวล', 'Level-up rubies')}</span>
                      <span className="flex items-center gap-1 text-[16px] font-bold tabular-nums text-white"><GameIcon icon={IC.ruby} className="w-5 h-5 shrink-0" /><span className="truncate">+{fmt(rubyGain)}</span></span>
                    </div>
                  )}
                  {coinPerRun != null && (
                    <div className="min-w-0 text-right">
                      <span className="block text-[11.5px] text-gray-400">{T('เงินจากด่านนี้', 'Coins from this stage')}</span>
                      <span className="flex items-center justify-end gap-1 text-[16px] font-bold tabular-nums text-white"><GameIcon icon={IC.coin} className="w-5 h-5 shrink-0" /><span className="truncate">{fmt(runs * coinPerRun)}</span></span>
                    </div>
                  )}
                </div>
              )}
              {over && <p className="mt-1 text-[12px] text-sky-300">{T(`เล่น 1 ครั้งได้ EXP หลายเลเวล → จะถึง ${TIER_TH[shown.tier]} ${shown.lv} (เกินเป้า)`, `One run gives several levels, so you land on ${PROFILE_TIERS[shown.tier].label} ${shown.lv} (past the target)`)}</p>}
              {runs === 0 && <p className="mt-1 text-[12px] text-emerald-300">{T('ด่านอื่นในรายการพอถึงเลเวลนี้แล้ว', 'Your other stages already reach this level')}</p>}
              {others > 0 && runs > 0 && <p className="mt-1 text-[11.5px] text-gray-500">{T('นับ EXP จากด่านอื่นในรายการแล้ว', 'Includes EXP from your other stages')}</p>}
            </>
          ) : (
            <p className="text-[13px] text-rose-300">{Number.isFinite(runs)
              ? T(`ต้องเล่นเกิน 9,999,999 ครั้ง (${fmt(runs)}) — เลือกเลเวลที่ต่ำลง`, `Needs more than 9,999,999 runs (${fmt(runs)}) — pick a lower level`)
              : T('ไม่มีข้อมูล EXP ถึงเลเวลนี้', 'No EXP data up to this level')}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button type="button" data-sound={SFX.close} onClick={onClose} className="h-11 rounded-xl bg-white/[0.06] text-[14px] font-semibold text-gray-200 ring-1 ring-white/10 hover:bg-white/10">{T('ยกเลิก', 'Cancel')}</button>
          <button type="button" data-sound={SFX.max} onClick={() => { if (ok) onConfirm(runs) }} disabled={!ok}
            className="h-11 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-[14px] font-bold text-[#3a1d05] shadow-[0_4px_14px_rgba(251,146,60,0.35)] hover:brightness-110 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none">
            {T('ยืนยัน', 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
