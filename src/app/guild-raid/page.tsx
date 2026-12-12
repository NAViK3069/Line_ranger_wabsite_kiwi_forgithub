'use client'

// ====================================================
// /guild-raid — กิลด์เหรด (ผู้พิทักษ์ประจำสัปดาห์) + อีเว้นท์เหรด จากข้อมูลเกมของเรา
//   ข้อมูล: /api/guild-raid (พื้นที่ · ผู้พิทักษ์ · ด่าน · อีเวนต์ · รางวัล · กติกา · ข้อความ) · /api/guild-raid/<ด่าน> (ลูกน้อง)
//   ที่มา/กติกาของข้อมูล: src/lib/guildRaid.ts
//   พื้นที่ประจำสัปดาห์ = คำนวณจาก game_factor (คาดการณ์) · วันอีเวนต์เรด/ผลงานกิลด์ = เซิร์ฟเวอร์ ไม่อยู่ในไฟล์เกม
// ?tab=event → อีเว้นท์เหรด · ?a=ra04 → พื้นที่ · ?g=1|2 → ผู้พิทักษ์ตัวที่ · ?s=2612 → ซีซั่นอีเวนต์
// ====================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch } from '@/lib/staticApi'
import type { GrEventSeason, GuildRaidIndex } from '@/lib/guildRaid'
import { GameIcon } from '../infinity-tower/atlas'
import SiteHeader from '@/components/SiteHeader'
import { fmt, RewardList, tx, type L, type Tfn } from '../main-stage/StageParts'
import { Section } from '../spacetrain/StSections'
import { SFX } from '@/contexts/SoundContext'
import GrGuardianPanel from './GrGuardian'
import GrScene from './GrScene'
import { countdown, ElIcon, eventBossIcon, IC, MISSION_IMG, ROTATION, thumb, titleIcon, useNow, weekAt } from './GrParts'
import { LOCALE } from '@/i18n/langs'

type Tab = 'guild' | 'event'

export default function GuildRaidPage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useLanguage().T

  const [data, setData] = useState<GuildRaidIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<Tab>('guild')
  const [area, setArea] = useState<string | null>(null)
  const [gIdx, setGIdx] = useState(0)
  const [ym, setYm] = useState<string | null>(null)
  const [allEv, setAllEv] = useState(false)
  const now = useNow(1000)

  useEffect(() => {
    apiFetch('/api/guild-raid').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: GuildRaidIndex) => {
        setData(d)
        const q = new URLSearchParams(location.search)
        if (q.get('tab') === 'event') setTab('event')
        const a = q.get('a'), g = Number(q.get('g')), s = q.get('s')
        if (a && d.areas.some(x => x.code === a)) setArea(a)
        if (g === 2) setGIdx(1)
        if (s && d.events.some(e => e.ym === s)) setYm(s)
      }).catch(() => setFailed(true))
  }, [])

  const week = useMemo(() => (data && now ? weekAt(data.rotation, now) : null), [data, now])
  const thisArea = week && data ? data.areas.find(a => a.code === week.area) ?? null : null
  const nextArea = week && data ? data.areas.find(a => a.code === week.next) ?? null : null
  const selArea = data?.areas.find(a => a.code === area) ?? thisArea ?? data?.areas[0] ?? null
  const latest = data?.events.at(-1) ?? null
  const season = data?.events.find(e => e.ym === ym) ?? latest

  // จำตัวเลือกไว้ใน URL
  useEffect(() => {
    if (!data) return
    const u = new URL(location.href), p = u.searchParams
    if (tab === 'event') p.set('tab', 'event'); else p.delete('tab')
    if (tab === 'guild' && area && area !== thisArea?.code) p.set('a', area); else p.delete('a')
    if (tab === 'guild' && gIdx === 1) p.set('g', '2'); else p.delete('g')
    if (tab === 'event' && ym && ym !== latest?.ym) p.set('s', ym); else p.delete('s')
    history.replaceState(null, '', u)
  }, [data, tab, area, gIdx, ym, thisArea, latest])

  const monthOf = (y: string, style: 'long' | 'short' = 'long') =>
    new Date(2000 + Number(y.slice(0, 2)), Number(y.slice(2)) - 1, 1).toLocaleDateString(lang === 'en' ? 'en-US' : LOCALE[lang], { month: style, year: 'numeric' })

  const title = data ? tx(data.ui.HOME_MENU_GUILD_RAID, lang) || 'Guild Raid' : 'Guild Raid'
  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader icon="/home-icons/mission-guildraid.webp" title={title}>
        {data && (
          <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5">
            <div role="tablist" aria-label={T('โหมด', 'Mode')} className="inline-flex rounded-xl bg-black/35 p-0.5 ring-1 ring-white/10">
              {([['guild', title, IC.portalNormal], ['event', tx(data.ui.EVENT_TITLE_EVENT_GUILD_RAID, lang) || 'Event Raid', IC.portalEvent]] as const).map(([k, label, icon]) => (
                <button key={k} role="tab" aria-selected={tab === k} data-sound={SFX.tab} onClick={() => setTab(k)}
                  className={`flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-semibold ${tab === k ? (k === 'event' ? 'bg-amber-400/25 text-amber-50 ring-1 ring-amber-300/50' : 'bg-orange-500/25 text-orange-50 ring-1 ring-orange-300/50') : 'text-gray-300 hover:bg-white/10'}`}>
                  <GameIcon icon={icon} className="h-6 w-6" />{label}
                </button>
              ))}
            </div>
          </div>
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && <p className="py-16 text-center text-gray-300">{T('โหลดข้อมูลกิลด์เหรดไม่ได้', 'Could not load the Guild Raid data')}</p>}
        {!data && !failed && <div className="h-[280px] rounded-2xl bg-white/[0.04] animate-pulse" />}

        {data && tab === 'guild' && (
          <>
            {selArea && (() => {
              const gs = selArea.stages.map(c => data.stages[c]).map(st => (st ? data.guardians[st.guardian] ?? null : null))
              const isNow = selArea.code === thisArea?.code, isNext = selArea.code === nextArea?.code, retired = !ROTATION.includes(selArea.code)
              return (
                <section className="overflow-hidden rounded-2xl border border-orange-300/25 bg-[#1a1018]">
                  <GrScene slots={gs.map(g => ({ guardian: g?.code ?? null, element: g?.element ?? 'fire', label: g ? tx(g.name, lang) : '' }))}
                    selected={gIdx} onSelect={setGIdx} lang={lang} className="w-full">
                    {/* ป้ายบนฉาก (UI ของเว็บ) */}
                    {/* กลางบน = ที่ว่างเหนือประตู (หอคอยของเกมอยู่มุมซ้ายบน) */}
                    <div className="absolute left-1/2 top-1 flex -translate-x-1/2 flex-col items-center sm:top-2">
                      <GameIcon icon={titleIcon(lang)} className="h-7 w-[100px] sm:h-11 sm:w-[160px] lg:h-16 lg:w-[232px]" alt={title} />
                    </div>
                    <div className="absolute left-2 top-2 sm:left-3 sm:top-3">
                      <span className={`flex h-5 items-center rounded-full px-2 text-[11px] font-bold text-white sm:text-[12.5px] ${isNow ? 'bg-emerald-500/85' : isNext ? 'bg-sky-500/80' : retired ? 'bg-gray-600/85' : 'bg-black/60 ring-1 ring-white/15'}`}>
                        {isNow ? T('สัปดาห์นี้', 'This week') : isNext ? T('สัปดาห์หน้า', 'Next week') : retired ? T('ไม่อยู่ในรอบแล้ว', 'Out of rotation') : T(`พื้นที่ ${selArea.no}`, `Area ${selArea.no}`)}
                      </span>
                    </div>
                    <div className="absolute right-2 top-2 sm:right-3 sm:top-3">
                      {isNow && week && now != null && (
                        <span className="flex h-5 items-center gap-1 rounded-full bg-black/60 pl-1 pr-2 text-[11px] text-white ring-1 ring-white/15 sm:text-[12.5px]">
                          <GameIcon icon={IC.timer} size={16} /><b className="tabular-nums">{countdown(week.end - now, T)}</b>
                        </span>
                      )}
                    </div>
                  </GrScene>
                  {/* ผู้พิทักษ์ A / B — ใต้ประตูของตัวเอง (แบบปุ่ม A/B ในเกม) */}
                  <div role="tablist" aria-label={T('ผู้พิทักษ์', 'Guardian')} className="grid grid-cols-2 gap-2 border-t border-white/10 bg-black/25 p-2 sm:gap-3 sm:p-3">
                    {gs.map((g2, i) => g2 && (
                      <button key={g2.code + i} role="tab" aria-selected={gIdx === i} data-sound={SFX.tab} onClick={() => setGIdx(i)}
                        className={`flex items-center gap-2 rounded-xl p-1.5 text-left ring-1 transition-colors ${gIdx === i ? 'bg-orange-500/25 text-white ring-orange-300/70' : 'bg-white/[0.04] text-gray-300 ring-white/10 hover:bg-white/[0.08]'}`}>
                        <GameIcon icon={thumb(g2.code)} className="h-10 w-10 shrink-0 rounded-lg sm:h-12 sm:w-12" />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className={`block text-[10.5px] font-bold ${gIdx === i ? 'text-orange-200' : 'text-gray-400'}`}>{T('ผู้พิทักษ์', 'Guardian')} {i === 0 ? 'A' : 'B'}</span>
                          <span className="block truncate text-[13px] font-semibold sm:text-[15px]">{tx(g2.name, lang)}</span>
                        </span>
                        <ElIcon el={g2.element} className="h-5 w-5 shrink-0" />
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1 border-t border-white/10 px-3 py-2 text-[12.5px] leading-relaxed">
                    <p className="text-gray-200">{tx(data.ui.TUTORIAL_GUILD_RAID_START, lang)}</p>
                    <details className="group text-[11.5px] leading-snug text-amber-100/75">
                      <summary data-sound={SFX.tab} className="flex cursor-pointer list-none items-center gap-1.5 select-none hover:text-amber-100 [&::-webkit-details-marker]:hidden">
                        <GameIcon icon={IC.info} className="h-4 w-3 shrink-0" />
                        <span className="font-semibold">{T('หมายเหตุ', 'Notes')}</span>
                        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 transition-transform group-open:rotate-180" fill="currentColor" aria-hidden><path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" /></svg>
                      </summary>
                      <p className="mt-1 pl-[18px]">
                      {T('ฉากวางตามตำแหน่งในเกม (หน้ากิลด์เหรด) · เปลี่ยนพื้นที่ทุก 7 วันตามเวลาในไฟล์เกม · ลำดับเทียบจากเกมจริง (6 พื้นที่ที่ยังอยู่ในรอบ) · ',
                        'Laid out at the game\'s own positions (Guild Raid screen). The area changes every 7 days at the time in the game files; the order is matched to the live game (the 6 areas still in rotation). ')}
                      {tx(data.ui.GUILD_RAID_NEXT_WEEK_GUARDIANS, lang)}
                      </p>
                    </details>
                  </div>
                </section>
              )
            })()}

            <Section icon={IC.stairs} title={T('พื้นที่และผู้พิทักษ์', 'Areas & Guardians')}
              right={<span className="hidden sm:inline text-[12px] text-gray-400">{T(`วน ${ROTATION.length} พื้นที่ ทีละพื้นที่ทุกสัปดาห์ · พื้นที่ละ 2 ผู้พิทักษ์`, `${ROTATION.length} areas, one per week in turn · 2 Guardians each`)}</span>}>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                {data.areas.map(a => {
                  const on = selArea?.code === a.code, off = !ROTATION.includes(a.code)
                  return (
                    <button key={a.code} data-sound={SFX.tab} onClick={() => { setArea(a.code); setGIdx(0) }} aria-pressed={on}
                      title={off ? T('ไม่อยู่ในรอบกิลด์เหรดแล้ว (ยังดูข้อมูลได้)', 'No longer in the Guild Raid rotation (still viewable)') : undefined}
                      className={`flex items-center gap-2 rounded-xl p-1.5 text-left ring-1 transition-colors ${on ? 'bg-orange-500/15 ring-orange-300/60' : 'bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]'} ${off ? (on ? 'opacity-80' : 'opacity-45 grayscale hover:opacity-70') : ''}`}>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/40 text-[12px] font-bold text-gray-200">{a.no}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] leading-tight text-white">{tx(a.name, lang)}</span>
                        {a.code === thisArea?.code && <span className="mt-0.5 inline-block rounded bg-emerald-500/80 px-1.5 text-[10px] font-bold leading-4 text-white">{T('สัปดาห์นี้', 'This week')}</span>}
                        {a.code === nextArea?.code && <span className="mt-0.5 inline-block rounded bg-sky-500/70 px-1.5 text-[10px] font-bold leading-4 text-white">{T('สัปดาห์หน้า', 'Next week')}</span>}
                        {off && <span className="mt-0.5 inline-block rounded bg-gray-600/80 px-1.5 text-[10px] font-bold leading-4 text-gray-200">{T('ไม่อยู่ในรอบแล้ว', 'Out of rotation')}</span>}
                      </span>
                      <span className="flex shrink-0 gap-1">
                        {a.stages.map(s => data.stages[s]).filter(Boolean).map(s => (
                          <GameIcon key={s.code} icon={thumb(s.guardian)} className="h-9 w-9 rounded-lg bg-black/30 ring-1 ring-white/15" />
                        ))}
                      </span>
                    </button>
                  )
                })}
              </div>
            </Section>

            {selArea && (() => {
              const st = data.stages[selArea.stages[gIdx] ?? selArea.stages[0]]
              return st ? <GrGuardianPanel data={data} stage={st} lang={lang} T={T}
                badge={<span className="rounded-full bg-black/55 px-2 text-[11px] font-semibold leading-6 text-white ring-1 ring-white/15">{tx(selArea.name, lang)}</span>} /> : null
            })()}

            <GuildRewards data={data} lang={lang} T={T} />
            <GuildRules data={data} lang={lang} T={T} />
          </>
        )}

        {data && tab === 'event' && season && (
          <>
            <EventHero data={data} season={season} lang={lang} T={T} month={monthOf(season.ym)} latest={season.ym === latest?.ym} />
            <Section icon={IC.portalEvent} title={T('บอสอีเว้นท์เหรดทั้งหมด', 'All event raid bosses')}
              right={<span className="text-[12px] text-gray-400">{data.events.length} {T('ครั้ง', 'seasons')}</span>}>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-8">
                {[...data.events].reverse().map((e, i) => {
                  const g = data.guardians[e.guardian], on = e.ym === season.ym, boss = eventBossIcon(e.guardian)
                  // ย่ออยู่ = โชว์แถวเดียว (3 / 5 / 8 ตัวตามจอ) + ตัวที่เลือกอยู่เสมอ
                  const vis = allEv || on || i < 3 ? 'flex' : i < 5 ? 'hidden sm:flex' : i < 8 ? 'hidden lg:flex' : 'hidden'
                  return (
                    <button key={e.ym} data-sound={SFX.tab} onClick={() => setYm(e.ym)} aria-pressed={on}
                      className={`${vis} flex-col items-center rounded-xl p-1.5 text-center ring-1 ${on ? 'bg-amber-400/20 ring-amber-300/60' : 'bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]'}`}>
                      <GameIcon icon={boss ?? thumb(e.guardian)} className="h-14 w-14" />
                      <span className="mt-0.5 line-clamp-1 text-[11.5px] leading-tight text-white">{tx(e.name, lang) || (g && tx(g.name, lang))}</span>
                      <span className="text-[10.5px] text-gray-400">{monthOf(e.ym, 'short')}</span>
                    </button>
                  )
                })}
              </div>
              <button type="button" data-sound={SFX.click} onClick={() => setAllEv(v => !v)} aria-expanded={allEv}
                className="mt-2 flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-white/[0.04] text-[13px] text-gray-200 ring-1 ring-white/10 hover:bg-white/[0.08]">
                {allEv ? T('ย่อ', 'Show less') : T(`ดูทั้งหมด (${data.events.length})`, `Show all (${data.events.length})`)}
                <span className={`material-icons-round text-[20px] transition-transform ${allEv ? 'rotate-180' : ''}`}>expand_more</span>
              </button>
            </Section>
            {data.stages[season.stage] && (
              <GrGuardianPanel key={season.stage} data={data} stage={data.stages[season.stage]} lang={lang} T={T}
                badge={<span className="rounded-full bg-amber-500/80 px-2 text-[11px] font-semibold leading-6 text-white">{tx(season.name, lang)}</span>} />
            )}
            <EventRewards data={data} lang={lang} T={T} />
            <EventRules data={data} lang={lang} T={T} />
          </>
        )}
      </main>
    </div>
  )
}

// ── รางวัลกิลด์เหรด ──
function GuildRewards({ data, lang, T }: { data: GuildRaidIndex; lang: L; T: Tfn }) {
  const rows: [string, string, string][] = [
    [MISSION_IMG.first, tx(data.ui.GUILD_RAID_ENTER_FIRST_ATTACK, lang), tx(data.ui.raid_firstattack_content, lang)],
    [MISSION_IMG.last, tx(data.ui.GUILD_RAID_ENTER_LAST_ATTACK, lang), tx(data.ui.raid_lastattack_content, lang)],
    [MISSION_IMG.maxDamage, tx(data.ui.GUILD_RAID_ENTER_HIGHEST_DAMAGE, lang), tx(data.ui.raid_maxdamage_content, lang)],
  ]
  const kinds: [string, string][] = [
    [tx(data.ui.GUILD_RAID_ENTER_VICTORY_REWARD, lang), tx(data.ui.GUILD_RAID_ENTER_VICTORY_REWARD_DESC, lang)],
    [tx(data.ui.GUILD_RAID_ENTER_GUILD_REWARD, lang), tx(data.ui.GUILD_RAID_ENTER_GUILD_REWARD_DESC, lang)],
    [tx(data.ui.GUILD_RAID_ENTER_SPECIAL_REWARD, lang), tx(data.ui.GUILD_RAID_ENTER_SPECIAL_REWARD_DESC, lang)],
  ]
  return (
    <Section icon={IC.trophy} title={T('รางวัลกิลด์เหรด', 'Guild Raid rewards')}>
      <div className="grid gap-2 md:grid-cols-3">
        {rows.map(([img, t, d]) => (
          <div key={img} className="flex gap-2.5 rounded-xl bg-white/[0.03] p-2.5 ring-1 ring-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img} alt="" className="h-14 w-14 shrink-0" draggable={false} />
            <div className="min-w-0"><p className="text-[13.5px] font-semibold text-white">{t}</p><p className="text-[12px] leading-snug text-gray-300">{d}</p></div>
          </div>
        ))}
      </div>
      <ul className="mt-2.5 grid gap-1.5 text-[12.5px] sm:grid-cols-3">
        {kinds.filter(k => k[0]).map(([t, d]) => (
          <li key={t} className="rounded-lg bg-black/20 px-2.5 py-1.5 ring-1 ring-white/[0.07]"><b className="text-amber-100">{t}</b> <span className="text-gray-400">{d}</span></li>
        ))}
      </ul>
      <p className="mt-2.5 text-[11.5px] text-gray-400">
        {T('ของรางวัลตามผลงาน (ชนะ/กิลด์/พิเศษ) เซิร์ฟเวอร์เป็นคนสุ่มและส่งมา ไม่อยู่ในไฟล์เกม — รางวัลตีปิดของแต่ละผู้พิทักษ์ดูได้ในการ์ดผู้พิทักษ์ด้านบน',
          'Contribution rewards (victory / guild / special) are rolled and sent by the server and are not in the game files. Each Guardian\'s Last Attack reward is shown on its card above.')}
      </p>
    </Section>
  )
}

function CostRow({ cost, T }: { cost: GuildRaidIndex['extraCost']; T: Tfn }) {
  const icon = cost.cur === 'RUBY' ? IC.ruby : IC.gem
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {cost.list.map((n, i) => (
        <span key={i} className="flex items-center gap-1 rounded-lg bg-black/30 px-2 py-1 text-[12.5px] ring-1 ring-white/10">
          <span className="text-gray-400">{T(`ครั้งที่ ${i + 1}`, `#${i + 1}`)}</span>
          <GameIcon icon={icon} size={18} /><b className="tabular-nums text-white">{fmt(n)}</b>
        </span>
      ))}
    </div>
  )
}

function Boosts({ data, lang, codes }: { data: GuildRaidIndex; lang: L; codes: string[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {data.boosts.filter(b => codes.includes(b.code)).map(b => (
        <li key={b.code} className="flex gap-2.5 rounded-xl bg-white/[0.03] p-2.5 ring-1 ring-white/10">
          <GameIcon icon={{ atlas: 'gbuff', frame: `${b.code}.png` }} className="h-12 w-12 shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" alt={tx(b.name, lang)} />
          <div className="min-w-0"><p className="text-[13px] font-semibold text-white">{tx(b.name, lang)}</p><p className="text-[11.5px] leading-snug text-gray-300">{tx(b.desc, lang)}</p></div>
        </li>
      ))}
    </ul>
  )
}

// ── กติกากิลด์เหรด ──
function GuildRules({ data, lang, T }: { data: GuildRaidIndex; lang: L; T: Tfn }) {
  const r = data.rules
  const items = [
    T(`ต้องอยู่ในกิลด์ และมีเลเวล ${r.GUILD_LIMIT_LEVEL ?? 50} ขึ้นไป (สร้าง/เข้ากิลด์ได้ที่ Lv.${r.GUILD_JOIN_OR_CREATE_LEVEL ?? 40})`, `Be in a guild and reach Lv.${r.GUILD_LIMIT_LEVEL ?? 50} (join or create a guild at Lv.${r.GUILD_JOIN_OR_CREATE_LEVEL ?? 40})`),
    T(`ตีได้วันละ ${r.BATTLE_COUNT_RESTRICT ?? 3} ครั้ง รอบละ ${r.BATTLE_TIME_SECOND ?? 60} วินาที — ดาเมจที่ทำได้หักจาก HP ผู้พิทักษ์ของทั้งกิลด์`, `${r.BATTLE_COUNT_RESTRICT ?? 3} battles a day, ${r.BATTLE_TIME_SECOND ?? 60} s each. Your damage comes off the guild's shared Guardian HP.`),
    T(`ยืมเรนเจอร์ของเพื่อนในกิลด์ได้สูงสุด ${r.HELPER_COUNT ?? 3} ตัว (พลังโจมตีของตัวช่วยลดลง ${Math.round((r.HELPER_ATK_REDUCE ?? 0) * 100)}%)`, `Borrow up to ${r.HELPER_COUNT ?? 3} guildmates' Rangers (helper ATK −${Math.round((r.HELPER_ATK_REDUCE ?? 0) * 100)}%)`),
    tx(data.ui.GUILD_GUARDIAN_LIST_DESC, lang),
    tx(data.ui.GUILD_GUARDIAN_LEVELUP_DESC, lang),
    T(`รางวัลในกล่องรางวัลเก็บได้ ${r.REWARD_EXPIRE_DAYS ?? 7} วัน`, `Rewards stay in the reward box for ${r.REWARD_EXPIRE_DAYS ?? 7} days`),
  ].filter(Boolean)
  return (
    <Section icon={IC.info} title={T('วิธีเล่นและกติกา', 'How it works')}>
      <dl className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {([
          [T('ตีได้ต่อวัน', 'Battles / day'), `${r.BATTLE_COUNT_RESTRICT ?? 3}`],
          [T('เวลาต่อรอบ', 'Time / battle'), `${r.BATTLE_TIME_SECOND ?? 60} ${T('วินาที', 's')}`],
          [T('เรนเจอร์ตัวช่วย', 'Helpers'), `${r.HELPER_COUNT ?? 3}`],
          [T('เลเวลที่เข้าได้', 'Unlocks at'), `Lv.${r.GUILD_LIMIT_LEVEL ?? 50}`],
        ] as const).map(([k, v]) => (
          <div key={k} className="rounded-xl bg-black/30 px-2.5 py-1.5 ring-1 ring-white/10">
            <dt className="text-[11px] text-gray-400">{k}</dt>
            <dd className="font-[family-name:var(--font-line)] text-[17px] text-white">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-2 text-[12.5px] leading-relaxed text-gray-300">{tx(data.ui.GUILD_RAID_TUTORIAL_SECOND, lang)}</p>
      <ul className="space-y-1.5 text-[13px] leading-relaxed text-gray-200">
        {items.map((s, i) => <li key={i} className="flex gap-2"><span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-orange-300" />{s}</li>)}
      </ul>
      <div className="mt-3">
        <p className="mb-1.5 text-[12.5px] font-semibold text-gray-200">{T('ซื้อสิทธิ์ตีเพิ่ม (ต่อวัน)', 'Extra battles (per day)')}</p>
        <CostRow cost={data.extraCost} T={T} />
      </div>
      <div className="mt-3">
        <p className="mb-1.5 text-[12.5px] font-semibold text-gray-200">{T('บูสเตอร์และบัฟกิลด์', 'Boosters & guild buffs')}</p>
        <Boosts data={data} lang={lang} codes={['bst-4', 'gbf-1', 'gbf-2']} />
      </div>
    </Section>
  )
}

// ── หัวอีเว้นท์เหรด: หน้าอีเว้นท์เหรดแบบในเกม (ประตูทอง + ป้ายอีเวนต์) ──
function EventHero({ data, season, lang, T, month, latest }: { data: GuildRaidIndex; season: GrEventSeason; lang: L; T: Tfn; month: string; latest: boolean }) {
  const g = data.guardians[season.guardian]
  return (
    <section className="overflow-hidden rounded-2xl border border-amber-300/30 bg-[#1a1018]">
      <GrScene slots={[{ guardian: g?.code ?? null, element: g?.element ?? 'fire', label: g ? tx(g.name, lang) : '' }]} event lang={lang} className="w-full">
        <div className="absolute right-2 top-2 flex max-w-[40%] flex-col items-end text-right sm:right-3 sm:top-3">
          <span className={`inline-block whitespace-nowrap rounded-full px-2 text-[10px] font-bold leading-5 text-white sm:text-[11.5px] ${latest ? 'bg-amber-500/85' : 'bg-black/60 ring-1 ring-white/15'}`}>
            {latest ? T('ล่าสุด', 'Latest') : T('ครั้งก่อน', 'Past')} · {month}
          </span>
          <p className="mt-1 font-[family-name:var(--font-line)] text-[15px] leading-tight text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] sm:text-[22px]">{tx(season.name, lang)}</p>
          {g && <p className="text-[11.5px] text-amber-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] sm:text-[14px]">{tx(g.name, lang)}</p>}
        </div>
      </GrScene>
      <div className="space-y-1 border-t border-white/10 px-3 py-2 text-[12.5px] leading-relaxed">
        <p className="text-gray-200">{tx(data.ui.TUTORIAL_EVENT_GUILD_RAID_STEP1_TXT, lang)}</p>
        <p className="text-gray-300">{tx(data.ui.EVENT_GUILD_RAID_GUARDIAN_PVP_AVAILABLE, lang)}</p>
        <p className="text-[11px] text-gray-400">{T('วันเริ่ม-จบของอีเวนต์เซิร์ฟเวอร์เป็นคนกำหนด ไม่อยู่ในไฟล์เกม · เดือนที่แสดงมาจากชื่ออีเวนต์', 'Event dates are set by the server and are not in the game files. The month shown comes from the event name.')}</p>
      </div>
    </section>
  )
}

function EventRewards({ data, lang, T }: { data: GuildRaidIndex; lang: L; T: Tfn }) {
  const rankLabel = (a: number, b: number) => (a === b ? T(`อันดับ ${a}`, `Rank ${a}`) : T(`อันดับ ${fmt(a)}–${fmt(b)}`, `Rank ${fmt(a)}–${fmt(b)}`))
  return (
    <Section icon={IC.trophy} title={T('รางวัลอันดับกิลด์ (อีเว้นท์เหรด)', 'Guild rank rewards (event raid)')}>
      <p className="mb-2 text-[12.5px] text-gray-300">{tx(data.ui.TUTORIAL_EVENT_GUILD_RAID_STEP4_TXT, lang)}</p>
      <ul className="grid gap-1.5 md:grid-cols-2">
        {data.eventRanking.map(r => (
          <li key={`${r.from}-${r.to}`} className={`flex items-center gap-2.5 rounded-xl p-2 ring-1 ${r.from <= 3 ? 'bg-amber-400/10 ring-amber-300/30' : 'bg-white/[0.03] ring-white/10'}`}>
            <span className="w-24 shrink-0 text-[12.5px] font-semibold text-white">{rankLabel(r.from, r.to)}</span>
            <div className="min-w-0 flex-1"><RewardList list={r.rewards} data={data} lang={lang} cols={2} /></div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function EventRules({ data, lang, T }: { data: GuildRaidIndex; lang: L; T: Tfn }) {
  const r = data.eventRules
  const items = [
    T(`เข้าได้วันละ ${r.ENTER_MAX_NUM_PER_DAY ?? 3} ครั้ง · ต้องมีเลเวล ${r.LIMIT_LEVEL ?? 50} ขึ้นไปและอยู่ในกิลด์`, `${r.ENTER_MAX_NUM_PER_DAY ?? 3} entries a day · Lv.${r.LIMIT_LEVEL ?? 50}+ and in a guild`),
    tx(data.ui.TUTORIAL_EVENT_GUILD_RAID_STEP2_TXT, lang),
    tx(data.ui.TUTORIAL_EVENT_GUILD_RAID_STEP3_TXT, lang),
  ].filter(Boolean)
  return (
    <Section icon={IC.info} title={T('วิธีเล่นอีเว้นท์เหรด', 'How event raids work')}>
      <ul className="space-y-1.5 text-[13px] leading-relaxed text-gray-200">
        {items.map((s, i) => <li key={i} className="flex gap-2"><span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />{s}</li>)}
      </ul>
      <div className="mt-3">
        <p className="mb-1.5 text-[12.5px] font-semibold text-gray-200">{T('ซื้อสิทธิ์เข้าเพิ่ม (ต่อวัน)', 'Extra entries (per day)')}</p>
        <CostRow cost={data.eventExtraCost} T={T} />
      </div>
      <div className="mt-3"><Boosts data={data} lang={lang} codes={['bst-2', 'gbf-1', 'gbf-2']} /></div>
    </Section>
  )
}
