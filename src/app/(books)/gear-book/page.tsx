'use client'

// ====================================================
// Public Gear Book — ดูข้อมูลเกียร์ทั้งหมด (ไม่ต้อง login)
// ตัวกรองทุกหมวดมาจากโค้ด/ฟิลด์ของเกม (gear-book.json: fx + fxLabels — ดู buildGearBookPayload ใน src/lib/bookPayloads.ts)
// ====================================================

import { tr } from '@/i18n/ui'
import { apiFetch } from '@/lib/staticApi'
import { useState, useEffect, useMemo, useCallback } from 'react'
import GearDetailPopup from '@/components/GearDetailPopup'
import { useLanguage } from '@/contexts/LanguageContext'
import { makeTextMatcher, useSearchIndex } from '@/lib/searchIndex'
import Pagination from '@/components/Pagination'
import { usePageLoading } from '@/lib/pageLoading'
import type { GearFx, GearFxLabel } from '@/lib/bookPayloads'
import { ActiveFilters, FilterButton, FilterSheet, countSelected, useFacets, type Facet, type FacetModes, type FacetState } from '@/components/book/BookFilter'

// ── Types ─────────────────────────────────────────────
interface GearBookItem {
  id:             string
  name:           string
  grade:          number | null
  slot:           string | null
  iconUrl:        string
  switchableType: string | null
  /** โค้ดของเกมสำหรับตัวกรอง (ข้อมูลรุ่นเก่าเป็นคีย์ชื่อ — ใช้ไม่ได้เมื่อไม่มี fxLabels) */
  fx?:            GearFx
  syncedAt:       string
  updatedAt:      string
}

interface SelectedGear {
  id:      string
  name:    string
  iconUrl: string
  grade:   number | null
  slot:    string
}

interface Row { g: GearBookItem; v: Record<string, string[]> }
const NONE: string[] = []

// ── Constants ─────────────────────────────────────────
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]

// game_item_equip.equipType → ช่อง · ป้าย = GEAR_TYPE_TEXT_<type> (ชื่อในเกม)
const SLOT_LIST = [
  { value: 'WPN', key: 'GEAR_TYPE_TEXT_WEAPON', en: 'Weapons' },
  { value: 'AMR', key: 'GEAR_TYPE_TEXT_ARMOR', en: 'Armor' },
  { value: 'ACC', key: 'GEAR_TYPE_TEXT_ACC', en: 'Accessories' },
]
// unit_eqip_attr.unitEquipRandOptTrigType — ป้าย = ชนิด (ARENA_TYPE_*) / ธาตุ (UNIT_ELEMENT_*) ในเกม
const SWITCH_LIST = [
  { value: 'STR', key: 'ARENA_TYPE_STR', en: 'Strength' },
  { value: 'AGI', key: 'ARENA_TYPE_AGI', en: 'Agility' },
  { value: 'INT', key: 'ARENA_TYPE_INT', en: 'Intelligence' },
  { value: 'FIRE', key: 'UNIT_ELEMENT_FIRE', en: 'Fire' },
  { value: 'WATER', key: 'UNIT_ELEMENT_WATER', en: 'Water' },
  { value: 'TREE', key: 'UNIT_ELEMENT_TREE', en: 'Wood' },
  { value: 'LIGHT', key: 'UNIT_ELEMENT_LIGHT', en: 'Light' },
  { value: 'DARK', key: 'UNIT_ELEMENT_DARK', en: 'Dark' },
]

const SLOT_IMG: Record<string, string> = {
  WPN: '/gacha/images/gear_weapon.png',
  AMR: '/gacha/images/gear_armor.png',
  ACC: '/gacha/images/gear_accessory.png',
}
const STAR_IMG: Record<number, string> = {
  1: '/gacha/images/1star.png', 2: '/gacha/images/2star.png',
  3: '/gacha/images/3star.png', 4: '/gacha/images/4star.png',
  5: '/gacha/images/5star.png', 6: '/gacha/images/6star.png',
  7: '/gacha/images/7star.png', 8: '/gacha/images/8star.png',
  9: '/gacha/images/9star.png',
}
const TRIG_IMG: Record<string, string> = {
  STR:   '/gacha/images/Str.png',
  AGI:   '/gacha/images/Agi.png',
  INT:   '/gacha/images/Int.png',
  FIRE:  '/gacha/images/Fire.png',
  TREE:  '/gacha/images/Tree.png',
  WATER: '/gacha/images/Water.png',
  LIGHT: '/gacha/images/Light.png',
  DARK:  '/gacha/images/Dark.png',
}

// ── Sub-components ─────────────────────────────────────
function SlotImage({ slot, className = 'h-4 object-contain' }: { slot: string; className?: string }) {
  const src = SLOT_IMG[slot]
  if (!src) return <span className="text-xs text-gray-400">{slot}</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img loading="lazy" decoding="async" src={src} alt={slot} className={className} />
}

function StarImage({ grade, className = 'h-3.5 object-contain' }: { grade: number | null; className?: string }) {
  if (!grade) return null
  const src = STAR_IMG[grade]
  if (!src) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img loading="lazy" decoding="async" src={src} alt={`${grade}★`} className={className} />
}

function TrigImage({ trigType }: { trigType: string | null }) {
  if (!trigType) return <span className="text-gray-600">—</span>
  const src = TRIG_IMG[trigType]
  if (!src) return <span className="text-xs text-gray-400">{trigType}</span>
  return (
    <div className="flex flex-col items-center gap-0.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" decoding="async" src={src} alt={trigType} className="h-5 sm:h-6 object-contain mx-auto" />
      <span className="text-[9px] text-gray-400 hidden sm:block">{trigType}</span>
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────
export default function PublicGearBookPage() {
  const { t, T, tGear, tStat } = useLanguage()
  const [items, setItems]           = useState<GearBookItem[]>([])
  const [fxLabels, setFxLabels]     = useState<Record<string, GearFxLabel> | null>(null)
  const [loading, setLoading]       = useState(true)
  usePageLoading(loading)
  const [error, setError]           = useState('')
  const [search, setSearch]         = useState('')
  // ชื่อเกียร์ทุกภาษาของเกม — โหลดตอนเริ่มพิมพ์ (พิมพ์ภาษาไหนก็เจอ)
  const searchIdx = useSearchIndex('gears', !!search.trim())
  const [sel, setSel]               = useState<FacetState>({})
  const [modes, setModes]           = useState<FacetModes>({})
  const [filterOpen, setFilterOpen] = useState(false)
  const [selectedGear, setSelectedGear] = useState<SelectedGear | null>(null)
  const [pageSize, setPageSize]     = useState(25)
  const [page, setPage]             = useState(0)

  useEffect(() => {
    setLoading(true)
    // ?v=4 = รุ่นที่ fx เป็นโค้ดเกม + fxLabels — กัน browser/CDN ใช้ JSON รุ่นเก่าที่แคชไว้
    apiFetch('/api/gear-book?v=4')
      .then(r => r.json())
      .then(data => {
        if (data.error) { setError(data.error); return }
        setItems(data.items ?? [])
        // ไม่มี fxLabels = ไฟล์รุ่นเก่า (ก่อน Daily Data รอบถัดไป) → ปิดหมวดค่าเกียร์ไว้ก่อน
        setFxLabels(data.fxLabels && typeof data.fxLabels === 'object' ? data.fxLabels : null)
      })
      .catch(() => setError(tr('โหลดข้อมูลล้มเหลว', 'Failed to load data')))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { setPage(0) }, [search, sel, modes, pageSize])

  const prop = useCallback((key: string, en: string) => t('property', key, en).replace(/\\n|\n/g, ' ').trim(), [t])
  /** ชื่อในเกมของคีย์ใน fxLabels (EQUIP) — ค่าพื้นฐาน/Switchable ต่อท้าย (%) / (+) ตาม _MUL / _ADD ของโค้ด */
  const fxName = useCallback((code: string) => {
    const l = fxLabels?.[code]
    const name = (l ? t('equip', l[0], l[1] || code) : code).replace(/\\n|\n/g, ' ').replace(/\s+/g, ' ').trim()
    if (/_MUL$/.test(code)) return `${name} (%)`
    if (/_ADD$/.test(code)) return `${name} (+)`
    if (l?.[2] === 'sec') return `${name} · ${T('เพิ่มเวลา', 'duration')}`
    return name
  }, [fxLabels, t, T])

  const rows = useMemo<Row[]>(() => items.map(g => {
    const fx = fxLabels ? g.fx : undefined
    return {
      g,
      v: {
        slot: g.slot ? [g.slot] : NONE,
        grade: g.grade != null ? [String(g.grade)] : NONE,
        sw: g.switchableType ? [g.switchableType] : NONE,
        b: fx?.b ?? NONE,
        w: fx?.w ?? NONE,
        s: fx?.s ?? NONE,
        p: fx?.p ? [fx.p] : NONE,
      },
    }
  }), [items, fxLabels])

  const facets = useMemo<Facet<Row>[]>(() => {
    const val = (k: string) => (row: Row) => row.v[k]
    const waiting = !fxLabels
    // ตัวเลือกของหมวดค่าเกียร์ = โค้ดที่มีจริงในเกียร์ทั้งหมด
    const codesOf = (k: 'b' | 'w' | 's' | 'p') => {
      const set = new Set<string>()
      for (const r of rows) for (const c of r.v[k]) set.add(c)
      return [...set].map(code => ({ code, label: fxName(code) })).sort((a, b) => a.label.localeCompare(b.label))
    }
    return [
      { key: 'slot', title: tStat('Slot'), values: val('slot'), layout: 'chips',
        options: SLOT_LIST.map(s => ({ code: s.value, label: prop(s.key, s.en), icon: SLOT_IMG[s.value] })) },
      { key: 'grade', title: tStat('Grade'), values: val('grade'), layout: 'chips', iconOnly: true,
        options: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => ({ code: String(g), label: `${g}★`, icon: STAR_IMG[g] })) },
      { key: 'sw', title: T('เงื่อนไข Switchable', 'Switchable condition'), values: val('sw'), layout: 'chips',
        options: [
          ...SWITCH_LIST.map(s => ({ code: s.value, label: prop(s.key, s.en).replace(/\s*Type$/i, ''), icon: TRIG_IMG[s.value] })),
        ] },
      { key: 'b', title: tStat('Basic Effects'), values: val('b'), layout: 'list', modes: true, loading: waiting, options: codesOf('b') },
      { key: 'w', title: tStat('Switchable Effects'), values: val('w'), layout: 'list', modes: true, loading: waiting, options: codesOf('w') },
      { key: 's', title: t('equip', 'GEAR_SKILLPLUS', 'SKILL+'), values: val('s'), layout: 'list', modes: true, loading: waiting, options: codesOf('s') },
      { key: 'p', title: 'SPEC+', values: val('p'), layout: 'list', loading: waiting, options: codesOf('p') },
    ]
  }, [rows, fxLabels, fxName, prop, t, T, tStat])

  // ค้นหาได้ทั้งชื่อทุกภาษา (ดัชนี), ชื่อบนหน้า, และ id
  const searched = useMemo(() => {
    const match = makeTextMatcher(search, searchIdx)
    return match ? rows.filter(r => match(r.g.id, r.g.name, tGear(r.g.id, r.g.name), r.g.id)) : rows
  }, [rows, search, searchIdx, tGear])
  const { filtered: fRows, counts } = useFacets(searched, facets, sel, modes)
  const filtered = useMemo(() => fRows.map(r => r.g), [fRows])
  const activeFilterCount = countSelected(sel)
  const closeFilter = useCallback(() => setFilterOpen(false), [])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage   = Math.min(page, totalPages - 1)
  const pageRows   = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize)
  const startRow   = safePage * pageSize + 1
  const endRow     = Math.min((safePage + 1) * pageSize, filtered.length)

  return (
    <div>
      {/* Header */}
      <div className="mb-4">
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <span className="material-icons-round text-purple-400">inventory_2</span>
          Gear Book
        </h1>
        <p className="text-sm text-gray-400 mt-0.5">{tStat('All gears')} {items.length} {tStat('gears')}</p>
      </div>

      {/* Search + Filter (ไม่ติดหัวจอ — ไม่บังรายการ) */}
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none">search</span>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tStat('Search gear name or ID...')}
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
        total={filtered.length} unit={tStat('gears')} onChange={setSel}
        onMode={(k, m) => setModes(x => ({ ...x, [k]: m }))}
        note={!loading && !fxLabels ? (
          <p className="rounded-lg border border-amber-400/40 bg-[#3a2a10] px-3 py-2 text-xs text-amber-200">
            {T('ข้อมูลตัวกรองบางหมวดยังไม่พร้อม (รออัปเดตข้อมูลรอบถัดไป) — หมวดพื้นฐานยังใช้ได้', 'Some filter data is not ready yet (waiting for the next data update) — the basic filters still work')}
          </p>
        ) : null} />

      {/* Loading / Error / Empty */}
      {loading && (
        <div className="text-center py-16">
          <span className="material-icons-round text-5xl text-purple-400 animate-pulse">inventory_2</span>
          <p className="text-gray-400 text-sm mt-3">{tStat('Loading...')}</p>
        </div>
      )}
      {!loading && error && (
        <div className="card-glass p-8 text-center text-red-400">
          <span className="material-icons-round text-2xl block mb-2">error</span>
          {error}
        </div>
      )}
      {!loading && !error && items.length === 0 && (
        <div className="card-glass rounded-2xl p-12 text-center">
          <span className="material-icons-round text-5xl text-gray-600">inventory_2</span>
          <p className="text-gray-400 mt-3">{tStat('No gear data')}</p>
        </div>
      )}

      {/* Table */}
      {!loading && !error && items.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>{tr('แถว:', 'Rows:')}</span>
              {PAGE_SIZE_OPTIONS.map(n => (
                <button key={n} onClick={() => setPageSize(n)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                    pageSize === n ? 'border-purple-400 bg-purple-500/20 text-purple-300' : 'border-white/15 bg-white/5 text-gray-400 hover:border-white/30'
                  }`}>
                  {n}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500">
              {filtered.length > 0 ? `${startRow}–${endRow} ${tStat('of')} ${filtered.length} ${tStat('gears')}` : `0 ${tStat('gears')}`}
              {(search || activeFilterCount > 0) && items.length !== filtered.length && ` (${tStat('filtered')} ${items.length} ${tStat('gears')})`}
            </p>
          </div>

          {filtered.length === 0 ? (
            <div className="card-glass rounded-2xl p-8 text-center text-gray-400">
              {T('ไม่พบเกียร์ที่ตรงกับการค้นหา', 'No gear matches your search')}
            </div>
          ) : (
            <div className="card-glass rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm table-fixed">
                  <colgroup>
                    <col className="w-12 sm:w-[4.5rem]" />
                    <col />
                    <col className="w-24 hidden sm:table-column" />
                    <col className="w-20 sm:w-28" />
                    <col className="w-24 hidden sm:table-column" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-white/10 text-xs text-gray-400 uppercase tracking-wider">
                      <th className="py-3 px-2 sm:px-3 text-left">{tStat('Img')}</th>
                      <th className="py-3 px-1 sm:px-4 text-left">{tStat('Gear name')}</th>
                      <th className="py-3 px-2 sm:px-4 text-center hidden sm:table-cell">{tStat('Slot')}</th>
                      <th className="py-3 px-2 sm:px-4 text-center">{tStat('Switchable')}</th>
                      <th className="py-3 px-2 sm:px-4 text-right hidden sm:table-cell text-[10px]">{tStat('Item Code')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((item) => (
                      <tr key={item.id}
                        onClick={() => setSelectedGear({ id: item.id, name: item.name, iconUrl: item.iconUrl, grade: item.grade, slot: item.slot ?? 'WPN' })}
                        className="border-b border-white/5 hover:bg-white/10 transition-colors cursor-pointer">
                        <td className="py-1.5 sm:py-2 px-2 sm:px-3">
                          <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg bg-white/5 overflow-hidden flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img loading="lazy" decoding="async" src={item.iconUrl} alt={item.name}
                              style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
                          </div>
                        </td>
                        <td className="py-2 sm:py-3 px-1 sm:px-4">
                          <div className="font-medium text-white text-xs sm:text-base leading-snug break-words hover:text-yellow-300 transition-colors">
                            {t('equip', `${item.id}_nm`, item.name)}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 sm:hidden">
                            {item.slot && <SlotImage slot={item.slot} className="h-3.5 object-contain" />}
                            <StarImage grade={item.grade} className="h-3 object-contain" />
                          </div>
                        </td>
                        <td className="py-2 sm:py-3 px-2 sm:px-4 text-center hidden sm:table-cell">
                          <div className="flex flex-col items-center gap-1">
                            {item.slot && <SlotImage slot={item.slot} className="h-5 object-contain" />}
                            <StarImage grade={item.grade} className="h-3.5 object-contain" />
                          </div>
                        </td>
                        <td className="py-2 sm:py-3 px-2 sm:px-4 text-center">
                          <TrigImage trigType={item.switchableType} />
                        </td>
                        <td className="py-2 sm:py-3 px-2 sm:px-4 text-right hidden sm:table-cell">
                          <span className="text-[10px] text-gray-500 font-mono">{item.id}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && <Pagination page={safePage} totalPages={totalPages} onChange={setPage} className="mt-5" />}
        </>
      )}

      {/* Gear Detail Popup */}
      {selectedGear && (
        <GearDetailPopup
          gearName={selectedGear.name}
          gearIconUrl={selectedGear.iconUrl}
          gearGrade={selectedGear.grade}
          gearSlot={selectedGear.slot}
          league={0}
          hideRangerUsage
          showLevelSlider
          onClose={() => setSelectedGear(null)}
        />
      )}
    </div>
  )
}
