'use client'

// ====================================================
// Public Ranger Book — ดูข้อมูลเรนเจอร์ทั้งหมด (ไม่ต้อง login)
// ตัวกรองทุกหมวดมาจากโค้ด/ฟิลด์ของเกม (ranger-book.json + ranger-filters.json — src/server/api/ranger-filters)
// ====================================================

import { tr } from '@/i18n/ui'
import { apiFetch } from '@/lib/staticApi'
import { makeRangerMatcher, useRangerNames } from '@/lib/rangerSearch'
import { useState, useEffect, useMemo, useCallback } from 'react'
import GachaRangerDetailPopup from '@/components/GachaRangerDetailPopup'
import type { RangerFiltersPayload } from '@/server/api/ranger-filters/route'
import { useLanguage } from '@/contexts/LanguageContext'
import Pagination from '@/components/Pagination'
import { usePageLoading } from '@/lib/pageLoading'
import { ActiveFilters, FilterButton, FilterSheet, countSelected, useFacets, type Facet, type FacetModes, type FacetState } from '@/components/book/BookFilter'
import { RANGER_FX_LABEL, RANGER_FX_GROUP, RANGER_KIND_LABEL, ELEMENT_SWAP } from './labels'


interface RangerRecord {
  id: string
  name: string
  grade: number | null
  evolution: string | null
  type: string | null
  role: string | null
  element: string | null
  sortOrder: number
  syncedAt: string
  /** ไซส์ยักษ์ (unitSpecialAbilityType COLOSSUS) */
  giant?: boolean
  /** บิน (unitSpecialAbilityType FLIGHT) */
  flying?: boolean
}

// ─── Constants ────────────────────────────────────
const EVOLUTION_LIST = [
  { value: 'normal', label: 'Normal Ranger', color: 'text-yellow-300 border-yellow-500 bg-yellow-500/20', tone: 'bg-yellow-600' },
  { value: 'ultra',  label: 'Ultra Ranger',  color: 'text-cyan-300 border-cyan-500 bg-cyan-500/20', tone: 'bg-cyan-700' },
  { value: 'hyper',  label: 'Hyper Ranger',  color: 'text-pink-300 border-pink-500 bg-pink-500/20', tone: 'bg-pink-700' },
]
const TYPE_LIST = [
  { value: 'STR', img: '/gacha/images/Str.png', key: 'ARENA_TYPE_STR', en: 'Strength' },
  { value: 'AGI', img: '/gacha/images/Agi.png', key: 'ARENA_TYPE_AGI', en: 'Agility' },
  { value: 'INT', img: '/gacha/images/Int.png', key: 'ARENA_TYPE_INT', en: 'Intelligence' },
]
// unitType ของเกม — ป้ายในตาราง
const ROLE_LIST = [
  { value: 'ATTACK',  label: 'Attack',  color: 'text-red-300 border-red-500 bg-red-500/20'         },
  { value: 'SPLASH',  label: 'Splash',  color: 'text-orange-300 border-orange-500 bg-orange-500/20' },
  { value: 'HP',      label: 'HP',      color: 'text-green-300 border-green-500 bg-green-500/20'    },
  { value: 'SPEED',   label: 'Speed',   color: 'text-yellow-300 border-yellow-500 bg-yellow-500/20' },
  { value: 'BALANCE', label: 'Balance', color: 'text-blue-300 border-blue-500 bg-blue-500/20'       },
  { value: 'SUPPORT', label: 'Support', color: 'text-purple-300 border-purple-500 bg-purple-500/20' },
  { value: 'SPECIAL', label: 'Special', color: 'text-pink-300 border-pink-500 bg-pink-500/20'       },
]
// unitElement ของเกม (tree เก็บเป็น wood ใน ranger-book) — ป้าย = UNIT_ELEMENT_<x>
const ELEMENT_LIST = [
  { value: 'fire',  key: 'UNIT_ELEMENT_FIRE',  label: 'Fire',  img: '/gacha/images/Fire.png'  },
  { value: 'water', key: 'UNIT_ELEMENT_WATER', label: 'Water', img: '/gacha/images/Water.png' },
  { value: 'wood',  key: 'UNIT_ELEMENT_TREE',  label: 'Wood',  img: '/gacha/images/Tree.png'  },
  { value: 'light', key: 'UNIT_ELEMENT_LIGHT', label: 'Light', img: '/gacha/images/Light.png' },
  { value: 'dark',  key: 'UNIT_ELEMENT_DARK',  label: 'Dark',  img: '/gacha/images/Dark.png'  },
  { value: 'none',  key: 'UNIT_ELEMENT_NONE',  label: 'None',  img: null                       },
]
// attackSpeedType / moveSpeedType — ป้าย = PROFILE_SPEED_<x>
const SPEED_LIST = [
  { value: 'VERYFAST', en: 'Very Fast' }, { value: 'FAST', en: 'Fast' }, { value: 'NORMAL', en: 'Normal' },
  { value: 'SLOW', en: 'Slow' }, { value: 'VERYSLOW', en: 'Very Slow' },
]
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

// ─── Helpers ──────────────────────────────────────
function gradeImg(grade: number, evolution?: string | null) {
  if (evolution === 'hyper') return `/gacha/images/${grade}%23star.png`
  if (evolution === 'ultra') return `/gacha/images/${grade}+star.png`
  return `/gacha/images/${grade}star.png`
}
function evolutionBadge(evo: string | null) {
  return EVOLUTION_LIST.find(x => x.value === evo) ?? EVOLUTION_LIST[0]
}
function typeImg(type: string | null): string | null {
  return TYPE_LIST.find(x => x.value === type)?.img ?? null
}
const ELEM_ALIAS: Record<string, string> = {
  tree: 'wood', nature: 'wood', earth: 'wood', plant: 'wood',
  holy: 'light', shadow: 'dark',
}
function elementImg(elem: string | null): string | null {
  if (!elem) return null
  const key = ELEM_ALIAS[elem.toLowerCase()] ?? elem.toLowerCase()
  return ELEMENT_LIST.find(x => x.value === key)?.img ?? null
}
/** ป้ายเรนเจอร์ชนิดพิเศษ (unitSpecialAbilityType): ไซส์ยักษ์ = เหลือง · บิน = ฟ้า */
function SpecialBadge({ label, tone }: { label: string; tone: 'giant' | 'flying' }) {
  const c = tone === 'giant' ? 'border-amber-400/60 bg-amber-500/15 text-amber-300' : 'border-sky-400/60 bg-sky-500/15 text-sky-300'
  return (
    <span title={label}
      className={`inline-flex items-center rounded border px-1 py-px text-[9px] sm:text-[10px] font-bold leading-tight whitespace-nowrap shrink-0 ${c}`}>
      {label}
    </span>
  )
}
function roleBadge(role: string | null) {
  return ROLE_LIST.find(x => x.value === role) ?? null
}

interface Row { r: RangerRecord; v: Record<string, string[]> }
const NONE: string[] = []

// โหลดครั้งเดียวต่อ session
let filtersCache: RangerFiltersPayload | null = null
// ⚠ ต้องตรงกับ RANGER_FILTERS_VERSION ใน src/server/api/ranger-filters/route.ts (อยู่ใน URL กันแคชเก่า)
const FILTERS_VERSION = 1

export default function PublicRangerBookPage() {
  const { t, T, tRanger, tStat, tAbility } = useLanguage()
  const [rangers, setRangers] = useState<RangerRecord[]>([])
  const [loading, setLoading] = useState(true)
  usePageLoading(loading)
  const [search, setSearch] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [sel, setSel] = useState<FacetState>({})
  const [modes, setModes] = useState<FacetModes>({})
  const [detailRanger, setDetailRanger] = useState<RangerRecord | null>(null)
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(0)
  const [fdata, setFdata] = useState<RangerFiltersPayload | null>(filtersCache)
  const [fLoading, setFLoading] = useState(false)
  const [fError, setFError] = useState(false)

  useEffect(() => {
    apiFetch('/api/ranger-book')
      .then(r => r.json())
      .then(d => {
        const list: RangerRecord[] = d.rangers ?? []
        setRangers(list); setLoading(false)
        // ?r=<รหัสเรนเจอร์> → เปิดป๊อปอัปเรนเจอร์ตัวนั้นทันที (ลิงก์จากหน้า Update History) · &tab=history = เลื่อนไปที่ประวัติอัปเดต
        const r = new URLSearchParams(location.search).get('r')
        const hit = r ? list.find(x => x.id === r) : undefined
        if (hit) setDetailRanger(hit)
      })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => { setPage(0) }, [search, sel, modes, pageSize])

  // ชื่อไทย + อังกฤษ สำหรับค้นข้ามภาษา — โหลดตอนเริ่มพิมพ์ค้นหาครั้งแรก (src/lib/rangerSearch.ts)
  const names = useRangerNames(search.trim() !== '')

  // ข้อมูลตัวกรองชุดใหญ่ (Ability / เอฟเฟกต์สกิล / ความเร็ว …) — โหลดตอนเปิดหน้าต่างตัวกรองครั้งแรก
  useEffect(() => {
    if (!filterOpen || filtersCache) return
    let cancelled = false
    setFLoading(true); setFError(false)
    apiFetch(`/api/ranger-filters?v=${FILTERS_VERSION}`)
      .then(r => (r.ok ? r.json() as Promise<RangerFiltersPayload> : null))
      .then(d => {
        // ไฟล์ยังเป็นรุ่นเก่า/ไม่มี (ก่อน Daily Data รอบถัดไป) → หมวดเหล่านี้ใช้ไม่ได้ แต่หมวดพื้นฐานยังใช้ได้
        if (!d?.units || !Array.isArray(d.abilities) || !Array.isArray(d.skillFx)) { if (!cancelled) setFError(true); return }
        filtersCache = d
        if (!cancelled) setFdata(d)
      })
      .catch(() => { if (!cancelled) setFError(true) })
      .finally(() => { if (!cancelled) setFLoading(false) })
    return () => { cancelled = true }
  }, [filterOpen])

  const prop = useCallback((key: string, en: string) => t('property', key, en).replace(/\\n|\n/g, ' ').trim(), [t])
  const clean = (s: string) => s.replace(/\\n|\n/g, ' ').replace(/\s+/g, ' ').trim()

  // แถวที่พร้อมกรอง: โค้ดของทุกหมวดต่อเรนเจอร์ (คำนวณครั้งเดียวเมื่อข้อมูลเปลี่ยน)
  const rows = useMemo<Row[]>(() => {
    const ab = fdata?.abilities ?? []
    const abKey = ab.map(a => `${a.awaken ? 'a' : 'n'}:${a.nameCode}`)
    const fx = fdata?.skillFx ?? []
    const sorted = [...rangers].sort((a, b) => {
      const aSpecial = a.sortOrder > 2000
      const bSpecial = b.sortOrder > 2000
      if (aSpecial !== bSpecial) return aSpecial ? 1 : -1
      return b.sortOrder - a.sortOrder
    })
    return sorted.map(r => {
      const f = fdata?.units[r.id]
      const has: string[] = []
      if (f?.aw) has.push('aw')
      if (f?.tl) has.push('tl')
      return {
        r,
        v: {
          kind: f ? [f.k] : NONE,
          grade: r.grade != null ? [String(r.grade)] : NONE,
          evo: [r.evolution ?? 'normal'],
          type: r.type ? [r.type] : NONE,
          element: [r.element ?? 'none'],
          special: f?.sp ? [f.sp] : NONE,
          mspd: f?.ms ? [f.ms] : NONE,
          has,
          ability: f?.a ? f.a.map(i => abKey[i]) : NONE,
          fx: f?.s ? f.s.map(i => fx[i]?.code).filter(Boolean) : NONE,
        },
      }
    })
  }, [rangers, fdata])

  // หมวดตัวกรอง — ป้ายใช้ชื่อในเกมก่อน (property / ability) ไม่มีจึงใช้ข้อความของเว็บ
  const facets = useMemo<Facet<Row>[]>(() => {
    const val = (k: string) => (row: Row) => row.v[k]
    const waiting = !fdata
    const abilityOpts = (fdata?.abilities ?? []).map(a => ({
      code: `${a.awaken ? 'a' : 'n'}:${a.nameCode}`,
      label: clean(tAbility(a.nameCode, a.name)),
      icon: a.icon || undefined,
      group: a.awaken ? T('ความสามารถตื่นพลัง', 'Awakening abilities') : a.group ? T('ความสามารถกลุ่ม', 'Group abilities') : T('ความสามารถ', 'Abilities'),
      _o: a.awaken ? 1 : a.group ? 2 : 0,
    })).sort((x, y) => x._o - y._o || x.label.localeCompare(y.label)).map(({ _o, ...o }) => { void _o; return o })
    const fxGroupOrder = Object.keys(RANGER_FX_GROUP)
    const fxLabel = (code: string) => {
      const l = RANGER_FX_LABEL[code]
      if (l) return T(l.th, l.en)
      const sw = ELEMENT_SWAP.exec(code)
      if (sw) {
        const el = (x: string) => { const e = ELEMENT_LIST.find(o => o.key === `UNIT_ELEMENT_${x}`); return e ? prop(e.key, e.label) : x }
        return `${T('เปลี่ยนธาตุศัตรู', 'Change enemy element')}: ${el(sw[1])} → ${el(sw[2])}`
      }
      return code
    }
    const fxGroupOf = (code: string) => RANGER_FX_LABEL[code]?.g ?? (ELEMENT_SWAP.test(code) ? 'ctrl' : 'other')
    const fxOpts = (fdata?.skillFx ?? []).map(f => ({ code: f.code, label: fxLabel(f.code), icon: f.icon, g: fxGroupOf(f.code) }))
      .sort((a, b) => fxGroupOrder.indexOf(a.g) - fxGroupOrder.indexOf(b.g) || a.label.localeCompare(b.label))
      .map(({ g, ...o }) => ({ ...o, group: T(RANGER_FX_GROUP[g].th, RANGER_FX_GROUP[g].en) }))
    const speedOpts = SPEED_LIST.map(s => ({ code: s.value, label: prop(`PROFILE_SPEED_${s.value}`, s.en) }))
    return [
      { key: 'kind', title: T('ประเภทยูนิต', 'Unit kind'), values: val('kind'), layout: 'chips', loading: waiting,
        options: Object.entries(RANGER_KIND_LABEL).map(([code, l]) => ({ code, label: T(l.th, l.en) })) },
      { key: 'grade', title: tStat('Grade'), values: val('grade'), layout: 'chips', iconOnly: true,
        options: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => ({ code: String(g), label: `${g}★`, icon: gradeImg(g) })) },
      { key: 'evo', title: tStat('Evolution'), values: val('evo'), layout: 'chips',
        options: EVOLUTION_LIST.map(e => ({ code: e.value, label: tStat(e.label), tone: e.tone })) },
      { key: 'type', title: tStat('Type'), values: val('type'), layout: 'chips',
        options: TYPE_LIST.map(x => ({ code: x.value, label: prop(x.key, x.en).replace(/\s*Type$/i, ''), icon: x.img })) },
      { key: 'element', title: tStat('Element'), values: val('element'), layout: 'chips',
        options: [
          ...ELEMENT_LIST.map(e => ({ code: e.value, label: prop(e.key, e.label), icon: e.img ?? undefined })),
          { code: 'boss_1', label: 'BOSS 1' }, { code: 'boss_2', label: 'BOSS 2' },
        ] },
      { key: 'special', title: T('ชนิดพิเศษ', 'Special kind'), values: val('special'), layout: 'chips', loading: waiting,
        options: [
          { code: 'FLIGHT', label: clean(tAbility('ab201_flight', 'Flyer')) },
          { code: 'COLOSSUS', label: clean(tAbility('ab236_colossus', 'Super Giant')) },
        ] },
      { key: 'mspd', title: T('ความเร็วเคลื่อนที่', 'Move speed'), values: val('mspd'), layout: 'chips', loading: waiting, options: speedOpts },
      { key: 'has', title: T('มีระบบ', 'Has'), values: val('has'), layout: 'chips', loading: waiting, modes: true,
        options: [
          { code: 'aw', label: tStat('Awakening') },
          { code: 'tl', label: T('ทาเลนต์', 'Talent') },
        ] },
      { key: 'ability', title: tStat('Ability'), values: val('ability'), layout: 'list', loading: waiting, modes: true, options: abilityOpts },
      { key: 'fx', title: T('เอฟเฟกต์สกิล', 'Skill effects'), values: val('fx'), layout: 'list', loading: waiting, modes: true, options: fxOpts },
    ]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fdata, T, tStat, tAbility, prop])

  // ค้นหาก่อน แล้วค่อยกรองด้วยหมวด
  const searched = useMemo(() => {
    // ค้นได้ทั้งชื่อไทย ชื่ออังกฤษ และ id ไม่ว่าอยู่โหมดภาษาไหน
    const match = makeRangerMatcher(search, names)
    return match ? rows.filter(x => match(x.r.id, x.r.name, tRanger(x.r.id, x.r.name))) : rows
  }, [rows, search, names, tRanger])
  const { filtered, counts } = useFacets(searched, facets, sel, modes)
  const displayed = useMemo(() => filtered.map(x => x.r), [filtered])
  const activeFilterCount = countSelected(sel)

  const totalPages = Math.max(1, Math.ceil(displayed.length / pageSize))
  const safePage = Math.min(page, totalPages - 1)
  const pageRows = displayed.slice(safePage * pageSize, (safePage + 1) * pageSize)
  const startRow = safePage * pageSize + 1
  const endRow = Math.min((safePage + 1) * pageSize, displayed.length)
  const closeFilter = useCallback(() => setFilterOpen(false), [])

  return (
    <div>
      {/* Header */}
      <div className="mb-4">
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <span className="material-icons-round text-yellow-400">menu_book</span>
          Ranger Book
        </h1>
        <p className="text-sm text-gray-400 mt-0.5">{tStat('All rangers')} {rangers.length} {tStat('rangers')}</p>
      </div>

      {/* Search + Filter (ไม่ติดหัวจอ — ไม่บังรายการ) */}
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none">search</span>
            <input
              type="text"
              placeholder={tStat('Search ranger name or ID...')}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#231a3d] border border-white/15 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-purple-400 transition-all"
            />
            {search && (
              <button onClick={() => setSearch('')} aria-label={T('ล้างคำค้น', 'Clear search')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors">
                <span className="material-icons-round text-base">close</span>
              </button>
            )}
          </div>
          <FilterButton count={activeFilterCount} onClick={() => setFilterOpen(true)} />
        </div>
        <ActiveFilters facets={facets} sel={sel} onChange={setSel} />
      </div>

      <FilterSheet open={filterOpen} onClose={closeFilter} facets={facets} sel={sel} modes={modes} counts={counts}
        total={displayed.length} unit={tStat('rangers')} onChange={setSel}
        onMode={(k, m) => setModes(x => ({ ...x, [k]: m }))}
        note={fError && !fLoading ? (
          <p className="rounded-lg border border-amber-400/40 bg-[#3a2a10] px-3 py-2 text-xs text-amber-200">
            {T('ข้อมูลตัวกรองบางหมวดยังไม่พร้อม (รออัปเดตข้อมูลรอบถัดไป) — หมวดพื้นฐานยังใช้ได้', 'Some filter data is not ready yet (waiting for the next data update) — the basic filters still work')}
          </p>
        ) : null} />

      {/* Loading */}
      {loading && (
        <div className="text-center py-16">
          <span className="material-icons-round text-5xl text-yellow-400 animate-pulse">menu_book</span>
          <p className="text-gray-400 text-sm mt-3">{tStat('Loading...')}</p>
        </div>
      )}

      {/* Empty */}
      {!loading && rangers.length === 0 && (
        <div className="card-glass rounded-2xl p-12 text-center">
          <span className="material-icons-round text-5xl text-gray-600">menu_book</span>
          <p className="text-gray-400 mt-3">{tStat('No ranger data')}</p>
        </div>
      )}

      {/* Table */}
      {!loading && rangers.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>{tr('แถว:', 'Rows:')}</span>
              {PAGE_SIZE_OPTIONS.map(n => (
                <button key={n} onClick={() => setPageSize(n)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                    pageSize === n
                      ? 'border-purple-400 bg-purple-500/20 text-purple-300'
                      : 'border-white/15 bg-white/5 text-gray-400 hover:border-white/30'
                  }`}>
                  {n}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500">
              {displayed.length > 0 ? `${startRow}–${endRow} ${tStat('of')} ${displayed.length} ${tStat('rangers')}` : `0 ${tStat('rangers')}`}
              {(search || activeFilterCount > 0) && rangers.length !== displayed.length && ` (${tStat('filtered')} ${rangers.length} ${tStat('rangers')})`}
            </p>
          </div>

          <div className="card-glass rounded-2xl overflow-hidden">
            <table className="w-full text-sm table-fixed">
              <colgroup>
                <col className="w-7 sm:w-9" />
                <col className="w-11 sm:w-12" />
                <col className="w-28 sm:w-40" />
                <col className="w-12 hidden sm:table-column" />
                <col className="w-20 hidden sm:table-column" />
                <col className="w-9 sm:w-11" />
                <col className="w-20 hidden sm:table-column" />
                <col className="w-9 sm:w-11" />
              </colgroup>
              <thead>
                <tr className="border-b border-white/10 text-xs text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-2 text-left">#</th>
                  <th className="py-3 px-1 text-left">{tStat('Img')}</th>
                  <th className="py-3 px-2 text-left">{tStat('Name / ID')}</th>
                  <th className="py-3 px-2 text-center hidden sm:table-cell">{tStat('Grade')}</th>
                  <th className="py-3 px-2 text-center hidden sm:table-cell">{tStat('Evolution')}</th>
                  <th className="py-3 px-2 text-center">{tStat('Type')}</th>
                  <th className="py-3 px-2 text-center hidden sm:table-cell">{tStat('Role')}</th>
                  <th className="py-3 px-2 text-center">{tStat('Elem')}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r, idx) => {
                  const evo = evolutionBadge(r.evolution)
                  const tImg = typeImg(r.type)
                  const rBadge = roleBadge(r.role)
                  const eImg = elementImg(r.element)
                  return (
                    <tr key={r.id}
                      onClick={() => setDetailRanger(r)}
                      className="border-b border-white/5 hover:bg-white/10 active:bg-white/15 cursor-pointer transition-colors">
                      <td className="py-2 px-2 text-gray-500 text-xs">{startRow + idx}</td>
                      <td className="py-2 px-1">
                        <div className="w-9 h-12 rounded-lg bg-white/5 overflow-hidden flex items-center justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img loading="lazy" decoding="async" src={`https://rangers.lerico.net/res/${r.id}/${r.id}-thum.png`} alt={r.name}
                            className="max-h-full max-w-full object-contain"
                            onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
                        </div>
                      </td>
                      <td className="py-2 px-2 min-w-0">
                        <p className="text-white font-semibold leading-tight text-xs sm:text-sm break-words">{t('unit', `${r.id}_nm`, r.name)}</p>
                        {/* มือถือ: ดาว + ป้ายไซส์ยักษ์ · จอใหญ่: ID + ป้ายไซส์ยักษ์ */}
                        {(r.grade != null || r.giant || r.flying) && (
                          <div className="flex items-center gap-1 mt-0.5 sm:hidden">
                            {r.grade != null && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img loading="lazy" decoding="async" src={gradeImg(r.grade, r.evolution)} alt={`${r.grade}★`}
                                className="h-3 object-contain"
                                onError={e => { (e.target as HTMLImageElement).style.display='none' }} />
                            )}
                            {r.giant && <SpecialBadge tone="giant" label={tAbility('ab236_colossus', 'Super Giant')} />}
                            {r.flying && <SpecialBadge tone="flying" label={tAbility('ab201_flight', 'Flyer')} />}
                          </div>
                        )}
                        <div className="hidden sm:flex items-center gap-1.5 mt-0.5 min-w-0">
                          <p className="text-gray-500 text-[10px] truncate">{r.id}</p>
                          {r.giant && <SpecialBadge tone="giant" label={tAbility('ab236_colossus', 'Super Giant')} />}
                          {r.flying && <SpecialBadge tone="flying" label={tAbility('ab201_flight', 'Flyer')} />}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center hidden sm:table-cell">
                        {r.grade != null ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" decoding="async" src={gradeImg(r.grade, r.evolution)} alt={`${r.grade}★`} className="h-5 sm:h-6 object-contain mx-auto"
                            onError={e => { (e.target as HTMLImageElement).style.display='none' }} />
                        ) : <span className="text-gray-600">—</span>}
                      </td>
                      <td className="py-2 px-2 text-center hidden sm:table-cell">
                        <span className={`text-xs font-bold px-2 py-1 rounded border ${evo.color}`}>
                          {tStat(evo.label === 'Normal Ranger' ? 'Normal' : evo.label === 'Ultra Ranger' ? 'Ultra' : 'Hyper')}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center">
                        {tImg
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img loading="lazy" decoding="async" src={tImg} alt={r.type ?? ''} className="h-5 sm:h-7 object-contain mx-auto" />
                          : <span className="text-gray-600">—</span>}
                      </td>
                      <td className="py-2 px-2 text-center hidden sm:table-cell">
                        {rBadge
                          ? <span className={`text-xs font-bold px-2 py-1 rounded border ${rBadge.color}`}>{tStat(rBadge.label)}</span>
                          : <span className="text-gray-600">—</span>}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {eImg
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img loading="lazy" decoding="async" src={eImg} alt={r.element ?? ''} className="h-5 sm:h-7 object-contain mx-auto" />
                          : <span className="text-gray-500 text-xs">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {displayed.length === 0 && (
            <p className="text-center text-sm text-gray-400 py-8">{T('ไม่พบเรนเจอร์ที่ตรงกับตัวกรอง', 'No rangers match these filters')}</p>
          )}

          {/* Pagination */}
          {totalPages > 1 && <Pagination page={safePage} totalPages={totalPages} onChange={setPage} className="mt-5" />}
        </>
      )}

      {/* Ranger Detail Popup */}
      {detailRanger && (
        <GachaRangerDetailPopup
          rangerId={detailRanger.id}
          rangerName={detailRanger.name}
          rangerImageUrl={`https://rangers.lerico.net/res/${detailRanger.id}/${detailRanger.id}-thum.png`}
          mode="book"
          onClose={() => {
            setDetailRanger(null)
            if (new URLSearchParams(location.search).has('r')) history.replaceState(null, '', location.pathname)
          }}
        />
      )}
    </div>
  )
}
