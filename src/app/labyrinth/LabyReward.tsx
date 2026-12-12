'use client'

// ====================================================
// รางวัลเขาวงกต — การ์ดเข้า + Popup (โครงเดียวกับ /event-stage RewardPopup · โทนอวกาศของโหมดนี้)
//   การ์ด: 2 ปุ่ม ป้ายตัวหนังสือของเกม ml_labyrinth_reward_total_on_<ภาษา> (labyrinth.16) / ml_labyrinth_reward_rank_on_<ภาษา> (labyrinth)
//          + พรีวิวรางวัลขั้นสูงสุด / อันดับ 1
//   Popup: หัว ml_labyrinth_reward_title_<ภาษา> · แท็บ ป้าย on/off ของเกม · รายการเลื่อนในตัว
//   ปิด: ปุ่ม × · กดพื้นหลัง · Esc — ล็อกการเลื่อนหน้าระหว่างเปิด · กดเรนเจอร์ = รายละเอียดซ้อนบน
// ====================================================

import { trT } from '@/i18n/ui'
import { useEffect, useState } from 'react'
import type { TItem, TReward } from '@/lib/infinityTower'
import type { LabyrinthIndex, LbTier } from '@/lib/labyrinth'
import GachaRangerDetailPopup from '@/components/GachaRangerDetailPopup'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, ItemIcon, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { Stars } from '../special-stage/DropCards'
import { SFX } from '@/contexts/SoundContext'
import { IMG_LANG } from '@/i18n/langs'

type Tab = 'point' | 'rank'
const lab = (lang: L) => IMG_LANG[lang]
const tabLabel = (k: Tab, on: boolean, lang: L) => k === 'point'
  ? { atlas: 'laby16' as const, frame: `ml_labyrinth_reward_total_${on ? 'on' : 'off'}_${lab(lang)}.png` }
  : { atlas: 'laby' as const, frame: `ml_labyrinth_reward_rank_${on ? 'on' : 'off'}_${lab(lang)}.png` }

const canDetail = (it: TItem | undefined): it is TItem => !!it && it.type === 'UNIT'

function Chip({ r, data, lang, onPick }: { r: TReward; data: LabyrinthIndex; lang: L; onPick?: (it: TItem) => void }) {
  const it = data.items[r.item]
  const name = tx(it?.name, lang)
  const body = (
    <>
      <ItemIcon icon={it?.icon} alt={name} className="w-10 h-10 sm:w-11 sm:h-11" />
      {it?.stars && <span className="mt-auto flex h-[14px] items-center justify-center"><span className="origin-center scale-[0.85]"><Stars s={it.stars} /></span></span>}
      {r.amount > 1 && <span className="absolute -right-1 -top-1 rounded-full bg-[#120d2a] px-1 text-[10px] font-bold leading-4 text-indigo-100 ring-1 ring-indigo-300/40 tabular-nums">{short(r.amount)}</span>}
    </>
  )
  const box = `relative flex h-[62px] w-[60px] flex-col items-center rounded-lg bg-black/35 ring-1 sm:h-[66px] sm:w-[64px] ${it?.stars ? 'pt-1 pb-0.5' : 'justify-center'}`
  return (
    <li title={`${name} ×${fmt(r.amount)}`} className="relative">
      {onPick && canDetail(it) ? (
        <button type="button" onClick={() => onPick(it)} aria-label={`${name} ×${fmt(r.amount)}`}
          className={`${box} ring-indigo-300/40 transition-transform hover:-translate-y-0.5 hover:ring-indigo-200/80 active:scale-95`}>{body}</button>
      ) : <div className={`${box} ring-white/10`}>{body}</div>}
    </li>
  )
}

const rankText = (t: LbTier) => (t.from === t.to ? fmt(t.from) : `${fmt(t.from)}–${t.to >= 9999999 ? '∞' : fmt(t.to)}`)
const MEDAL = ['from-amber-300 to-yellow-600 text-[#3b2400]', 'from-slate-200 to-slate-400 text-[#1f2530]', 'from-orange-300 to-amber-700 text-[#2e1500]']

// ── การ์ดเข้า ──

export function LabyRewardEntry({ data, lang, T }: { data: LabyrinthIndex; lang: L; T: Tfn }) {
  const [open, setOpen] = useState<Tab | null>(null)
  const top = data.point.at(-1)
  const first = data.rank[0]
  const s = data.season
  const btns: { k: Tab; tier: LbTier | undefined; cap: string; tone: string }[] = [
    { k: 'point', tier: top, cap: top ? T(`สูงสุด ${short(top.from)} คะแนน · ${data.point.length} ขั้น`, `Up to ${short(top.from)} pts · ${data.point.length} tiers`) : '',
      tone: 'from-amber-400/30 via-orange-500/15 ring-amber-300/40 hover:ring-amber-200/80' },
    { k: 'rank', tier: first, cap: first ? T(`อันดับ 1 · ${data.rank.length} ช่วงอันดับ`, `Rank 1 · ${data.rank.length} brackets`) : '',
      tone: 'from-indigo-400/30 via-violet-500/15 ring-indigo-300/40 hover:ring-indigo-200/80' },
  ]
  return (
    <section className="rounded-2xl border border-white/10 bg-[#181026]/95 overflow-hidden">
      <div className="flex items-center gap-2 border-b border-white/10 bg-gradient-to-r from-indigo-400/[0.14] to-transparent px-3 py-2.5">
        <span className="material-icons-round text-amber-300">emoji_events</span>
        <h2 className="font-[family-name:var(--font-line)] text-[17px] text-white">{T('รางวัลเขาวงกต', 'Labyrinth rewards')}</h2>
        {s && <span className="rounded-md bg-indigo-400/25 px-2 text-[11px] font-bold leading-6 text-indigo-50 ring-1 ring-indigo-300/40">{T(`ซีซั่น ${s.no}`, `Season ${s.no}`)}</span>}
        <span className="ml-auto text-[11px] text-gray-400">{T('กดเพื่อดูทั้งหมด', 'Tap to see all')}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 p-2 sm:gap-3 sm:p-3">
        {btns.map(b => (
          <button key={b.k} data-sound={SFX.reward} onClick={() => setOpen(b.k)} aria-haspopup="dialog" disabled={!b.tier}
            className={`group relative flex min-w-0 flex-col items-center gap-2 rounded-xl bg-gradient-to-b ${b.tone} to-transparent px-2 pt-2.5 pb-2 sm:pt-3 sm:pb-2.5 ring-1 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-40`}>
            <span className="flex h-6 sm:h-7 items-center">
              <GameIcon icon={tabLabel(b.k, true, lang)} alt={b.k === 'point' ? T('คะแนนรวม', 'Total points') : T('อันดับ', 'Rank')} className="h-full w-auto max-w-full drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
            </span>
            {b.tier && <ul className="hidden flex-wrap justify-center gap-1.5 sm:flex">{b.tier.rewards.slice(0, 4).map((r, i) => <Chip key={i} r={r} data={data} lang={lang} />)}</ul>}
            <span className="flex items-center gap-0.5 text-[11px] sm:text-[12.5px] leading-tight text-gray-300">
              <span className="truncate">{b.cap}</span>
              <span className="material-icons-round shrink-0 text-[16px] text-white/50 transition-transform group-hover:translate-x-0.5">chevron_right</span>
            </span>
          </button>
        ))}
      </div>
      {open && <LabyRewardPopup data={data} lang={lang} T={T} tab={open} onTab={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}

// ── Popup ──

function LabyRewardPopup({ data, lang, T, tab, onTab, onClose }: {
  data: LabyrinthIndex; lang: L; T: Tfn; tab: Tab; onTab: (t: Tab) => void; onClose: () => void
}) {
  const [detail, setDetail] = useState<TItem | null>(null)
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

  const list = tab === 'point' ? data.point.slice().reverse() : data.rank
  const tabs: { k: Tab; th: string; en: string }[] = [
    { k: 'point', th: 'รางวัลคะแนนรวม', en: 'Total point reward' },
    { k: 'rank', th: 'รางวัลอันดับ', en: 'Rank reward' },
  ]

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label={T('รางวัลเขาวงกต', 'Labyrinth rewards')} onClick={e => e.stopPropagation()}
          className="relative flex max-h-[88dvh] w-full max-w-[600px] flex-col rounded-t-[22px] border-[3px] border-b-0 border-[#2a2266] bg-gradient-to-b from-[#4b46b8] to-[#2a2470] p-2 pt-0 shadow-[0_-10px_40px_rgba(0,0,0,0.6)] sm:max-h-[85vh] sm:rounded-[22px] sm:border-b-[3px] sm:pb-2.5">
          <div className="relative flex shrink-0 items-center justify-center pt-3 pb-2">
            <span className="relative flex h-11 items-center rounded-full bg-gradient-to-b from-[#7a5cf0] to-[#4630b0] px-6 shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_3px_0_#251a66]">
              <GameIcon icon={{ atlas: 'laby16', frame: `ml_labyrinth_reward_title_${lab(lang)}.png` }} alt={T('รางวัล', 'Reward')} className="h-8 w-auto" />
            </span>
            <button data-sound={SFX.close} onClick={onClose} aria-label={T('ปิด', 'Close')}
              className="absolute right-0.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#17123d] text-indigo-100 ring-2 ring-[#7d76e0] hover:bg-[#221b55]">
              <span className="material-icons-round text-[20px]">close</span>
            </button>
          </div>

          <div role="tablist" className="grid shrink-0 grid-cols-2 gap-1.5">
            {tabs.map(x => {
              const on = tab === x.k
              return (
                <button key={x.k} role="tab" aria-selected={on} onClick={() => onTab(x.k)}
                  className={`flex h-12 items-center justify-center rounded-t-xl px-2 transition-colors ${on ? 'bg-[#120e33] shadow-[inset_0_2px_0_rgba(160,150,255,0.25)]' : 'bg-[#221c5c]/80 hover:bg-[#2a236b]'}`}>
                  <GameIcon icon={tabLabel(x.k, on, lang)} alt={trT(x)} className={`h-[24px] w-auto max-w-full ${on ? '' : 'opacity-75'}`} />
                </button>
              )
            })}
          </div>

          <div className="flex min-h-0 flex-1 flex-col rounded-b-xl bg-[#120e33]">
            <p className="shrink-0 px-3 pt-2 text-[11.5px] leading-snug text-indigo-100/60">
              {tab === 'point'
                ? T('ได้เมื่อคะแนนเขาวงกตสะสมถึงเกณฑ์ (คะแนนจากโบราณวัตถุที่เก็บได้)', 'Earned when your total Labyrinth points reach each mark (points come from collected Artifacts).')
                : T(`อันดับคะแนนรวมเมื่อจบซีซั่น${data.season ? ` ${data.season.no}` : ''}`, `Total point ranking when Season${data.season ? ` ${data.season.no}` : ''} ends.`)}
            </p>
            <ol className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain p-2">
              {list.map((t, i) => {
                const medal = tab === 'rank' && t.from === t.to && t.from <= 3 ? MEDAL[t.from - 1] : null
                return (
                  <li key={`${tab}-${i}`} className="flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#2b2570] to-[#1d184d] p-2 ring-1 ring-[#4d47a8]/50">
                    <span className="flex w-[72px] shrink-0 flex-col items-start leading-tight sm:w-[92px]">
                      {tab === 'point' ? (
                        <>
                          <span className="font-[family-name:var(--font-line)] text-[15px] text-indigo-50 tabular-nums">{fmt(t.from)}</span>
                          <span className="text-[10.5px] text-indigo-100/50">{T('คะแนน', 'pts')}</span>
                        </>
                      ) : medal ? (
                        <span className={`flex h-8 min-w-8 items-center justify-center rounded-full bg-gradient-to-b px-2 font-[family-name:var(--font-line)] text-[15px] shadow-[0_2px_0_rgba(0,0,0,0.35)] ${medal}`}>{t.from}</span>
                      ) : (
                        <>
                          <span className="text-[10.5px] text-indigo-100/50">{T('อันดับ', 'Rank')}</span>
                          <span className="font-[family-name:var(--font-line)] text-[15px] text-indigo-50 tabular-nums">{rankText(t)}</span>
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

      {detail?.type === 'UNIT' && (
        <GachaRangerDetailPopup rangerId={detail.code} rangerName={tx(detail.name, lang)}
          rangerImageUrl={`https://rangers.lerico.net/res/${detail.code}/${detail.code}-thum.png`}
          onClose={() => setDetail(null)} />
      )}
    </>
  )
}
