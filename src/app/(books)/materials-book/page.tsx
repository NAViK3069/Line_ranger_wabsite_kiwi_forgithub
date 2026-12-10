'use client'

// ====================================================
// /materials-book — สมุดวัตถุดิบ: วัตถุดิบวิวัฒนาการทุกชิ้น (game_item EV_MTRL)
//   ข้อมูล: /api/materials-book (src/lib/materialsBook.ts) — รายการเบา · รายละเอียดโหลดตอนเปิด (/api/materials-book/<code>)
//   ค้นหา (ชื่อไทย/อังกฤษ/รหัส) · กรองหมวด · ★ · ผลิตในแล็บได้ · มีสูตรใช้ · มีแหล่งในด่าน
//   ?m=<code> = เปิดหน้าต่างรายละเอียดชิ้นนั้น (แชร์ลิงก์ได้)
// ====================================================

import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { SFX, useSound } from '@/contexts/SoundContext'
import { apiFetch } from '@/lib/staticApi'
import { usePageLoading } from '@/lib/pageLoading'
import type { MatCat, MatListItem, MaterialsBookList } from '@/lib/materialsBook'
import { Stars } from '@/app/special-stage/DropCards'
import MaterialDetail from './MaterialDetail'
import { CAT_LABEL, GRADE_FRAME, MAT_CATS, MatImg, MatStars, LabIcon, type L, type Tfn } from './parts'

type Flag = 'lab' | 'used' | 'src'
const GRADES = [1, 2, 3, 4, 5]

function toggle<T>(arr: T[], v: T): T[] { return arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v] }

export default function MaterialsBookPage() {
  const { lang: rawLang } = useLanguage()
  const lang: L = rawLang === 'th' ? 'th' : 'en'
  const T: Tfn = (th, en) => (lang === 'th' ? th : en)
  const { play } = useSound()
  const [items, setItems] = useState<MatListItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  usePageLoading(!items && !failed)
  const [q, setQ] = useState('')
  const [cats, setCats] = useState<MatCat[]>([])
  const [grades, setGrades] = useState<number[]>([])
  const [flags, setFlags] = useState<Flag[]>([])
  const [open, setOpen] = useState<MatListItem | null>(null)

  useEffect(() => {
    apiFetch('/api/materials-book').then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MaterialsBookList) => {
        // ยังไม่มีไฟล์ (ยังไม่รัน Daily Data หลังเพิ่มหน้านี้) / รูปแบบผิด → แจ้งว่าโหลดไม่ได้
        if (!Array.isArray(d?.items) || !d.items.length || !d.items[0]?.name) throw new Error('empty')
        setItems(d.items)
        const m = new URLSearchParams(location.search).get('m')
        const hit = m ? d.items.find(i => i.c === m) : null
        if (hit) setOpen(hit)
      }).catch(() => setFailed(true))
  }, [])

  const openItem = (it: MatListItem | null) => {
    setOpen(it)
    const url = new URL(location.href)
    if (it) url.searchParams.set('m', it.c); else url.searchParams.delete('m')
    history.replaceState(null, '', url)
  }

  const filtered = useMemo(() => {
    if (!items) return []
    const s = q.trim().toLowerCase()
    return items.filter(i =>
      (!cats.length || cats.includes(i.cat)) &&
      (!grades.length || grades.includes(i.g)) &&
      (!flags.includes('lab') || i.lab) &&
      (!flags.includes('used') || i.use > 0) &&
      (!flags.includes('src') || i.src > 0) &&
      (!s || i.c.includes(s) || i.name.en.toLowerCase().includes(s) || i.name.th.toLowerCase().includes(s)))
  }, [items, q, cats, grades, flags])

  const catCount = useMemo(() => {
    const m = new Map<MatCat, number>()
    for (const i of items ?? []) m.set(i.cat, (m.get(i.cat) ?? 0) + 1)
    return m
  }, [items])

  const active = cats.length + grades.length + flags.length + (q ? 1 : 0)
  // ไม่ได้ค้น/กรอง = แบ่งหัวข้อตามหมวด · กรองอยู่ = ตารางเดียว
  const grouped = !q.trim() && cats.length !== 1
  const groups = useMemo(() => {
    if (!grouped) return [{ cat: null as MatCat | null, list: filtered }]
    return MAT_CATS.map(cat => ({ cat: cat as MatCat | null, list: filtered.filter(i => i.cat === cat) })).filter(g => g.list.length)
  }, [filtered, grouped])

  const card = (it: MatListItem) => (
    <li key={it.c}>
      <button type="button" onClick={() => { play(SFX.open); openItem(it) }} data-sound="none"
        className="group relative w-full h-full flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.04] px-1.5 pt-2.5 pb-2 text-center transition-all hover:-translate-y-0.5 hover:bg-white/[0.08] hover:border-amber-300/40 active:scale-[0.97]">
        <span className={`relative grid place-items-center w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br ring-1 ${GRADE_FRAME[it.g] ?? GRADE_FRAME[1]}`}>
          <MatImg code={it.c} size={52} className="drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)] transition-transform group-hover:scale-110" />
          {it.lab && (
            <span title={T('ผลิตในแล็บได้', 'Lab-craftable')} className="absolute -top-2 -right-2 rounded-full ring-2 ring-[#1A0A2E] drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]">
              <LabIcon size={22} />
            </span>
          )}
        </span>
        <span className="mt-1"><MatStars cat={it.cat} n={it.g} /></span>
        <span className="mt-0.5 min-h-[2.4em] text-[11.5px] sm:text-[12px] font-semibold leading-tight text-white line-clamp-2 break-words">{lang === 'th' ? it.name.th || it.name.en : it.name.en}</span>
        <span className="mt-1 flex items-center justify-center gap-1 text-[10px] text-gray-400">
          {it.use > 0
            ? <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 text-emerald-200"><span className="material-icons-round text-[11px]">upgrade</span>{it.use}</span>
            : <span className="rounded-full bg-white/5 px-1.5 text-gray-500">{T('ไม่มีสูตร', 'no recipe')}</span>}
          {it.src > 0 && <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/15 px-1.5 text-sky-200"><span className="material-icons-round text-[11px]">place</span>{it.src}</span>}
        </span>
      </button>
    </li>
  )

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/home-icons/mission-materials-book.webp" alt="" width={32} height={32} className="w-8 h-8 rounded-lg ring-1 ring-white/15" />
            Materials Book
          </h1>
          <p className="text-[12.5px] sm:text-sm text-gray-400 mt-0.5 leading-snug">
            {T('สมุดวัตถุดิบ — วัตถุดิบอัพเกรดทุกชิ้น ได้จากไหน แปรรูปได้เท่าไร ใช้อัพเกรดใคร', 'Every evolution material — where to get it, what it extracts into and who uses it')}
          </p>
        </div>
        {items && <span className="shrink-0 rounded-full bg-white/5 px-2.5 py-1 text-xs font-bold text-gray-300 ring-1 ring-white/10 tabular-nums">{items.length} {T('ชิ้น', 'items')}</span>}
      </div>

      {/* แผงตัวกรอง — หมวด (ตารางไอคอน) · ★ · คุณสมบัติ */}
      <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.035] p-2.5 sm:p-3 space-y-2.5">
        <div role="group" aria-label={T('หมวด', 'Category')} className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {([null, ...MAT_CATS] as (MatCat | null)[]).map(c => {
            const on = c ? cats.includes(c) : cats.length === 0
            const L = c ? CAT_LABEL[c] : null
            return (
              <button key={c ?? 'all'} type="button" aria-pressed={on} data-sound={SFX.tab}
                onClick={() => (c ? setCats(a => toggle(a, c)) : setCats([]))}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl h-[62px] px-1 ring-1 transition-all active:scale-[0.96] ${on
                  ? 'bg-gradient-to-b from-amber-300/25 to-amber-500/10 ring-amber-300/70 shadow-[0_0_12px_rgba(251,191,36,0.18)]'
                  : 'bg-black/20 ring-white/10 hover:bg-white/[0.06] hover:ring-white/25'}`}>
                {L
                  ? <MatImg code={L.img} size={28} className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" />
                  : <span className={`material-icons-round text-[24px] leading-[28px] ${on ? 'text-amber-200' : 'text-gray-300'}`}>apps</span>}
                <span className={`w-full truncate text-center text-[10.5px] font-bold leading-tight ${on ? 'text-amber-50' : 'text-gray-300'}`}>
                  {L ? T(L.sth, L.sen) : T('ทั้งหมด', 'All')}
                </span>
                <span className={`absolute top-1 right-1.5 text-[9px] font-bold tabular-nums ${on ? 'text-amber-200' : 'text-gray-500'}`}>
                  {c ? catCount.get(c) ?? 0 : items?.length ?? ''}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          {/* ★ — ปุ่มต่อกันเป็นแถบเดียว */}
          <div role="group" aria-label={T('ระดับดาว', 'Stars')} className="flex flex-1 rounded-xl bg-black/20 ring-1 ring-white/10 p-0.5">
            {GRADES.map(g => {
              const on = grades.includes(g)
              return (
                <button key={g} type="button" aria-pressed={on} aria-label={`${g}★`} data-sound={SFX.tab} onClick={() => setGrades(a => toggle(a, g))}
                  className={`flex-1 h-8 rounded-[10px] inline-flex items-center justify-center gap-1 text-[12px] font-black tabular-nums transition-colors ${on
                    ? 'bg-yellow-400/20 text-yellow-100 ring-1 ring-yellow-300/60'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
                  {g}<Stars s={{ set: 1, n: 1 }} />
                </button>
              )
            })}
          </div>
          {/* คุณสมบัติ */}
          <div role="group" aria-label={T('คุณสมบัติ', 'Properties')} className="flex flex-1 rounded-xl bg-black/20 ring-1 ring-white/10 p-0.5">
            {([
              ['lab', null, T('ผลิตในแล็บ', 'Lab craft')],
              ['used', 'upgrade', T('มีสูตรใช้', 'Has recipes')],
              ['src', 'place', T('ได้จากด่าน', 'From stages')],
            ] as [Flag, string | null, string][]).map(([f, icon, label]) => {
              const on = flags.includes(f)
              return (
                <button key={f} type="button" aria-pressed={on} data-sound={SFX.tab} onClick={() => setFlags(a => toggle(a, f))}
                  className={`flex-1 min-w-0 h-8 rounded-[10px] inline-flex items-center justify-center gap-1 px-1 text-[11.5px] font-bold transition-colors ${on
                    ? 'bg-sky-500/20 text-sky-50 ring-1 ring-sky-300/60'
                    : 'text-gray-300 hover:text-white hover:bg-white/5'}`}>
                  {icon ? <span className={`material-icons-round text-[16px] ${on ? 'text-sky-200' : 'text-gray-400'}`}>{icon}</span> : <LabIcon size={20} />}
                  <span className="truncate">{label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* ช่องค้นหา — ติดบนจอตอนเลื่อน */}
      <div className="sticky top-12 z-20 -mx-4 px-4 py-2 mb-3 bg-[#1A0A2E]/90 backdrop-blur-md border-b border-white/10">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg pointer-events-none">search</span>
            <input type="text" value={q} onChange={e => setQ(e.target.value)}
              placeholder={T('ค้นหาชื่อวัตถุดิบหรือรหัส...', 'Search material name or code...')}
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-purple-500/50 transition-all" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label={T('ล้าง', 'Clear')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors">
                <span className="material-icons-round text-base">close</span>
              </button>
            )}
          </div>
          {active > 0 && (
            <button type="button" onClick={() => { setQ(''); setCats([]); setGrades([]); setFlags([]) }} data-sound={SFX.reset}
              className="h-[38px] shrink-0 inline-flex items-center gap-1 rounded-xl bg-white/5 border border-white/15 px-2.5 text-[12px] font-bold text-gray-300 hover:text-white transition-colors"
              aria-label={T('ล้างตัวกรอง', 'Clear filters')}>
              <span className="material-icons-round leading-none" style={{ fontSize: 17 }}>filter_alt_off</span>
              <span className="tabular-nums">{filtered.length}</span>
            </button>
          )}
        </div>
      </div>

      {failed && (
        <div className="card-glass rounded-2xl p-10 text-center">
          <span className="material-icons-round text-4xl text-gray-500">inventory_2</span>
          <p className="text-gray-300 mt-2">{T('ยังโหลดข้อมูลสมุดวัตถุดิบไม่ได้ — ข้อมูลจะมาหลังอัปเดตข้อมูลรอบถัดไป', 'The Materials Book data is not available yet. It arrives with the next data update.')}</p>
        </div>
      )}
      {!items && !failed && (
        <ul className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {Array.from({ length: 18 }, (_, i) => <li key={i} className="h-[150px] rounded-2xl bg-white/[0.04] animate-pulse" />)}
        </ul>
      )}

      {items && (
        <>
          {filtered.length === 0 && (
            <div className="card-glass rounded-2xl p-8 text-center text-gray-400">{T('ไม่พบวัตถุดิบที่ตรงกับการค้นหา', 'No materials match your search')}</div>
          )}
          <div className="space-y-6">
            {groups.map(g => (
              <section key={g.cat ?? 'all'}>
                {g.cat && (
                  <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-gray-300">
                    <MatImg code={CAT_LABEL[g.cat].img} size={22} />
                    {T(CAT_LABEL[g.cat].th, CAT_LABEL[g.cat].en)}
                    <span className="text-gray-500 font-normal normal-case">· {g.list.length}</span>
                    <span className="flex-1 h-px bg-white/10" />
                  </h2>
                )}
                <ul className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 sm:gap-2.5">{g.list.map(card)}</ul>
              </section>
            ))}
          </div>
          <p className="mt-6 text-center text-[11px] text-gray-500">
            {T('ข้อมูลจากไฟล์เกม (game_item · unit_evln_mtrl · ตารางรางวัลด่าน) — ไม่มีราคาขายและโอกาสดรอป',
              'From the game files (game_item, unit_evln_mtrl, stage reward tables). Sell prices and drop rates are not included.')}
          </p>
        </>
      )}

      {open && <MaterialDetail item={open} lang={lang} T={T} onClose={() => openItem(null)} />}
    </div>
  )
}
