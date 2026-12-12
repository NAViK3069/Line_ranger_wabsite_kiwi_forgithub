'use client'

// ====================================================
// หน้าต่างรายละเอียดเดือน (/calendar?m=…) — ทุกอย่างในเดือนนั้น + ป้ายความมั่นใจ + ลิงก์ไปหน้าวิกิที่เกี่ยวข้อง
//   กดเรนเจอร์ = popup แบบ Ranger Book · กดเกียร์ = popup แบบ Gear Book
//   มือถือ = เต็มจอ · คอม = กล่องกลางจอ · ← → เปลี่ยนเดือน · Esc ปิด
// ====================================================

import { trT } from '@/i18n/ui'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import type { CalendarData, CalGear, CalUnit } from '@/lib/calendar'
import { GameIcon } from '../infinity-tower/atlas'
import { eventBossIcon, thumb as grThumb } from '../guild-raid/GrParts'
import { CONF, ConfBadge, EL_LABEL, EL_TEXT, gearIcon, GearTile, monthName, SLOT_IMG, SLOT_LABEL, SWITCH_IMG, TagChip, towerHref, TowerTile, UnitTile, unitThumb, yearLabel, type L, type Tfn } from './CalParts'
import { LOCALE } from '@/i18n/langs'
import { pickText as tx } from '@/i18n/langs'

const GachaRangerDetailPopup = dynamic(() => import('@/components/GachaRangerDetailPopup'), { ssr: false })
const GearDetailPopup = dynamic(() => import('@/components/GearDetailPopup'), { ssr: false })

/* eslint-disable @next/next/no-img-element */

const shift = (k: string, n: number) => {
  const t = Number(k.slice(0, 4)) * 12 + Number(k.slice(4)) - 1 + n
  return `${Math.floor(t / 12)}${String((t % 12) + 1).padStart(2, '0')}`
}
const fmtDate = (ms: number, lang: L) =>
  new Date(ms).toLocaleDateString(lang === 'en' ? 'en-GB' : LOCALE[lang], { day: 'numeric', month: 'short', year: lang === 'th' ? '2-digit' : undefined, timeZone: 'Asia/Bangkok' })
const fmtIso = (s: string | undefined, lang: L) => (s ? fmtDate(Date.parse(`${s}T12:00:00+07:00`), lang) : '')

export default function MonthDetail({ data, k, lang, T, onClose, onNav }: {
  data: CalendarData; k: string; lang: L; T: Tfn; onClose: () => void; onNav: (k: string) => void
}) {
  const y = Number(k.slice(0, 4)), m = Number(k.slice(4))
  const mo = data.months[k] ?? {}
  const units = data.units[k] ?? []
  const gears = data.gears[k] ?? []
  const future = k > data.now
  const first = `${data.years[0]}01`, last = `${data.years.at(-1)}12`
  const prev = shift(k, -1), next = shift(k, 1)
  const [ranger, setRanger] = useState<CalUnit | null>(null)
  const [gear, setGear] = useState<CalGear | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ranger || gear) return
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft' && prev >= first) onNav(prev)
      else if (e.key === 'ArrowRight' && next <= last) onNav(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onNav, prev, next, first, last, ranger, gear])

  // ล็อกเลื่อนหน้าครั้งเดียวตอนเปิด/ปิดหน้าต่าง — แยกจาก effect คีย์บอร์ด
  //   (เดิมอยู่รวมกัน: เปิด/ปิด popup เรนเจอร์/เกียร์ทำให้ effect รันซ้ำ แล้วจำค่า 'hidden' ของ popup ไว้ → ปิดหน้าต่างแล้วเลื่อนหน้าไม่ได้)
  useEffect(() => {
    const ov = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = ov === 'hidden' ? '' : ov }
  }, [])

  // ไร้ธาตุ (เช่น none) = ไม่ใส่รูป/ชื่อธาตุ
  const el = mo.ev?.el && EL_LABEL[mo.ev.el] ? mo.ev.el : ''
  const nothing = !units.length && !gears.length && !mo.tw?.length && !mo.ev && !mo.gr && !mo.st && !mo.lab && !mo.sp?.length && !mo.notes?.length

  return (
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`${monthName(m, lang)} ${yearLabel(y, lang)}`}
        className="relative w-full sm:max-w-3xl max-h-full sm:max-h-[90vh] flex flex-col overflow-hidden sm:rounded-2xl border border-white/10 bg-[#160d29] shadow-2xl">
        {/* หัว */}
        <div className="relative shrink-0 border-b border-white/10 bg-gradient-to-br from-violet-600/30 via-fuchsia-600/10 to-transparent px-3 sm:px-5 py-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => onNav(prev)} disabled={prev < first} aria-label={T('เดือนก่อน', 'Previous month')}
              className="w-9 h-9 shrink-0 rounded-full bg-white/5 ring-1 ring-white/10 flex items-center justify-center disabled:opacity-30 hover:bg-white/10">
              <span className="material-icons-round">chevron_left</span>
            </button>
            <div className="min-w-0 flex-1 text-center">
              <div className="font-line text-xl sm:text-2xl font-black text-white leading-tight">{monthName(m, lang)} {yearLabel(y, lang)}</div>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {future && <ConfBadge c="p" T={T} />}
                {(mo.tags ?? []).map(t => <TagChip key={t.k} k={t.k} c={t.c} T={T} />)}
              </div>
            </div>
            <button type="button" onClick={() => onNav(next)} disabled={next > last} aria-label={T('เดือนถัดไป', 'Next month')}
              className="w-9 h-9 shrink-0 rounded-full bg-white/5 ring-1 ring-white/10 flex items-center justify-center disabled:opacity-30 hover:bg-white/10">
              <span className="material-icons-round">chevron_right</span>
            </button>
            <button type="button" onClick={onClose} aria-label={T('ปิด', 'Close')}
              className="w-9 h-9 shrink-0 rounded-full bg-white/10 ring-1 ring-white/15 flex items-center justify-center hover:bg-white/20">
              <span className="material-icons-round">close</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
          {future && (
            <p className="rounded-xl border border-dashed border-amber-300/40 bg-amber-500/[0.06] px-3 py-2 text-xs leading-relaxed text-amber-100/80">
              {T('เดือนนี้ยังไม่มาถึง — ส่วนที่มีป้าย "คาดจากรอบเดิม" เดาจากรอบที่ผ่านมา (ธาตุสเตจอีเว้นท์วน ไฟ→ไม้→น้ำ · อีเว้นท์เหรด/รถไฟอวกาศเดือนคู่ · ธีมที่มีเดือนเดียวกันทั้ง 2 ปีก่อน) ไม่ใช่ประกาศของเกม',
                'This month has not happened yet — items marked "Predicted" are guesses from past cycles (Event Stage element rotates Fire→Wood→Water · event raids/Space Train in even months · themes seen in the same month in both of the last two years), not official announcements.')}
            </p>
          )}

          {/* ประกาศจากเกม */}
          {mo.notes?.length ? (
            <Section icon="campaign" iconCls="text-emerald-300" title={T('ประกาศจากเกม', 'Game notices')} c="a" T={T}>
              <ul className="space-y-1.5">
                {mo.notes.map((n, i) => (
                  <li key={i} className="rounded-xl bg-white/[0.04] ring-1 ring-white/10 px-3 py-2">
                    <div className="font-bold text-white text-sm">{T(n.title.th || n.title.en, n.title.en)}</div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-white/55">
                      {(n.start || n.end) && <span>{T('ช่วงอีเว้นท์', 'Event')}: {fmtIso(n.start, lang)}{n.end ? ` – ${fmtIso(n.end, lang)}` : ''}</span>}
                      {n.notice && <span>{T('ประกาศเมื่อ', 'Announced')}: {fmtIso(n.notice, lang)}</span>}
                    </div>
                    {n.units?.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {n.units.map(id => <img key={id} src={unitThumb(id)} alt="" className="w-9 h-9 rounded-md bg-black/30 ring-1 ring-white/10 object-contain" loading="lazy" />)}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {/* เรนเจอร์ใหม่ */}
          {units.length > 0 && (
            <Section icon="person_add" iconCls="text-emerald-300" title={T(`เรนเจอร์ใหม่ (${units.length})`, `New rangers (${units.length})`)} c="d" T={T}
              link={{ href: '/ranger-book', th: 'Ranger Book', en: 'Ranger Book' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {units.map(u => (
                  <button key={u.id} type="button" onClick={() => setRanger(u)}
                    className="flex items-center gap-2.5 rounded-xl bg-white/[0.04] ring-1 ring-white/10 p-1.5 pr-2.5 text-left transition-colors hover:bg-white/[0.09]">
                    <UnitTile u={u} size={58} T={T} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-white">{trT(u.n)}</div>
                      {lang !== 'en' && tx(u.n, lang) !== u.n.en && <div className="truncate text-[11px] text-white/45">{u.n.en}</div>}
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-[10px] font-black text-amber-300">{u.gm > u.g ? `${u.g}★ → ${u.gm}★` : `${u.g}★`}</span>
                        {u.t && <span className="text-[10px] font-bold text-white/55">{u.t}</span>}
                        {u.el && <span className={`text-[10px] font-bold ${EL_TEXT[u.el] ?? ''}`}>{T(EL_LABEL[u.el]?.[0] ?? '', EL_LABEL[u.el]?.[1] ?? '')}</span>}
                        {u.f > 1 && <span className="text-[10px] text-white/40">{T(`${u.f} ร่าง`, `${u.f} forms`)}</span>}
                      </div>
                    </div>
                    <span className="material-icons-round text-[18px] text-white/25">chevron_right</span>
                  </button>
                ))}
              </div>
            </Section>
          )}

          {/* เกียร์ใหม่ */}
          {gears.length > 0 && (
            <Section icon="shield" iconCls="text-amber-300" title={T(`เกียร์ใหม่ (${gears.length})`, `New gears (${gears.length})`)} c="d" T={T}
              link={{ href: '/gear-book', th: 'Gear Book', en: 'Gear Book' }}>
              <div className="space-y-2">
                {(['WPN', 'AMR', 'ACC'] as const).map(s => {
                  const list = gears.filter(g => g.s === s)
                  if (!list.length) return null
                  return (
                    <div key={s}>
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-white/55">
                        <img src={SLOT_IMG[s]} alt="" className="w-4 h-4" />{T(SLOT_LABEL[s][0], SLOT_LABEL[s][1])}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {list.map(g => (
                          <button key={g.id} type="button" onClick={() => setGear(g)}
                            className="flex items-center gap-2.5 rounded-xl bg-white/[0.04] ring-1 ring-white/10 p-1.5 pr-2.5 text-left transition-colors hover:bg-white/[0.09]">
                            <GearTile g={g} size={52} T={T} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {/* ค่า Switchable (ธาตุ/สาย) หน้าชื่อเกียร์ — รูปชุดเดียวกับ /gear-book */}
                                {g.w && SWITCH_IMG[g.w] && <img src={SWITCH_IMG[g.w]} alt={g.w} title={`Switchable: ${g.w}`} className="h-5 w-5 shrink-0 object-contain drop-shadow" />}
                                <span className="truncate text-sm font-bold text-white">{trT(g.n)}</span>
                              </div>
                              {lang !== 'en' && tx(g.n, lang) !== g.n.en && <div className="truncate text-[11px] text-white/45">{g.n.en}</div>}
                            </div>
                            <span className="material-icons-round text-[18px] text-white/25">chevron_right</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </Section>
          )}

          {/* คอลแลบ / อีเว้นท์กิลด์เหรด */}
          {mo.gr && (
            <Section icon="handshake" iconCls="text-emerald-300" title={T('คอลแลบ · อีเว้นท์กิลด์เหรด', 'Collab · Event Guild Raid')} c={mo.gr.c} T={T}
              link={mo.gr.c !== 'p' ? { href: `/guild-raid?tab=event&s=${k.slice(2)}`, th: 'ดูอีเว้นท์เหรด', en: 'Event raid' } : { href: '/guild-raid?tab=event', th: 'หน้ากิลด์เหรด', en: 'Guild Raid' }}>
              <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-emerald-500/15 to-transparent ring-1 ring-emerald-400/20 p-2.5">
                {mo.gr.guardian
                  ? <GameIcon icon={eventBossIcon(mo.gr.guardian) ?? grThumb(mo.gr.guardian)} className="w-16 h-16 shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]" />
                  : <span className="w-16 h-16 shrink-0 rounded-xl bg-black/30 ring-1 ring-white/15 flex items-center justify-center material-icons-round text-amber-200/60 text-3xl">help_outline</span>}
                <div className="min-w-0">
                  <div className="text-base font-black text-white">{mo.gr.name ? trT(mo.gr.name) : T('คอลแลบใหม่ (ยังไม่ประกาศ)', 'New collab (not announced)')}</div>
                  {mo.gr.name && lang !== 'en' && mo.gr.name.en !== tx(mo.gr.name, lang) && <div className="text-xs text-white/50">{mo.gr.name.en}</div>}
                  <div className="mt-0.5 text-[11px] text-white/45">{T('ผู้พิทักษ์ของอีเว้นท์เหรดเดือนนี้', 'This month’s event raid guardian')}</div>
                </div>
              </div>
            </Section>
          )}

          {/* สกินป้อม (รางวัล Rangers Pass ประจำเดือน / ป้อมลิมิเต็ด) → หน้าดูไฟล์ป้อม /res?p=twrNN */}
          {!!mo.tw?.length && (
            <Section icon="fort" iconCls="text-amber-300" title={T('สกินป้อม', 'Tower skins')} c="d" T={T}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {mo.tw.map(t => (
                  <Link key={t.id} href={towerHref(t.id)}
                    className="flex items-center gap-3 rounded-xl bg-white/[0.04] ring-1 ring-white/10 p-2 pr-2.5 transition-colors hover:bg-white/[0.09]">
                    <TowerTile id={t.id} h={72} />
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-sm font-bold text-white">{trT(t.n)}</div>
                      {lang !== 'en' && t.n.en !== tx(t.n, lang) && <div className="truncate text-[11px] text-white/45">{t.n.en}</div>}
                      <div className="mt-0.5 text-[11px] text-white/60">{t.s ? T(`Rangers Pass ซีซั่น ${t.s}`, `Rangers Pass Season ${t.s}`) : T('ป้อมลิมิเต็ด', 'Limited tower')}</div>
                    </div>
                    <span className="material-icons-round text-[18px] text-white/25">chevron_right</span>
                  </Link>
                ))}
              </div>
            </Section>
          )}

          {mo.pu && (
            <p className="rounded-xl border border-dashed border-white/15 px-3 py-3 text-center text-xs text-white/45">
              {T('เรนเจอร์และเกียร์ใหม่ของเดือนนี้จะขึ้นเมื่อไฟล์เกมชุดใหม่ออก (ปกติปลายเดือนก่อน)', 'New rangers and gears appear once the new game files are out (usually at the end of the previous month).')}
            </p>
          )}

          {/* โหมดประจำเดือน */}
          {(mo.ev || mo.st || mo.lab || mo.sp?.length) && (
            <Section icon="flag" iconCls="text-fuchsia-300" title={T('โหมดที่จัดเดือนนี้', 'Modes this month')} T={T}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {mo.ev && (
                  <ModeRow img="/home-icons/mission-event-stage.webp" c={mo.ev.c} T={T}
                    href={mo.ev.no ? `/event-stage?s=${mo.ev.no}` : '/event-stage'}
                    title={T('สเตจอีเว้นท์', 'Event Stage')}
                    sub={<>
                      {el && <img src={`/tierlist/el-${el}.png`} alt="" className="inline w-3.5 h-3.5 -mt-0.5 mr-0.5" />}
                      {el && <span className={EL_TEXT[el] ?? ''}>{T(`ศัตรูธาตุ${EL_LABEL[el][0]}`, `${EL_LABEL[el][1]} enemies`)}</span>}
                      {mo.ev.no ? <span className="text-white/45">{el ? ' · ' : ''}{T(`ครั้งที่ ${mo.ev.no}`, `#${mo.ev.no}`)}</span> : null}
                    </>}
                    extra={mo.ev.boss ? <img src={unitThumb(mo.ev.boss)} alt="" className="w-9 h-9 rounded-md bg-black/30 object-contain ring-1 ring-white/10" loading="lazy" /> : null} />
                )}
                {mo.st && (
                  <ModeRow img="/home-icons/mission-spacetrain.webp" c={mo.st.c} T={T}
                    href={mo.st.c === 'd' ? `/spacetrain?s=${k.slice(2)}` : '/spacetrain'}
                    title={T('รถไฟอวกาศ', 'Space Train')}
                    sub={mo.st.no ? T(`ซีซั่นที่ ${mo.st.no}`, `Season ${mo.st.no}`) : T('รอบใหม่', 'New season')} />
                )}
                {mo.lab && (
                  <ModeRow img="/home-icons/mission-labyrinth.webp" c={mo.lab.c} T={T} href="/labyrinth"
                    title={T('เขาวงกต', 'Labyrinth')} sub={T(`ซีซั่นที่ ${mo.lab.no}`, `Season ${mo.lab.no}`)} />
                )}
                {(mo.sp ?? []).map(s => (
                  <ModeRow key={s.code} img="/home-icons/mission-special-stage.webp" c={s.c} T={T} href={`/special-stage`}
                    title={trT(s.name)} sub={`${fmtDate(s.from, lang)} – ${fmtDate(s.to, lang)}`} />
                ))}
              </div>
            </Section>
          )}

          {nothing && !mo.pu && <p className="py-8 text-center text-sm text-white/40">{T('ไม่มีข้อมูลของเดือนนี้', 'No data for this month')}</p>}
        </div>
      </div>

      {ranger && (
        <div onClick={e => e.stopPropagation()}>
          <GachaRangerDetailPopup rangerId={ranger.id} rangerName={ranger.n.en} rangerImageUrl={unitThumb(ranger.id)} mode="book" onClose={() => setRanger(null)} />
        </div>
      )}
      {gear && (
        <div onClick={e => e.stopPropagation()}>
          <GearDetailPopup gearName={gear.n.en} gearIconUrl={gearIcon(gear.id)} gearGrade={gear.g} gearSlot={gear.s} league={0} hideRangerUsage onClose={() => setGear(null)} />
        </div>
      )}
    </div>
  )
}

function Section({ icon, iconCls, title, c, T, link, children }: {
  icon: string; iconCls: string; title: string; c?: 'a' | 'd' | 'p'; T: Tfn
  link?: { href: string; th: string; en: string }; children: ReactNode
}) {
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className={`material-icons-round text-[18px] ${iconCls}`}>{icon}</span>
        <h3 className="text-sm font-black text-white">{title}</h3>
        {c && <ConfBadge c={c} T={T} />}
        {link && (
          <Link href={link.href} className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-bold text-violet-300 hover:text-violet-200">
            {trT(link)}<span className="material-icons-round text-[14px]">arrow_forward</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function ModeRow({ img, title, sub, href, c, T, extra }: {
  img: string; title: string; sub: ReactNode; href: string; c: 'a' | 'd' | 'p'; T: Tfn; extra?: ReactNode
}) {
  return (
    <Link href={href} className={`flex items-center gap-2.5 rounded-xl p-2 pr-2.5 transition-colors hover:bg-white/[0.09]
      ${c === 'p' ? 'border border-dashed border-amber-300/40 bg-amber-500/[0.04]' : 'bg-white/[0.04] ring-1 ring-white/10'}`}>
      <img src={img} alt="" loading="lazy" className="w-10 h-10 shrink-0 rounded-lg bg-black/25 object-cover ring-1 ring-white/15" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold text-white">{title}</div>
        <div className="truncate text-[11px] text-white/60">{sub}</div>
        <span className="mt-1 inline-flex"><ConfBadge c={c} T={T} /></span>
      </div>
      {extra}
      <span className="material-icons-round text-[18px] text-white/25">chevron_right</span>
    </Link>
  )
}

