'use client'

// ====================================================
// /labyrinth — เขาวงกต จากข้อมูลเกมของเรา
//   ข้อมูล: /api/labyrinth (แผนที่ 26 แบบ · ด่าน · โบราณวัตถุ · กลุ่มสุ่ม · โทษปรับ · รางวัล)
//           /api/labyrinth/<ด่าน> (ศัตรูแบ่งตามช่วง — โหลดตอนเปิดช่องต่อสู้)
//   ที่มา/กติกาของข้อมูล: src/lib/labyrinth.ts
//   หัวหน้า = ฉากอวกาศของเกม (labyrinth_map_space_bg) + ชื่อโหมด + ซีซั่น
//   → เลือกเลเวล 1–3 + แผนที่ → แผนที่เพชรจากชิ้นของเกม (LabyMap) → กดช่อง = รายละเอียด (ด่าน/ศัตรู/โบราณวัตถุที่สุ่มได้)
//   → โทษปรับตามการตะลุยต่อเนื่อง · คลังโบราณวัตถุ · รางวัลอันดับ/คะแนน
//   แผนที่ไหนออกรอบไหน = เซิร์ฟเวอร์สุ่ม ไม่อยู่ในไฟล์เกม → เลือกดูได้ทุกแผนที่
// ?map=la011&lv=3&t=0101 → เปิดแผนที่/เลเวล/ช่องนั้น · ออกแบบมือถือก่อน
// ====================================================

import { trT } from '@/i18n/ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch, LERICO_ORIGIN } from '@/lib/staticApi'
import type { TEnemy, TIcon } from '@/lib/infinityTower'
import type { MainStageDetail } from '@/lib/mainStage'
import type { LabyrinthIndex, LbMap, LbStage, LbTile } from '@/lib/labyrinth'
import { GameIcon } from '../infinity-tower/atlas'
import TowerEnemyPopup from '../infinity-tower/TowerEnemyPopup'
import { EnemySkeleton } from '../infinity-tower/TowerLoading'
import SiteHeader from '@/components/SiteHeader'
import { Chip, EnemyList, fmt, H, short, triggerText, TRIGGER_TONE, tx, type L, type Tfn } from '../main-stage/StageParts'
import LabyMap, { entryImgOf, landmarkOf, MapInfoButton, restrictIcon } from './LabyMap'
import { GradeIcon, GroupList, groupSummary, PenaltyTable } from './LabyParts'
import { LabyArtifactEntry } from './LabyArtifacts'
import { LabyRewardEntry } from './LabyReward'
import LabyTowers from './LabyTowers'
import { LOCALE } from '@/i18n/langs'
import { IMG_LANG } from '@/i18n/langs'

const mapLabel = (id: string) => `${id.charAt(3)}-${id.charAt(4)}`
const LEVEL_TONE = ['bg-emerald-400/20 text-emerald-50 ring-emerald-300/50', 'bg-amber-400/20 text-amber-50 ring-amber-300/50', 'bg-rose-500/25 text-rose-50 ring-rose-300/50']

export default function LabyrinthPage() {
  const { lang: siteLang } = useLanguage()
  const lang = siteLang as L
  const T: Tfn = useLanguage().T

  const [data, setData] = useState<LabyrinthIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [mapId, setMapId] = useState<string | null>(null)
  const [level, setLevel] = useState(3)
  const [sel, setSel] = useState<string | null>(null)
  const [enemy, setEnemy] = useState<TEnemy | null>(null)

  useEffect(() => {
    apiFetch('/api/labyrinth').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: LabyrinthIndex) => {
        if (!d?.maps?.length) throw new Error('empty')
        setData(d)
        const q = new URLSearchParams(location.search)
        const m = d.maps.find(x => x.id === q.get('map')) ?? d.maps[0]
        setMapId(m.id)
        const lv = Number(q.get('lv'))
        if (lv >= 1 && lv <= 3) setLevel(lv)
        const t = q.get('t')
        setSel(m.tiles.some(x => x.c === t) ? t : bossOf(m)?.c ?? null)
      }).catch(() => setFailed(true))
  }, [])

  const map = useMemo(() => data?.maps.find(m => m.id === mapId) ?? null, [data, mapId])
  const mi = data && map ? data.maps.indexOf(map) : -1
  const tile = map?.tiles.find(t => t.c === sel) ?? null

  // จำไว้ใน URL
  useEffect(() => {
    if (!data || !map) return
    const u = new URL(location.href)
    u.searchParams.set('map', map.id); u.searchParams.set('lv', String(level))
    if (sel) u.searchParams.set('t', sel); else u.searchParams.delete('t')
    history.replaceState(null, '', u)
  }, [data, map, level, sel])

  const goMap = (m: LbMap | undefined) => { if (!m) return; setMapId(m.id); setSel(bossOf(m)?.c ?? null) }
  const [info, setInfo] = useState(false)
  const tileName = (type: string) => (data ? tx(data.ui[`TILE_${type}`], lang) : '') || type
  const tileLabel = (t: LbTile) => `${tileName(t.t[level - 1])} · ${T('ก้าวที่', 'Step')} ${t.u + t.v}`

  return (
    <div className="relative min-h-screen pb-10">
      <SiteHeader icon="/home-icons/mission-labyrinth.webp" title={data ? tx(data.ui.FRIEND_HOME_LABYRINTH, lang) || 'Labyrinth' : 'Labyrinth'}>
        {data && map && (
          <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 flex items-center gap-1.5">
            <div role="group" aria-label={tx(data.ui.LABYRINTH_MAIN_LEVEL_TITLE, lang) || 'Level'} className="flex shrink-0 rounded-xl bg-black/35 p-0.5 ring-1 ring-white/10">
              {[1, 2, 3].map(lv => (
                <button key={lv} onClick={() => setLevel(lv)} aria-pressed={level === lv}
                  className={`h-9 rounded-[10px] px-2.5 text-[13px] font-semibold ${level === lv ? `ring-1 ${LEVEL_TONE[lv - 1]}` : 'text-gray-300 hover:bg-white/10'}`}>
                  Lv.{lv}
                </button>
              ))}
            </div>
            <button onClick={() => goMap(data.maps[mi - 1])} disabled={mi <= 0} aria-label={T('แผนที่ก่อนหน้า', 'Previous map')}
              className="shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-black/35 ring-1 ring-white/10 text-gray-200 hover:bg-white/10 disabled:opacity-30">
              <span className="material-icons-round">chevron_left</span>
            </button>
            <label className="relative min-w-0 flex-1 sm:flex-none sm:w-[200px]">
              <span className="sr-only">{T('เลือกแผนที่', 'Choose map')}</span>
              <select value={map.id} onChange={e => goMap(data.maps.find(m => m.id === e.target.value))}
                className="w-full appearance-none rounded-xl bg-black/35 pl-3 pr-9 h-10 text-[14px] text-white ring-1 ring-white/10 outline-none focus:ring-amber-300/50">
                {data.maps.map(m => <option key={m.id} value={m.id} className="bg-[#1a1028]">{T('แผนที่', 'Map')} {mapLabel(m.id)}</option>)}
              </select>
              <span className="material-icons-round pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">expand_more</span>
            </label>
            <button onClick={() => goMap(data.maps[mi + 1])} disabled={mi >= data.maps.length - 1} aria-label={T('แผนที่ถัดไป', 'Next map')}
              className="shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-black/35 ring-1 ring-white/10 text-gray-200 hover:bg-white/10 disabled:opacity-30">
              <span className="material-icons-round">chevron_right</span>
            </button>
          </div>
        )}
      </SiteHeader>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 sm:pt-4 space-y-3 sm:space-y-4">
        {failed && <p className="py-16 text-center text-gray-300">{T('โหลดเขาวงกตไม่ได้', 'Could not load the Labyrinth')}</p>}
        {!data && !failed && <div className="h-[260px] rounded-2xl bg-white/[0.04] animate-pulse" />}

        {data && map && (
          <>
            <Hero data={data} lang={lang} T={T} />

            {/* ── คลังโบราณวัตถุ (กดแล้วเปิด Popup) ── */}
            <LabyArtifactEntry data={data} lang={lang} T={T} />

            {/* ── รางวัล (กดแล้วเปิด Popup แบบ /event-stage) ── */}
            {(data.rank.length > 0 || data.point.length > 0) && <LabyRewardEntry data={data} lang={lang} T={T} />}

            {/* ── แผนที่ (แนวนอน: START ซ้าย → บอสขวา) ── */}
            <section className="rounded-2xl border border-white/10 bg-[#181026]/95 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
                <h2 className="font-[family-name:var(--font-line)] text-[17px] text-white">{T('แผนที่', 'Map')} {mapLabel(map.id)}</h2>
                <span className={`rounded-md px-2 text-[11px] font-bold leading-6 ring-1 ${LEVEL_TONE[level - 1]}`}>Lv.{level}</span>
                <span className="ml-auto hidden sm:inline-flex items-center gap-1 text-[12px] text-gray-400">
                  <span className="material-icons-round text-[16px]">touch_app</span>{T('กดช่องเพื่อดูรายละเอียด', 'Tap a tile for details')}
                </span>
              </div>
              <div className="p-2 sm:p-3">
                <div className="mb-1.5 flex items-center justify-between px-1 text-[10.5px] font-bold uppercase tracking-wider">
                  <span className="text-emerald-300/80">◀ {tileName('START')}</span>
                  <span className="text-red-300/80">{tileName('B_BOSS')} ▶</span>
                </div>
                {/* มือถือ: แผนที่กว้างกว่าจอ → ปัดซ้าย-ขวา · ปุ่ม "ข้อมูล" ติดมุมขวาล่างของกรอบที่เห็น */}
                <div className="relative">
                  <div className="-mx-2 overflow-x-auto px-2 pb-1 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0">
                    <div className="min-w-[640px] sm:min-w-0">
                      <LabyMap map={map} level={level} data={data} sel={sel} onSelect={setSel} label={tileLabel} info={info} lang={lang} />
                    </div>
                  </div>
                  <div className="absolute bottom-3 right-2 z-10 sm:bottom-2.5 sm:right-2.5">
                    <MapInfoButton on={info} onToggle={() => setInfo(v => !v)} lang={lang} label={T('แสดงชื่อช่องบนแผนที่', 'Show tile names on the map')} />
                  </div>
                </div>
                <p className="mt-1 flex items-center justify-center gap-1 text-[11px] text-gray-500 sm:hidden"><span className="material-icons-round text-[14px]">swipe</span>{T('ปัดเพื่อดูทั้งแผนที่', 'Swipe to see the whole map')}</p>
              </div>
              <MapLegend map={map} level={level} data={data} name={tileName} lang={lang} T={T} />
            </section>

            {/* ── ช่องที่เลือก ── */}
            {tile && <TileDetail key={`${map.id}-${tile.c}-${level}`} tile={tile} level={level} data={data} lang={lang} T={T} name={tileName} onEnemy={setEnemy} />}

            {/* ── โทษปรับ ── */}
            {data.penalties[level]?.length > 0 && (
              <section className="rounded-2xl border border-white/10 bg-[#181026]/95 p-3 sm:p-4">
                <H>{T('โทษปรับเมื่อตะลุยต่อเนื่อง', 'Consecutive play penalties')} · Lv.{level}</H>
                <p className="mb-2 text-[12px] leading-snug text-gray-400">
                  {tx(data.ui.LABYRINTH_MAIN_TIP_DESC_1, lang)} {T('ค่าในตาราง = เรนเจอร์ฝั่งเราเทียบกับปกติ · ผนึก = เรนเจอร์ที่ถูกผนึกเพิ่มต่อการต่อสู้ · โบนัส = ตัวคูณคะแนนโบราณวัตถุ',
                    'Values are your Rangers vs. normal · Sealed = extra Rangers sealed per battle · Bonus = Artifact point multiplier')}
                </p>
                <PenaltyTable list={data.penalties[level]} T={T} ui={data.ui} lang={lang} />
              </section>
            )}

          </>
        )}
      </main>

      {enemy && (
        <TowerEnemyPopup enemy={enemy} name={tx(enemy.name, lang)} bossLabel={T('บอส', 'Boss')} T={T} onClose={() => setEnemy(null)} />
      )}
    </div>
  )
}

const bossOf = (m: LbMap) => m.tiles.find(t => t.t.includes('B_BOSS')) ?? m.tiles.at(-1)

/** หัวหน้า: ฉากอวกาศ + ชื่อโหมด + ซีซั่น + กติกาหลัก + ภาพประจำโหมด */
function Hero({ data, lang, T }: { data: LabyrinthIndex; lang: L; T: Tfn }) {
  const s = data.season
  const month = s ? new Date(s.year, s.month - 1, 1).toLocaleDateString(lang === 'en' ? 'en-US' : LOCALE[lang], { month: 'long', year: 'numeric' }) : ''
  const battles = Object.values(data.stages).filter(x => x.type !== 'BOSS').length
  return (
    <section className="relative overflow-hidden rounded-2xl border border-indigo-200/20 bg-[#140f2e] shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
      <GameIcon icon={{ atlas: 'laby', frame: 'labyrinth_map_space_bg.png' }} fit="cover" className="absolute inset-0 w-full h-full opacity-90" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0d0a24]/95 via-[#0d0a24]/70 to-[#0d0a24]/10" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0d0a24]/90 to-transparent" />
      <div className="relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center gap-3 sm:gap-4 lg:gap-6 p-3 sm:p-5 lg:px-6 lg:py-6">
        <div className="min-w-0 flex flex-col">
          <GameIcon icon={{ atlas: 'laby16', frame: `ml_labyrinth_title_${IMG_LANG[lang]}.png` }} alt={tx(data.ui.FRIEND_HOME_LABYRINTH, lang)}
            className="h-[44px] sm:h-[56px] lg:h-[64px] w-auto self-start drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {s && <span className="rounded-md bg-indigo-400/25 px-2 text-[11px] font-bold leading-6 text-indigo-50 ring-1 ring-indigo-300/40">{T(`ซีซั่น ${s.no}`, `SEASON ${s.no}`)}</span>}
            {month && <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-2 text-[11.5px] font-semibold leading-6 text-white ring-1 ring-white/15"><span className="material-icons-round text-[15px] text-amber-300">event</span>{month}</span>}
            <span className="rounded-md bg-amber-400/20 px-2 text-[11px] font-bold leading-6 text-amber-100 ring-1 ring-amber-300/40">{T('ล่าสุดในไฟล์เกม', 'Latest in game files')}</span>
          </div>
          <p className="mt-2.5 font-[family-name:var(--font-line)] text-[16px] sm:text-[19px] lg:text-[22px] leading-snug text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{tx(data.ui.BALANCE_ABOUT_ARTIFACT, lang)}</p>
          <p className="mt-1 text-[12px] sm:text-[12.5px] lg:text-[13.5px] leading-snug text-white/75 max-w-[620px]">{tx(data.ui.LABYRINTH_BOSS_DESC, lang)} {tx(data.ui.LABYRINTH_CHALLENGE_POPUP_3, lang)}</p>
          <ul className="mt-3 lg:mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 lg:gap-2">
            {[
              // ไอคอน = ภาพของเกมเอง (ลูกบาศก์ช่อง · แท่นด่านต่อสู้ · หีบโบราณวัตถุ · ป้ายเขาวงกต)
              { k: 'map', icon: { atlas: 'laby', frame: 'labyrinth_area_block.png' }, v: `${data.maps.length}`, l: T('แผนที่', 'Maps') },
              { k: 'battle', icon: { atlas: 'laby', frame: 'labyrinth_landmark_stage.png' }, v: `${battles}`, l: T('ด่านต่อสู้', 'Battle stages'), big: true },
              { k: 'art', icon: { atlas: 'laby', frame: 'labyrinth_landmark_artifactbox1.png' }, v: `${Object.keys(data.artifacts).length}`, l: T('โบราณวัตถุ', 'Artifacts'), big: true },
              { k: 'lv', icon: { atlas: 'laby16', frame: 'labyrinth_main_labyrinth_icon.png' }, v: '1–3', l: tx(data.ui.LABYRINTH_MAIN_LEVEL_TITLE, lang) || 'Level' },
            ].map(x => (
              <li key={x.k} className="flex flex-col gap-0.5 rounded-xl bg-black/40 px-2.5 py-1.5 lg:py-2 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="flex items-center gap-1.5">
                  {/* ภาพของบนช่อง (188×160) มีขอบใสรอบ ~25% → ขยายให้ตัวภาพเท่าลูกบาศก์/ป้ายข้างๆ */}
                  <span className="h-7 w-7 lg:h-8 lg:w-8 shrink-0" style={'big' in x ? { transform: 'scale(1.45) translateY(-3%)' } : undefined}>
                    <GameIcon icon={x.icon as TIcon} className="h-full w-full drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
                  </span>
                  <span className="font-[family-name:var(--font-line)] text-[16px] lg:text-[19px] leading-none text-white tabular-nums">{x.v}</span>
                </span>
                <span className="block truncate text-[10.5px] lg:text-[11.5px] leading-tight text-gray-300">{x.l}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <div className="relative overflow-hidden rounded-xl ring-2 ring-white/25 shadow-[0_8px_20px_rgba(0,0,0,0.45)] aspect-[466/212] bg-[#1b1440]">
            <GameIcon icon={{ atlas: 'laby', frame: 'labyrinth_main_info_img.png' }} fit="cover" className="absolute inset-0 w-full h-full" />
          </div>
        </div>
      </div>
    </section>
  )
}

/** สรุปช่องของแผนที่ (ตามเลเวลที่เลือก) แบ่ง 3 กลุ่ม + ธาตุที่ห้ามลง — แบบกล่อง "ไอเทมจากป้อม" ของ Event Stage */
const TILE_GROUPS = [
  { id: 'battle', th: 'ด่านต่อสู้', en: 'Battles', icon: 'sports_martial_arts', text: 'text-rose-300', bar: 'bg-rose-400', ring: 'ring-rose-300/25', glow: 'from-rose-500/15', test: (k: string) => k.startsWith('B_') },
  { id: 'box', th: 'หีบโบราณวัตถุ', en: 'Artifact chests', icon: 'inventory_2', text: 'text-amber-300', bar: 'bg-amber-400', ring: 'ring-amber-300/25', glow: 'from-amber-500/15', test: (k: string) => k.startsWith('BOX') },
  { id: 'etc', th: 'ช่องพิเศษ', en: 'Special tiles', icon: 'auto_awesome', text: 'text-violet-300', bar: 'bg-violet-400', ring: 'ring-violet-300/25', glow: 'from-violet-500/15', test: () => true },
] as const
const TILE_ORDER = ['B_NORMAL', 'B_HALF', 'B_DUAL', 'B_BOSS', 'BOX_A', 'BOX_B', 'BOX_C', 'BOX_BF_A', 'BOX_BF_B', 'BOX_BF_C', 'BOX_DF_A', 'BOX_DF_B', 'BOX_DF_C', 'EXCHANGE', 'REVIVAL_5', 'REVIVAL_10', 'PASS']
const tileGrade = (k: string) => { const m = k.match(/^BOX(?:_[BD]F)?_([ABC])$/); return m ? 3 - 'ABC'.indexOf(m[1]) : 0 }

function MapLegend({ map, level, data, name, lang, T }: { map: LbMap; level: number; data: LabyrinthIndex; name: (t: string) => string; lang: L; T: Tfn }) {
  const [open, setOpen] = useState(false)
  const counts = new Map<string, number>()
  for (const t of map.tiles) { const k = t.t[level - 1]; if (k !== 'START') counts.set(k, (counts.get(k) ?? 0) + 1) }
  const restricts = [...new Set(map.tiles.map(t => data.stages[t.s[level - 1]]?.restrict).filter((r): r is string => !!r))]
  const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1
  const left = new Set(counts.keys())
  const groups = TILE_GROUPS.map(g => {
    const keys = [...left].filter(k => g.test(k)).sort((a, b) => TILE_ORDER.indexOf(a) - TILE_ORDER.indexOf(b))
    keys.forEach(k => left.delete(k))
    return { ...g, items: keys.map(k => ({ k, n: counts.get(k)! })), sum: keys.reduce((s, k) => s + counts.get(k)!, 0) }
  }).filter(g => g.sum > 0)

  return (
    <div className="border-t border-white/10 bg-black/20">
      {/* ปกติปิดไว้ — กดหัวข้อเพื่อเปิดดู (แถบสัดส่วนเห็นตลอด) */}
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.03]">
        <span className="flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-300">
          <span className="material-icons-round text-[18px] text-cyan-300">grid_view</span>{T('ช่องในแผนที่', 'Tiles on this map')}
        </span>
        <span className="mx-1 flex h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10" role="img" aria-label={groups.map(g => `${trT(g)} ${g.sum}`).join(', ')}>
          {groups.map(g => <span key={g.id} className={`${g.bar} border-r border-black/40 last:border-r-0`} style={{ width: `${(g.sum / total) * 100}%` }} />)}
        </span>
        <span className="shrink-0 text-[11.5px] text-gray-400 tabular-nums">{T(`${total} ช่อง`, `${total} tiles`)}</span>
        <span className={`material-icons-round shrink-0 text-[20px] text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}>expand_more</span>
      </button>
      {open && (
      <div className="px-3 pb-3">
      <div className={`grid grid-cols-1 gap-2 ${restricts.length ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
        {groups.map(g => (
          <section key={g.id} className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${g.glow} to-black/30 ring-1 ${g.ring}`}>
            <h3 className="flex items-center gap-1.5 px-2.5 pt-2 pb-1 text-[12px] font-semibold text-white">
              <span className={`material-icons-round text-[16px] ${g.text}`}>{g.icon}</span>{trT(g)}
              <span className="ml-auto font-[family-name:var(--font-line)] text-[18px] leading-none text-white tabular-nums">{g.sum}</span>
            </h3>
            <ul className="px-1.5 pb-2.5">
              {g.items.map(({ k, n }) => {
                const icon = landmarkOf(k)
                const grade = tileGrade(k)
                return (
                  <li key={k} className="flex items-center gap-2 rounded-lg px-1 py-0.5">
                    {icon ? <GameIcon icon={icon} className="w-9 h-9 shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" />
                      : <span className="material-icons-round w-9 shrink-0 text-center text-[22px] text-cyan-300">shield</span>}
                    {grade > 0 && <GradeIcon grade={grade} className="w-5 h-5 shrink-0" />}
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-gray-200">{name(k).replace(/^\[[ABC]\]\s*/, '')}</span>
                    <span className="shrink-0 font-[family-name:var(--font-line)] text-[16px] text-white tabular-nums">×{n}</span>
                  </li>
                )
              })}
            </ul>
            <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 ${g.bar} opacity-70`} />
          </section>
        ))}
        {restricts.length > 0 && (
          <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-red-500/15 to-black/30 ring-1 ring-red-300/25">
            <h3 className="flex items-center gap-1.5 px-2.5 pt-2 pb-1 text-[12px] font-semibold text-white">
              <span className="material-icons-round text-[16px] text-red-300">block</span>{T('ห้ามลงในบางด่าน', 'Restricted in some stages')}
            </h3>
            <ul className="px-1.5 pb-2.5">
              {restricts.map(r => (
                <li key={r} className="flex items-center gap-2 rounded-lg px-1 py-0.5">
                  <GameIcon icon={restrictIcon(r)} className="w-9 h-9 shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" />
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-gray-200">{tx(data.ui[`RESTRICT_${r}`], lang)}</span>
                </li>
              ))}
            </ul>
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-red-400 opacity-70" />
          </section>
        )}
      </div>
      </div>
      )}
    </div>
  )
}

/** รายละเอียดช่องที่เลือก — โครงแบบหน้าด่านของ /event-stage:
 *  หัว = ฉากต่อสู้ของเกม (labyrinth_battle_bg_* ต่อกันแนวนอน ทับฉากอวกาศ) + ชิปข้อมูล · ภาพประจำช่อง (470×150) ฝั่งขวาบนจอใหญ่
 *  ล่าง = คำอธิบาย / ข้อห้าม / บอส แล้วตามด้วยหัวข้อ โบราณวัตถุ · ศัตรู */
const BATTLE_BG: Record<string, string> = { NORMAL: 'normal', HALF: 'normal', DUAL: 'dual', BOSS: 'boss' }

function TileDetail({ tile, level, data, lang, T, name, onEnemy }: {
  tile: LbTile; level: number; data: LabyrinthIndex; lang: L; T: Tfn; name: (t: string) => string; onEnemy: (e: TEnemy) => void
}) {
  const type = tile.t[level - 1]
  const code = tile.s[level - 1]
  const s = data.stages[code]
  const bg = s ? BATTLE_BG[s.type] : null
  const step = tile.u + tile.v
  const note = s ? tx(data.ui[`LABYRINTH_${s.type}_BATTLE_DESC`], lang)
    : /^BOX_BF_/.test(type) ? T('หีบแห่งพร — สุ่มได้โบราณวัตถุบัฟ 1 ชิ้นจากรายการด้านล่าง', 'Blessed chest — draws one buff Artifact from the list below')
    : /^BOX_DF_/.test(type) ? T('หีบต้องสาป — สุ่มได้โบราณวัตถุดีบัฟ 1 ชิ้นจากรายการด้านล่าง', 'Cursed chest — draws one debuff Artifact from the list below')
    : /^BOX/.test(type) ? T('เปิดหีบแล้วสุ่มได้โบราณวัตถุ 1 ชิ้นจากรายการด้านล่าง', 'Open to draw one Artifact from the list below')
    : type === 'EXCHANGE' ? tx(data.ui.LABY_ARTIFACT_EXCHANGE_DESC, lang)
    : /^REVIVAL_/.test(type) ? T(`มินิเกมคืนสภาพ — ปลดผนึกเรนเจอร์ที่ถูกผนึก (ระดับ ${type.split('_')[1]})`, `Revival mini-game — unseal sealed Rangers (tier ${type.split('_')[1]})`)
    : type === 'PASS' ? T('ผ่านได้เลย ไม่ต้องต่อสู้', 'Pass through without a battle')
    : T('จุดเริ่มต้น — เดินไปทางขวาบนหรือขวาล่างทีละช่อง จนถึงบอสขวาสุด', 'Start — move up-right or down-right one tile at a time until the boss on the far right')

  return (
    <section className="rounded-2xl border border-white/10 bg-[#181026]/95 overflow-hidden">
      {/* ── หัว: ฉากต่อสู้ ── */}
      <div className="relative flex min-h-[150px] flex-col justify-end overflow-hidden bg-[#0b0820] sm:min-h-[180px] md:min-h-[210px] md:flex-row md:items-stretch md:justify-between md:gap-4">
        <GameIcon icon={{ atlas: 'laby', frame: 'labyrinth_map_space_bg.png' }} fit="cover" className="absolute inset-0 h-full w-full opacity-90" />
        {bg && <div aria-hidden className="absolute inset-0 bg-repeat-x bg-[length:auto_100%]" style={{ backgroundImage: `url(${LERICO_ORIGIN}/res/labyrinth_battle/labyrinth_battle_bg_${bg}.png)` }} />}
        {/* ช่องที่ไม่ใช่ด่านต่อสู้: ภาพประจำช่องของเกมเต็มหัว — ตัวเบลอเติมสีทั้งแถบ + ตัวคมชิดขวา ค่อยๆ จางไปทางซ้าย */}
        {!s && (
          <>
            <div aria-hidden className="absolute inset-0 scale-110 opacity-50 blur-2xl">
              <GameIcon icon={entryImgOf(type)} fit="cover" className="h-full w-full" />
            </div>
            <div aria-hidden className="absolute inset-y-0 right-0 w-full md:w-[72%]"
              style={{ maskImage: 'linear-gradient(to right, transparent, #000 40%)', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 40%)' }}>
              <GameIcon icon={entryImgOf(type)} fit="cover" className="h-full w-full" />
            </div>
          </>
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-transparent" />

        {/* มุมซ้ายบน: ก้าวที่ + ข้อห้าม */}
        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 sm:left-4">
          <span className="inline-flex h-7 items-center rounded-full bg-black/55 px-2.5 text-[12px] text-white ring-1 ring-white/15">
            {T('ก้าวที่', 'Step')}<b className="ml-1 font-[family-name:var(--font-line)] text-[14px] font-normal tabular-nums">{step}</b><span className="text-white/50">/10</span>
          </span>
          {s?.restrict && (
            <span className="inline-flex h-7 items-center gap-1 rounded-full bg-rose-950/70 pl-0.5 pr-2.5 text-[12px] text-rose-100 ring-1 ring-rose-300/40">
              <GameIcon icon={restrictIcon(s.restrict)} className="h-6 w-6" />{tx(data.ui[`RESTRICT_${s.restrict}`], lang)}
            </span>
          )}
        </div>

        {/* ล่างซ้าย: ชื่อ + ข้อมูลด่าน */}
        <div className={`relative px-3 pb-3 sm:px-4 sm:pb-4 md:self-end ${s ? 'pt-3 md:pt-14' : 'pt-14'}`}>
          {code && <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{code}</p>}
          <h3 className="flex items-center gap-2 font-[family-name:var(--font-line)] text-[22px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:text-[26px]">
            {landmarkOf(type) && <GameIcon icon={landmarkOf(type)!} className="h-10 w-10 shrink-0 sm:h-12 sm:w-12" />}
            <span className="min-w-0">
              {name(type)}
              {s?.boss && <span className="block font-sans text-[13px] font-semibold text-red-200/90">{tx(s.boss.name, lang)}</span>}
            </span>
          </h3>
          {s && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Chip label={T('เวลา', 'Time limit')}><span className="material-icons-round pl-1 text-[15px] text-amber-300">timer</span>{s.timeSec}{T(' วิ', 's')}</Chip>
              <Chip label={T('ระยะสนาม', 'Distance')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ระยะ', 'Dist.')}</span>{fmt(s.distance)}</Chip>
              <Chip label={T('เลเวลศัตรู', 'Enemy level')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ศัตรู Lv.', 'Enemy Lv.')}</span>{s.enemyLevel[0] === s.enemyLevel[1] ? fmt(s.enemyLevel[0]) : `${fmt(s.enemyLevel[0])}–${fmt(s.enemyLevel[1])}`}</Chip>
              {s.boss && <Chip label={T('เลเวลบอส', 'Boss level')}><span className="pl-1.5 text-[11px] text-red-200">{T('บอส Lv.', 'Boss Lv.')}</span>{fmt(s.boss.level)}</Chip>}
              {s.type !== 'BOSS' && <Chip label={T('HP ป้อมเรา', 'Your tower HP')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ป้อมเรา', 'Ours')}</span>{short(s.allyTowerHp)}</Chip>}
              {s.type !== 'BOSS' && <Chip label={T('HP ป้อมศัตรู', 'Enemy tower HP')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ป้อมศัตรู', 'Enemy')}</span>{short(s.enemyTowerHp)}</Chip>}
            </div>
          )}
        </div>

        {/* ขวา: ด่านต่อสู้ = ป้อมศัตรู/บอส (อนิเมชัน) — มือถืออยู่บนสุดของหัว */}
        {s ? (
          <div className="relative z-10 order-first mx-3 mt-12 shrink-0 sm:mx-4 md:order-none md:my-3 md:ml-0 md:mr-3 md:w-[300px] lg:w-[360px]">
            <LabyTowers s={s} T={T} className="h-[150px] sm:h-[170px] md:h-full md:min-h-[180px]" />
          </div>
        ) : null}
      </div>

      {/* ── เนื้อหา ── */}
      <div className="space-y-4 p-3 sm:p-4">
        <div className="space-y-2">
          {note && (
            <p className="flex items-start gap-2 text-[13.5px] leading-snug text-gray-100">
              <span className="material-icons-round mt-px text-[18px] text-cyan-300">info</span>{note}
            </p>
          )}
          {s?.restrict && (
            <p className="flex items-start gap-2 text-[12.5px] leading-snug text-rose-200/90">
              <span className="material-icons-round mt-px text-[18px] text-rose-300">block</span>{tx(data.ui[`RESTRICT_DESC_${s.restrict}`], lang)}
            </p>
          )}
          {s && s.type !== 'BOSS' && tx(data.ui.LABYRINTH_NORMAL_DESC, lang) && (
            <p className="flex items-start gap-2 text-[12.5px] leading-snug text-emerald-200/90">
              <span className="material-icons-round mt-px text-[18px] text-emerald-300">stars</span>{tx(data.ui.LABYRINTH_NORMAL_DESC, lang)}
            </p>
          )}
          {s?.type === 'BOSS' && tx(data.ui.LABYRINTH_BOSS_DESC, lang) && (
            <p className="flex items-start gap-2 text-[12.5px] leading-snug text-amber-200/90">
              <span className="material-icons-round mt-px text-[18px] text-amber-300">lock</span>{tx(data.ui.LABYRINTH_BOSS_DESC, lang)}
            </p>
          )}
        </div>

        {s ? <BattleBody s={s} data={data} lang={lang} T={T} onEnemy={onEnemy} />
          : /^BOX/.test(type) ? (
            <section>
              <H icon={ARTIFACT_ICON}>{T('โบราณวัตถุที่สุ่มได้', 'Possible Artifacts')}</H>
              <GroupList group={code} data={data} lang={lang} T={T} />
            </section>
          ) : type === 'EXCHANGE' ? <ExchangeDetail code={code} data={data} lang={lang} T={T} /> : null}
      </div>
    </section>
  )
}

const Grades = ({ list }: { list: number[] }) => <span className="inline-flex shrink-0 -space-x-1">{list.map(g => <GradeIcon key={g} grade={g} className="w-5 h-5" />)}</span>

const ARTIFACT_ICON = { atlas: 'laby16', frame: 'labyrinth_main_icon_artifact.png' } as const

/** โบราณวัตถุเมื่อชนะ + ศัตรูตามช่วง (คอลัมน์ขวา) */
function BattleBody({ s, data, lang, T, onEnemy }: { s: LbStage; data: LabyrinthIndex; lang: L; T: Tfn; onEnemy: (e: TEnemy) => void }) {
  const [detail, setDetail] = useState<MainStageDetail | null>(null)
  const [err, setErr] = useState(false)
  const [tab, setTab] = useState(0)
  useEffect(() => {
    let live = true
    setDetail(null); setErr(false)
    apiFetch(`/api/labyrinth/${s.code}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MainStageDetail) => { if (live) setDetail(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [s.code])
  return (
    <>
      {s.rewards.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <H icon={ARTIFACT_ICON}>{T('โบราณวัตถุเมื่อชนะ', 'Artifacts on victory')}</H>
            {s.rewards.length > 1 && (
              <div className="mb-2 ml-auto flex rounded-lg bg-black/30 p-0.5 ring-1 ring-white/10" role="tablist">
                {s.rewards.map((g, i) => (
                  <button key={g} role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
                    className={`h-7 rounded-md px-2.5 text-[12px] ${tab === i ? 'bg-amber-400/20 font-semibold text-amber-50 ring-1 ring-amber-300/50' : 'text-gray-300 hover:bg-white/10'}`}>
                    <span className="inline-flex items-center gap-1">{T('ชุด', 'Set')} {i + 1}<Grades list={groupSummary(g, data).grades} /></span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <GroupList group={s.rewards[Math.min(tab, s.rewards.length - 1)]} data={data} lang={lang} T={T} />
        </div>
      )}
      <div>
        <H>{T('ศัตรู', 'Enemies')} · {s.enemyCount}</H>
        {err && <p className="text-sm text-rose-300">{T('โหลดศัตรูไม่ได้', 'Could not load enemies')}</p>}
        {!detail && !err && <EnemySkeleton />}
        {detail && (
          <ol className="space-y-2">
            {detail.waves.map((w, i) => (
              <li key={i} className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
                <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5">
                  <span className={`flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ring-1 ${TRIGGER_TONE[w.trigger] ?? TRIGGER_TONE.SPECIAL}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 text-[13px] text-white">{triggerText(w, T)}</span>
                  <span className="shrink-0 rounded-full bg-white/10 px-1.5 text-[11px] leading-5 text-gray-300 tabular-nums">{w.enemies.length}</span>
                </div>
                <EnemyList list={w.enemies} lang={lang} T={T} onEnemy={onEnemy} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  )
}

const GROUP_TAG: Record<string, [string, string]> = {
  fir: ['ธาตุไฟ', 'Fire'], wat: ['ธาตุน้ำ', 'Water'], tre: ['ธาตุไม้', 'Wood'], lig: ['ธาตุแสง', 'Light'], dar: ['ธาตุมืด', 'Dark'],
  str: ['ชนิดพลัง', 'Strength'], agi: ['ชนิดว่องไว', 'Agility'], int: ['ชนิดไหวพริบ', 'Intelligence'],
}
/** ชื่อกลุ่มแลก: a2_grp_ex_fir → โบราณวัตถุธาตุไฟ */
function groupLabel(g: string, T: Tfn) {
  const tag = GROUP_TAG[g.split('_').at(-1) ?? '']
  return tag ? T(`โบราณวัตถุ${tag[0]}`, `${tag[1]} Artifacts`) : g
}

function ExchangeDetail({ code, data, lang, T }: { code: string; data: LabyrinthIndex; lang: L; T: Tfn }) {
  const groups = data.exchanges[code] ?? []
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <H icon={ARTIFACT_ICON}>{T('กลุ่มที่แลกได้', 'Exchange groups')}</H>
      <ul className="space-y-1.5">
        {groups.map(g => {
          const sm = groupSummary(g, data)
          const on = open === g
          return (
            <li key={g} className="rounded-lg bg-black/20 ring-1 ring-white/[0.06]">
              <button onClick={() => setOpen(on ? null : g)} aria-expanded={on} className="flex w-full items-center gap-2 px-2.5 py-2 text-left">
                <Grades list={sm.grades} />
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-gray-200">{groupLabel(g, T)}</span>
                <span className="text-[11.5px] text-gray-400">{sm.count}</span>
                <span className="material-icons-round text-[18px] text-gray-400">{on ? 'expand_less' : 'expand_more'}</span>
              </button>
              {on && <div className="px-2 pb-2"><GroupList group={g} data={data} lang={lang} T={T} /></div>}
            </li>
          )
        })}
      </ul>
    </>
  )
}
