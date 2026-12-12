'use client'

// ====================================================
// รางวัลอีเว้นท์ของ /event-stage — การ์ดเข้า (ก่อนเลือกระดับ) + Popup
//   การ์ด: 2 ปุ่มแบบหน้าหลักของเกม (ml_eventstage_btn_pointreward / rankreward_<ภาษา> · res/event_stage_img/event_stage_main)
//          พร้อมพรีวิวรางวัลขั้นสูงสุด / อันดับ 1
//   Popup: หัว ml_eventstage_reward_title_<ภาษา> · แท็บ ml_popup_eventstage_<point|rank>_<on|off>_<ภาษา>
//          (res/event_stage_img/event_stage_main_reward_popup) · แท็บอันดับแยก ส่วนบุคคล / กิลด์
//   ปิด: ปุ่ม × · กดพื้นหลัง · Esc — ล็อกการเลื่อนหน้าระหว่างเปิด
//   กดเรนเจอร์ / เกียร์ในรายการ → popup รายละเอียด (GachaRangerDetailPopup / GearDetailPopup) ซ้อนบน
//     ระหว่างเปิดรายละเอียด Esc ปิดแค่ชั้นบน (popup รางวัลไม่ปิดตาม)
// ====================================================

import { trT } from '@/i18n/ui'
import { useEffect, useMemo, useState } from 'react'
import type { EventSeasonRewards, EvTier } from '@/lib/eventStage'
import type { TItem } from '@/lib/infinityTower'
import GachaRangerDetailPopup from '@/components/GachaRangerDetailPopup'
import GearDetailPopup from '@/components/GearDetailPopup'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, ItemIcon, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { Stars } from '../special-stage/DropCards'
import { SFX } from '@/contexts/SoundContext'
import { IMG_LANG } from '@/i18n/langs'

type Tab = 'point' | 'rank'
type Rank = 'personal' | 'guild'

/** เปิดรายละเอียดได้: เรนเจอร์ · เกียร์ (ต้องรู้ช่องสวมใส่) ที่มีข้อมูลบนเว็บ (detail) — ข้อมูลเก่าไม่มี detail = กดไม่ได้ */
const canDetail = (it: TItem | undefined): it is TItem => !!it?.detail && (it.type === 'UNIT' || (it.type === 'UNIT_EQUIP' && !!it.slot))

/** ไอคอนรางวัล (ไอคอน + ดาว + จำนวน) — ช่องขนาดเท่ากันทุกช่อง · ไม่มีดาว = ไอคอนอยู่กลางช่อง
 *  onPick = กดดูรายละเอียดเรนเจอร์/เกียร์ (ไม่ส่ง = กดไม่ได้ เช่นพรีวิวในการ์ดที่เป็นปุ่มอยู่แล้ว) */
function Chip({ r, data, lang, onPick }: { r: EvTier['rewards'][number]; data: EventSeasonRewards; lang: L; onPick?: (it: TItem) => void }) {
  const it = data.items[r.item]
  const name = tx(it?.name, lang)
  const body = (
    <>
      <ItemIcon icon={it?.icon} alt={name} className="w-10 h-10 sm:w-11 sm:h-11" />
      {/* ย่อดาว 85% ให้ดาว 5 ดวงพอดีช่อง */}
      {it?.stars && <span className="mt-auto flex h-[14px] items-center justify-center"><span className="origin-center scale-[0.85]"><Stars s={it.stars} /></span></span>}
      <span className="absolute -right-1 -top-1 rounded-full bg-[#1a1028] px-1 text-[10px] font-bold leading-4 text-amber-100 ring-1 ring-amber-300/40 tabular-nums">{short(r.amount)}</span>
    </>
  )
  const box = `relative flex h-[62px] w-[60px] flex-col items-center rounded-lg bg-black/35 ring-1 sm:h-[66px] sm:w-[64px] ${it?.stars ? 'pt-1 pb-0.5' : 'justify-center'}`
  return (
    <li title={`${name} ×${fmt(r.amount)}`} className="relative">
      {onPick && canDetail(it) ? (
        <button type="button" onClick={() => onPick(it)} aria-label={`${name} ×${fmt(r.amount)}`}
          className={`${box} ring-amber-300/30 transition-transform hover:-translate-y-0.5 hover:ring-amber-200/70 active:scale-95`}>
          {body}
        </button>
      ) : (
        <div className={`${box} ring-white/10`}>{body}</div>
      )}
    </li>
  )
}

const rankText = (t: EvTier) => (t.from === t.to ? fmt(t.from) : `${fmt(t.from)}–${t.to >= 999999 ? '∞' : fmt(t.to)}`)
/** สีป้ายอันดับ 1 / 2 / 3 */
const MEDAL = ['from-amber-300 to-yellow-600 text-[#3b2400]', 'from-slate-200 to-slate-400 text-[#1f2530]', 'from-orange-300 to-amber-700 text-[#2e1500]']

// ── การ์ดเข้า (ก่อนเลือกระดับ) ──

export function RewardEntry({ data, lang, T, err }: { data: EventSeasonRewards | null; lang: L; T: Tfn; err: boolean }) {
  const [open, setOpen] = useState<Tab | null>(null)
  const top = data?.point.at(-1)
  const first = data?.personal[0]
  const btns: { k: Tab; frame: string; tier: EvTier | undefined; cap: string; tone: string }[] = [
    { k: 'point', frame: `ml_eventstage_btn_pointreward_${IMG_LANG[lang]}.png`, tier: top,
      cap: top ? T(`สูงสุด ${short(top.from)} คะแนน · ${data!.point.length} ขั้น`, `Up to ${short(top.from)} pts · ${data!.point.length} tiers`) : '',
      tone: 'from-amber-400/30 via-orange-500/15 ring-amber-300/40 hover:ring-amber-200/80' },
    { k: 'rank', frame: `ml_eventstage_btn_rankreward_${IMG_LANG[lang]}.png`, tier: first,
      cap: first ? T('อันดับ 1 · ส่วนบุคคล / กิลด์', 'Rank 1 · personal / guild') : '',
      tone: 'from-fuchsia-400/25 via-violet-500/15 ring-fuchsia-300/35 hover:ring-fuchsia-200/80' },
  ]
  return (
    <section className="rounded-2xl border border-white/10 bg-[#181026]/95 overflow-hidden">
      <div className="flex items-center gap-2 border-b border-white/10 bg-gradient-to-r from-amber-400/[0.12] to-transparent px-3 py-2.5">
        <span className="material-icons-round text-amber-300">emoji_events</span>
        <h2 className="font-[family-name:var(--font-line)] text-[17px] text-white">{T('รางวัลอีเว้นท์', 'Event rewards')}</h2>
        <span className="ml-auto text-[11px] text-gray-400">{T('กดเพื่อดูทั้งหมด', 'Tap to see all')}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 p-2 sm:gap-3 sm:p-3">
        {err && <p className="col-span-2 py-5 text-center text-sm text-rose-300">{T('โหลดรางวัลไม่ได้', 'Could not load rewards')}</p>}
        {!data && !err && [0, 1].map(i => <div key={i} className="h-[72px] sm:h-[132px] rounded-xl bg-white/[0.04] animate-pulse" />)}
        {data && btns.map(b => (
          <button key={b.k} data-sound={SFX.reward} onClick={() => setOpen(b.k)} aria-haspopup="dialog"
            className={`group relative flex min-w-0 flex-col items-center gap-2 rounded-xl bg-gradient-to-b ${b.tone} to-transparent px-2 pt-2.5 pb-2 sm:pt-3 sm:pb-2.5 ring-1 transition-all hover:-translate-y-0.5 active:scale-[0.98]`}>
            <span className="flex h-6 sm:h-7 items-center"><GameIcon icon={{ atlas: 'evmain', frame: b.frame }} alt={b.k === 'point' ? T('รางวัลคะแนนรวม', 'Total point reward') : T('รางวัลการจัดอันดับ', 'Rank reward')} className="h-full w-auto max-w-full drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" /></span>
            {/* พรีวิวรางวัล — เฉพาะจอ ≥640px (มือถือกดเข้าไปดูเอง) */}
            {b.tier && <ul className="hidden flex-wrap justify-center gap-1.5 sm:flex">{b.tier.rewards.slice(0, 4).map((r, i) => <Chip key={i} r={r} data={data} lang={lang} />)}</ul>}
            <span className="flex items-center gap-0.5 text-[11px] sm:text-[12.5px] leading-tight text-gray-300">
              <span className="truncate">{b.cap}</span>
              <span className="material-icons-round shrink-0 text-[16px] text-white/50 transition-transform group-hover:translate-x-0.5">chevron_right</span>
            </span>
          </button>
        ))}
      </div>
      {open && data && <RewardPopup data={data} lang={lang} T={T} tab={open} onTab={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}

// ── Popup ──

function RewardPopup({ data, lang, T, tab, onTab, onClose }: {
  data: EventSeasonRewards; lang: L; T: Tfn; tab: Tab; onTab: (t: Tab) => void; onClose: () => void
}) {
  const [rank, setRank] = useState<Rank>('personal')
  const [detail, setDetail] = useState<TItem | null>(null)
  // Esc: ปิดรายละเอียดก่อน (popup รายละเอียดจัดการเอง) — ไม่ปิด popup รางวัลพร้อมกัน
  useEffect(() => {
    if (detail) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose, detail])
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  const list = useMemo(() => (tab === 'point' ? data.point.slice().reverse() : rank === 'personal' ? data.personal : data.guild), [data, tab, rank])
  const tabs: { k: Tab; th: string; en: string }[] = [
    { k: 'point', th: 'รางวัลคะแนนรวม', en: 'Total point reward' },
    { k: 'rank', th: 'รางวัลการจัดอันดับ', en: 'Rank reward' },
  ]

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={T('รางวัลอีเว้นท์', 'Event rewards')} onClick={e => e.stopPropagation()}
        className="relative flex max-h-[88dvh] w-full max-w-[600px] flex-col rounded-t-[22px] border-[3px] border-b-0 border-[#5c3818] bg-gradient-to-b from-[#9a6630] to-[#6b4219] p-2 pt-0 shadow-[0_-10px_40px_rgba(0,0,0,0.6)] sm:max-h-[85vh] sm:rounded-[22px] sm:border-b-[3px] sm:pb-2.5">
        {/* หัว: ป้าย REWARD ของเกมบนริบบิ้น */}
        <div className="relative flex shrink-0 items-center justify-center pt-3 pb-2">
          <span className="relative flex h-11 items-center rounded-full bg-gradient-to-b from-[#e2483a] to-[#a8231c] px-6 shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_3px_0_#6e140f]">
            <GameIcon icon={{ atlas: 'evreward', frame: `ml_eventstage_reward_title_${IMG_LANG[lang]}.png` }} alt={T('รางวัล', 'Reward')} className="h-8 w-auto" />
          </span>
          <button data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')}
            className="absolute right-0.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#3a230d] text-amber-100 ring-2 ring-[#c68a43] hover:bg-[#4d2f12]">
            <span className="material-icons-round text-[20px]">close</span>
          </button>
        </div>

        {/* แท็บ: ป้ายตัวหนังสือของเกม (on = เหลือง / off = ขาว) */}
        <div role="tablist" className="grid shrink-0 grid-cols-2 gap-1.5">
          {tabs.map(x => {
            const on = tab === x.k
            return (
              <button key={x.k} role="tab" aria-selected={on} onClick={() => onTab(x.k)}
                className={`flex h-12 items-center justify-center rounded-t-xl px-2 transition-colors ${on ? 'bg-[#2b1a0c] shadow-[inset_0_2px_0_rgba(255,200,90,0.25)]' : 'bg-[#4a2d12]/80 hover:bg-[#553415]'}`}>
                <GameIcon icon={{ atlas: 'evreward', frame: `ml_popup_eventstage_${x.k}_${on ? 'on' : 'off'}_${IMG_LANG[lang]}.png` }} alt={trT(x)}
                  // ป้าย "TOTAL POINT REWARD" ภาษาอังกฤษเป็น 2 บรรทัด (138×48) — ป้ายอื่นบรรทัดเดียว (~180×30)
                  className={`${x.k === 'point' && IMG_LANG[lang] === 'en' ? 'h-10' : 'h-[24px]'} w-auto max-w-full ${on ? '' : 'opacity-75'}`} />
              </button>
            )
          })}
        </div>

        {/* รายการ */}
        {/* มุมบนของแผงเหลี่ยมทั้งสองฝั่ง — แท็บ 2 อันกว้างเต็มแผงพอดี วางชิดขอบบน (มุมมนจะเห็นพื้นกรอบลอดเป็นติ่งใต้แท็บ) */}
        <div className="flex min-h-0 flex-1 flex-col rounded-b-xl bg-[#2b1a0c]">
          {tab === 'rank' && (
            <div className="flex shrink-0 gap-1 p-2 pb-0">
              {([['personal', 'ส่วนบุคคล', 'Personal', 'person'], ['guild', 'กิลด์', 'Guild', 'groups']] as const).map(([k, th, en, ic]) => (
                <button key={k} onClick={() => setRank(k)} aria-pressed={rank === k}
                  className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-full text-[12.5px] font-semibold transition-colors ${rank === k ? 'bg-amber-400 text-[#3a2208]' : 'bg-white/[0.06] text-amber-100/80 hover:bg-white/10'}`}>
                  <span className="material-icons-round text-[16px]">{ic}</span>{T(th, en)}
                </button>
              ))}
            </div>
          )}
          {tab === 'rank' && (
            <p className="shrink-0 px-3 pt-2 text-[11.5px] leading-snug text-amber-100/60">
              {rank === 'guild'
                ? T('อันดับกิลด์ = คะแนนรวมของสมาชิกทุกคนในกิลด์ · แจกหลังจบอีเว้นท์', 'Guild rank = total points of all guild members · paid after the event.')
                : T('อันดับคะแนนของคุณเมื่อจบอีเว้นท์', 'Your point ranking when the event ends.')}
            </p>
          )}
          <ol className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain p-2">
            {list.map((t, i) => {
              const medal = tab === 'rank' && t.from === t.to && t.from <= 3 ? MEDAL[t.from - 1] : null
              return (
                <li key={`${tab}-${rank}-${i}`} className="flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#4a2f14] to-[#3a240f] p-2 ring-1 ring-[#7a5226]/50">
                  <span className="flex w-[72px] shrink-0 flex-col items-start leading-tight sm:w-[92px]">
                    {tab === 'point' ? (
                      <>
                        <span className="font-[family-name:var(--font-line)] text-[15px] text-amber-100 tabular-nums">{fmt(t.from)}</span>
                        <span className="text-[10.5px] text-amber-100/50">{T('คะแนน', 'pts')}</span>
                      </>
                    ) : medal ? (
                      <span className={`flex h-8 min-w-8 items-center justify-center rounded-full bg-gradient-to-b px-2 font-[family-name:var(--font-line)] text-[15px] shadow-[0_2px_0_rgba(0,0,0,0.35)] ${medal}`}>{t.from}</span>
                    ) : (
                      <>
                        <span className="text-[10.5px] text-amber-100/50">{T('อันดับ', 'Rank')}</span>
                        <span className="font-[family-name:var(--font-line)] text-[15px] text-amber-100 tabular-nums">{rankText(t)}</span>
                      </>
                    )}
                  </span>
                  <ul className="flex min-w-0 flex-wrap gap-1.5">{t.rewards.map((r, j) => <Chip key={j} r={r} data={data} lang={lang} onPick={setDetail} />)}</ul>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>

    {/* รายละเอียด — อยู่นอกพื้นหลังของ popup รางวัล (กดพื้นหลังของรายละเอียดไม่ปิด popup รางวัล) และมาทีหลัง = อยู่บน */}
    {detail?.type === 'UNIT' && (
      <GachaRangerDetailPopup rangerId={detail.code} rangerName={tx(detail.name, lang)}
        rangerImageUrl={`https://rangers.lerico.net/res/${detail.code}/${detail.code}-thum.png`}
        onClose={() => setDetail(null)} />
    )}
    {detail?.type === 'UNIT_EQUIP' && detail.slot && (
      <GearDetailPopup gearName={tx(detail.name, 'en')} gearIconUrl={`https://rangers.lerico.net/res/gear_icon/${detail.code}_icon.png`}
        gearGrade={detail.stars?.n ?? null} gearSlot={detail.slot} league={0}
        hideRangerUsage showLevelSlider zIndex={60}
        onClose={() => setDetail(null)} />
    )}
    </>
  )
}
