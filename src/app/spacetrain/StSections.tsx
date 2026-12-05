'use client'

// ====================================================
// ส่วนล่างของหน้า /spacetrain: รางวัล (กล่องดาว / รางวัลสเตจ / อันดับ) · เรนเจอร์ให้เช่า · ศัตรู · วิธีเล่น/กติกา
// ====================================================

import { useState } from 'react'
import type { SpaceTrainIndex, StDiff } from '@/lib/spaceTrain'
import type { TIcon } from '@/lib/infinityTower'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, ItemIcon, short, tx, type L, type Tfn } from '../main-stage/StageParts'
import { coneIcon, DIFF_NAME, DIFF_TONE, EL_TONE, ElIcon, elName, enemyThumb, hitRatio, IC, itemIcon, RANGER_ELS, tutorialImg } from './StParts'

const isIcon = (x: unknown): x is TIcon => !!x && typeof x === 'object' && ('atlas' in x || 'url' in x)

/** หัวการ์ด — icon = ไอคอนจากเกม (TIcon) หรือ node ที่จัดมาเอง (เช่นรูปเรนเจอร์/ศัตรูวงกลม) */
export function Section({ icon, title, children, right }: { icon: TIcon | React.ReactNode; title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#140f2a]/95 overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/10 px-3 py-2.5">
        <h2 className="flex items-center gap-1.5 font-[family-name:var(--font-line)] text-[17px] text-white">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center">{isIcon(icon) ? <GameIcon icon={icon} className="h-7 w-7 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]" /> : icon}</span>{title}
        </h2>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      <div className="p-3">{children}</div>
    </section>
  )
}

/** ไอคอนหน้ารายการ — กล่องขนาดคงที่ ไม่หดตาม flex (กันไอคอนทับข้อความ) */
function RuleIcon({ children }: { children: React.ReactNode }) {
  return <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center">{children}</span>
}

function Tabs<K extends string>({ value, onChange, tabs }: { value: K; onChange: (k: K) => void; tabs: { k: K; label: string }[] }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1.5">
      {tabs.map(t => (
        <button key={t.k} role="tab" aria-selected={value === t.k} onClick={() => onChange(t.k)}
          className={`rounded-full px-3 h-8 text-[13px] ring-1 transition-colors ${value === t.k ? 'bg-cyan-400/20 text-cyan-50 ring-cyan-300/50' : 'bg-white/[0.04] text-gray-300 ring-white/10 hover:bg-white/10'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

// ── รางวัล ──
export function Rewards({ data, lang, T, current, diff }: { data: SpaceTrainIndex; lang: L; T: Tfn; current: boolean; diff: StDiff }) {
  const [tab, setTab] = useState<'box' | 'stage' | 'rank'>('box')
  const ui = (k: string, th: string, en: string) => tx(data.ui[k], lang) || T(th, en)
  return (
    <Section icon={IC.gift} title={T('รางวัล', 'Rewards')}
      right={<Tabs value={tab} onChange={setTab} tabs={[
        { k: 'box', label: ui('SPACE_TRAIN_BATTLE_REWARDS', 'กล่องดาว', 'Star Boxes') },
        { k: 'stage', label: ui('SPACE_TRAIN_REWARD_STAGE_TITLE', 'รางวัลสเตจ', 'Stage Rewards') },
        { k: 'rank', label: T('รางวัลอันดับ', 'Rank Rewards') },
      ]} />}>
      {!current && <p className="mb-3 rounded-lg bg-amber-400/10 px-3 py-2 text-[12.5px] text-amber-100 ring-1 ring-amber-300/20">{T('รางวัลด้านล่างเป็นของซีซั่นปัจจุบัน (ไฟล์เกมไม่เก็บรางวัลของซีซั่นก่อนไว้)', 'These are the current season\'s rewards (the game files do not keep older seasons\' rewards)')}</p>}

      {tab === 'box' && (
        <>
          <p className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-gray-300"><span className={`inline-flex items-center gap-1 rounded-full pl-0.5 pr-2 text-[11.5px] font-semibold leading-5 ring-1 ${DIFF_TONE[diff]}`}><GameIcon icon={IC.diffBadge(diff)} className={`h-[18px] shrink-0 ${diff === 'HARD' ? 'w-[22px]' : 'w-[15px]'}`} />{DIFF_NAME(diff, T)}</span><span>{ui('SPACE_TRAIN_PLAY_REWARD_INFO', 'ชนกล่องดาวแล้วได้คะแนนและของรางวัลแบบสุ่ม จำนวนต่างกันตามระดับ', 'Star Boxes give points and a random reward; amounts depend on the difficulty.')}</span></p>
          <div className="grid gap-3 md:grid-cols-2">
            {data.boxes.filter(b => b.diff === diff).map(b => {
              const total = b.rewards.reduce((s, r) => s + r.weight, 0) || 1
              const rare = b.type === 'RARE'
              return (
                <div key={b.type} className={`rounded-xl p-3 ring-1 ${rare ? 'bg-gradient-to-br from-fuchsia-500/15 to-black/30 ring-fuchsia-300/25' : 'bg-gradient-to-br from-amber-400/10 to-black/30 ring-amber-300/20'}`}>
                  <div className="mb-2 flex items-center gap-2">
                    <GameIcon icon={rare ? IC.starRare : IC.starNormal} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-white">{ui(`SPACE_TRAIN_REWARD_RANK_${b.type}`, rare ? 'หายาก' : 'ธรรมดา', rare ? 'Rare' : 'Normal')}</p>
                      <p className="text-[11.5px] text-gray-300">{T(`+${b.point} คะแนนดาว · เติมเกจไฟเวอร์ +${b.feverValue} (โอกาส ${b.feverChance}%)`, `+${b.point} star points · Fever +${b.feverValue} (${b.feverChance}% chance)`)}</p>
                    </div>
                  </div>
                  <ul className="space-y-1.5">
                    {b.rewards.map((r, i) => {
                      const it = data.items[r.item]
                      const pct = (r.weight / total) * 100
                      return (
                        <li key={i} className="flex items-center gap-2">
                          <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="w-8 h-8" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-1.5 text-[12.5px]">
                              <span className="truncate text-gray-100">{tx(it?.name, lang)}</span>
                              <span className="font-semibold text-white tabular-nums">×{fmt(r.amount)}</span>
                            </span>
                            <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-white/10"><span className={`block h-full rounded-full ${rare ? 'bg-fuchsia-400' : 'bg-amber-300'}`} style={{ width: `${pct}%` }} /></span>
                          </span>
                          <span className="w-12 shrink-0 text-right text-[12.5px] font-semibold tabular-nums text-white">{Math.round(pct * 10) / 10}%</span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>
        </>
      )}

      {tab === 'stage' && (
        <>
          <p className="mb-2.5 text-[12.5px] text-gray-300">{T('คะแนนสูงสุดของแต่ละ Train ถึงเป้าเมื่อไหร่ ได้รางวัลขั้นนั้น', 'Reach each target with a Train\'s best score to claim that reward.')}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[12.5px]">
              <thead><tr className="text-left text-gray-400">
                <th className="py-1.5 pr-2 font-medium">Train</th>
                {[1, 2, 3].map(n => <th key={n} className="py-1.5 px-2 font-medium">{T(`ขั้นที่ ${n}`, `Tier ${n}`)}</th>)}
              </tr></thead>
              <tbody>
                {data.stageRewards.map(s => (
                  <tr key={s.seq} className="border-t border-white/[0.06]">
                    <td className="py-1.5 pr-2 font-[family-name:var(--font-line)] text-[15px] text-cyan-100">{s.seq}</td>
                    {s.tiers.map((t, i) => {
                      const it = data.items[t.reward.item]
                      return (
                        <td key={i} className="py-1.5 px-2">
                          <span className="flex items-center gap-1.5">
                            <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="w-7 h-7" />
                            <span className="leading-tight">
                              <span className="block font-semibold tabular-nums text-white">{fmt(t.point)}</span>
                              <span className="block text-[11px] text-gray-300">{tx(it?.name, lang)} ×{short(t.reward.amount)}</span>
                            </span>
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'rank' && (
        <>
          <p className="mb-2.5 text-[12.5px] text-gray-300">{tx(data.ui.SPACE_TRAIN_POINT_TIP_DESC, lang) || T('คะแนนรวม = คะแนนสูงสุดของทุก Train รวมกัน ใช้จัดอันดับ', 'Total points = the sum of every Train\'s best score; it sets your rank.')}</p>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.ranking.map((r, i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl bg-gradient-to-br from-indigo-500/15 to-black/30 p-2.5 ring-1 ring-indigo-300/20">
                <span className="relative flex h-12 w-11 shrink-0 items-center justify-center">
                  <GameIcon icon={IC.rank(i + 1)} className="absolute inset-0 w-full h-full" />
                  {/* เหรียญ 1–3 มีเลขในรูป · ตั้งแต่ 4 เป็นเหรียญเปล่า → เขียนเลขทับให้หน้าตาเหมือนกัน (ตัวขาว ขอบน้ำตาล) */}
                  {i >= 3 && <span className="relative -mt-2 font-[family-name:var(--font-line)] text-[17px] leading-none text-white [paint-order:stroke] [-webkit-text-stroke:3px_#7a4a1e] [text-shadow:0_1px_0_#5a3412]">{i + 1}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-[family-name:var(--font-line)] text-[16px] text-white">{r.from === r.to ? T(`อันดับ ${r.from}`, `#${r.from}`) : T(`อันดับ ${fmt(r.from)}–${fmt(r.to)}`, `#${fmt(r.from)}–${fmt(r.to)}`)}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {r.rewards.map((rw, k) => {
                      const it = data.items[rw.item]
                      return (
                        <span key={k} className="inline-flex items-center gap-1 text-[12.5px] text-gray-100">
                          <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="w-6 h-6" />{tx(it?.name, lang)} <b className="tabular-nums text-white">×{short(rw.amount)}</b>
                        </span>
                      )
                    })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}

// ── เรนเจอร์ให้เช่า ──
export function Rentals({ data, lang, T }: { data: SpaceTrainIndex; lang: L; T: Tfn }) {
  const units = [...new Set(data.rentals.map(r => r.unit))]
  if (!units.length) return null
  return (
    <Section icon={<ItemIcon icon={data.items[`UNIT:${units[0]}`]?.icon} alt="" className="h-7 w-7 rounded-md" />} title={tx(data.ui.SPACE_TRAIN_RENT_TIP_TITLE, lang) || T('เรนเจอร์ให้เช่า', 'Rental Rangers')}>
      <p className="mb-3 text-[12.5px] text-gray-300">{tx(data.ui.SPACE_TRAIN_RENT_TIP_DESC, lang)}</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {units.map(u => {
          const it = data.items[`UNIT:${u}`]
          const rows = data.rentals.filter(r => r.unit === u)
          return (
            <div key={u} className="rounded-xl bg-gradient-to-br from-cyan-500/10 to-black/30 p-3 ring-1 ring-cyan-300/20">
              {/* หัว: รูป + ชื่อ */}
              <div className="mb-2.5 flex items-center gap-2.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black/30 ring-1 ring-white/10">
                  <ItemIcon icon={it?.icon} alt={tx(it?.name, lang)} className="h-11 w-11" />
                </span>
                <p className="min-w-0 flex-1 font-[family-name:var(--font-line)] text-[16px] leading-tight text-white sm:text-[17px]">{tx(it?.name, lang)}</p>
              </div>
              {/* 3 ระดับ เรียงเป็นคอลัมน์เท่ากัน: เหรียญ+ชื่อระดับ · เลเวล · อุปกรณ์ */}
              <ul className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {rows.map(r => (
                  <li key={r.diff} className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg bg-black/25 px-1 pb-2 pt-1.5 ring-1 ring-white/[0.07]">
                    <span className={`inline-flex items-center gap-1 rounded-full pl-0.5 pr-2 text-[11px] font-semibold leading-5 ring-1 ${DIFF_TONE[r.diff]}`}>
                      <GameIcon icon={IC.diffBadge(r.diff)} className={`h-[18px] shrink-0 ${r.diff === 'HARD' ? 'w-[22px]' : 'w-[15px]'}`} />{DIFF_NAME(r.diff, T)}
                    </span>
                    <b className="font-[family-name:var(--font-line)] text-[17px] font-normal leading-none tabular-nums text-white">Lv.{r.level}</b>
                    <span className="flex flex-wrap justify-center gap-0.5">
                      {r.gear.map(g => {
                        const gi = data.items[`UNIT_EQUIP:${g}`]
                        return <span key={g} title={tx(gi?.name, lang)} className="flex h-7 w-7 items-center justify-center rounded-md bg-white/[0.06] sm:h-8 sm:w-8"><ItemIcon icon={gi?.icon} alt={tx(gi?.name, lang)} className="h-6 w-6 sm:h-7 sm:w-7" /></span>
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </Section>
  )
}

// ── ศัตรู ──
export function Enemies({ data, T }: { data: SpaceTrainIndex; T: Tfn }) {
  const grades = [...new Set(data.enemies.map(e => e.grade))].sort()
  const tier = (g: number, i: number) => [T('ศัตรูเกรดเริ่มต้น (ระดับง่าย)', 'Basic enemies (Easy)'), T('ศัตรูเกรดกลาง (ระดับปกติ)', 'Mid enemies (Normal)'), T('ศัตรูเกรดสูง (ระดับยาก)', 'Elite enemies (Hard)')][i] ?? `★${g}`
  return (
    <Section icon={<span className="block h-7 w-7 overflow-hidden rounded-full bg-black/50 ring-2 ring-rose-300/70"><GameIcon icon={enemyThumb(data.enemies[0]?.code ?? '')} className="w-full h-full" fit="cover" /></span>} title={T('ศัตรูบนรถไฟ', 'Train enemies')}>
      <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* ตัวคูณดาเมจตามธาตุ */}
        <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-300">{T('ตัวคูณดาเมจเมื่อชน', 'Hit damage multiplier')}</p>
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-separate border-spacing-[3px] text-center text-[11.5px] sm:border-spacing-1 sm:text-[12px]">
              <thead><tr className="text-[11px] text-gray-400">
                <th className="w-7 text-left font-medium sm:w-24"><span className="hidden sm:inline">{T('ศัตรู ╲ เรนเจอร์', 'Enemy ╲ Ranger')}</span></th>
                {RANGER_ELS.map(r => <th key={r} className="font-medium"><span className="inline-flex flex-col items-center gap-0.5 text-[10px] sm:text-[11px]"><ElIcon el={r} className="w-4 h-4" />{elName(r, T)}</span></th>)}
              </tr></thead>
              <tbody>
                {RANGER_ELS.map(e => (
                  <tr key={e}>
                    <td className="whitespace-nowrap text-left text-gray-200" title={elName(e, T)}><span className="inline-flex items-center gap-1"><ElIcon el={e} className="w-4 h-4" /><span className="hidden sm:inline">{elName(e, T)}</span></span></td>
                    {RANGER_ELS.map(r => {
                      const x = hitRatio(r, e, data.rules)
                      return <td key={r} className={`rounded-md py-1 font-semibold tabular-nums ring-1 ${x < 1 ? 'bg-emerald-500/15 text-emerald-100 ring-emerald-300/30' : x > 1 ? 'bg-rose-500/15 text-rose-100 ring-rose-300/30' : 'bg-white/[0.04] text-gray-300 ring-white/10'}`}>×{x}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {/* กติกาการชน */}
        <ul className="space-y-2 rounded-xl bg-white/[0.04] p-3 text-[12.5px] leading-snug text-gray-300 ring-1 ring-white/10">
          <li className="flex gap-2"><RuleIcon><span className="block h-full w-full overflow-hidden rounded-full bg-black/50 ring-1 ring-rose-300/70"><GameIcon icon={enemyThumb(data.enemies[0]?.code ?? '')} className="w-full h-full" fit="cover" /></span></RuleIcon><span><b className="text-white">{T('ชนศัตรู', 'Enemy hit')}</b> — {T('เลือดลด = พลังโจมตีของศัตรู (ตัวเลขใต้ศัตรูบนราง) × ตัวคูณธาตุ · ปัดเศษทิ้ง ต่ำสุด 1', 'HP lost = enemy ATK (the number under it on the track) × element multiplier · rounded down, at least 1')}</span></li>
          <li className="flex gap-2"><RuleIcon><GameIcon icon={IC.floor('light')} className="w-full h-full" /></RuleIcon><span><b className="text-white">{T('แผ่นบัฟธาตุ', 'Buff pad')}</b> — {T(`เรนเจอร์ธาตุเดียวกับแผ่นเหยียบแล้วดาเมจจากศัตรูลด ${Math.round((data.rules.BUFF_REDUCE_DMG_RATIO ?? 0.8) * 100)}% นาน ${data.rules.BUFF_DURATION_SEC ?? 5} วินาที`, `A Ranger of the pad's element takes ${Math.round((data.rules.BUFF_REDUCE_DMG_RATIO ?? 0.8) * 100)}% less enemy damage for ${data.rules.BUFF_DURATION_SEC ?? 5}s`)}</span></li>
          <li className="flex gap-2"><RuleIcon><GameIcon icon={coneIcon('obstacle_3')} className="w-full h-full" /></RuleIcon><span><b className="text-white">{T('กรวย', 'Cones')}</b> — {T('เล็ก / กลาง / ใหญ่ หัก 20% / 50% / 100% ของพลังชีวิตสูงสุด ไม่ขึ้นกับธาตุหรือบัฟ (กรวยใหญ่ = ล้มทันที)', 'Small / medium / large take 20% / 50% / 100% of max HP regardless of element or buffs (large = instant KO)')}</span></li>
          <li className="flex gap-2"><RuleIcon><GameIcon icon={itemIcon('bi-34_heal')} className="w-full h-full" /></RuleIcon><span><b className="text-white">{T('พลังชีวิตเรนเจอร์', 'Ranger HP')}</b> — {T(`ไฟล์เกมตั้งไว้ = พลังรบ × ${data.rules.UNIT_POWER_TO_HP ?? 0.1} (บัฟสเตจ ${Math.round(((data.rules.STAGE_BUFF ?? 1.2) - 1) * 100)}% / ดีบัฟ ${Math.round(((data.rules.STAGE_DEBUFF ?? 0.8) - 1) * 100)}%)`, `Game files set it to combat power × ${data.rules.UNIT_POWER_TO_HP ?? 0.1} (stage buff +${Math.round(((data.rules.STAGE_BUFF ?? 1.2) - 1) * 100)}% / debuff ${Math.round(((data.rules.STAGE_DEBUFF ?? 0.8) - 1) * 100)}%)`)}</span></li>
        </ul>
      </div>
      <div className="space-y-3">
        {grades.map((g, i) => (
          <div key={g}>
            <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-400">{tier(g, i)}</p>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {data.enemies.filter(e => e.grade === g).map(e => {
                const tone = EL_TONE[e.element] ?? EL_TONE.none
                return (
                  <li key={e.code} className={`flex flex-col items-center gap-1 rounded-xl p-2 ring-1 ${tone.bg} ${tone.ring.replace('/70', '/25')}`}>
                    <span className={`block h-14 w-14 overflow-hidden rounded-full bg-black/50 ring-2 ${tone.ring}`}><GameIcon icon={enemyThumb(e.code)} className="w-full h-full" fit="cover" /></span>
                    <span className={`flex items-center gap-1 text-[12px] ${tone.text}`}><ElIcon el={e.element} className="w-3.5 h-3.5" />{elName(e.element, T)}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}

// ── วิธีเล่น ──
export function HowTo({ data, lang, T }: { data: SpaceTrainIndex; lang: L; T: Tfn }) {
  const rent = data.rentals[0]?.unit
  // ไอคอนของแต่ละคำแนะนำ — ใช้รูปจากเกมที่ตรงเรื่องที่สุด
  const tipIcon = (k: string): React.ReactNode => {
    if (k === 'SPACE_TRAIN_STARTING_TIP') return <GameIcon icon={IC.trainSmall} className="w-full h-full" />
    if (k === 'SPACE_TRAIN_RENT_TIP' && rent) return <ItemIcon icon={data.items[`UNIT:${rent}`]?.icon} alt="" className="h-full w-full rounded" />
    if (k === 'SPACE_TRAIN_POINT_TIP') return <GameIcon icon={IC.starPoint} className="w-full h-full" />
    if (k === 'SPACE_TRAIN_DIFFICULY_DESC') return <GameIcon icon={IC.power} className="w-full h-full" />
    return <GameIcon icon={IC.infoSmall} className="w-full h-full" />
  }
  const steps = [1, 2, 3, 4, 5].map(n => ({ n, text: tx(data.ui[`SPACE_TRAIN_ENTRY_TUTOR_BOARD_DESC_${n}`], lang) })).filter(s => s.text)
  const tips = [
    ...['SPACE_TRAIN_STARTING_TIP', 'SPACE_TRAIN_RENT_TIP', 'SPACE_TRAIN_POINT_TIP'].map(k => ({ k, title: tx(data.ui[`${k}_TITLE`], lang), desc: tx(data.ui[`${k}_DESC`], lang) })),
    ...['UNIT_CHANGE_SPACE_TRAIN_FLYING_UNIT_TIP_DESC', 'UNIT_CHANGE_SPACE_TRAIN_GIANT_UNIT_TIP_DESC', 'SPACE_TRAIN_DIFFICULY_DESC'].map(k => ({ k, title: '', desc: tx(data.ui[k], lang) })),
  ].filter(t => t.desc).map(t => ({ ...t, icon: tipIcon(t.k) }))
  return (
    <Section icon={IC.info} title={T('วิธีเล่น', 'How to play')}>
      {/* มือถือ: ปัดดูทีละขั้น · จอใหญ่: 5 ขั้นเรียงแถวเดียว สูงเท่ากัน */}
      <ol className="-mx-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 lg:pb-0 [scrollbar-width:thin]">
        {steps.map(s => (
          <li key={s.n} className="flex w-[78%] shrink-0 snap-start flex-col overflow-hidden rounded-xl bg-black/25 ring-1 ring-white/10 sm:w-[44%] lg:w-auto">
            <span className="relative block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tutorialImg(s.n)} alt="" loading="lazy" decoding="async" className="aspect-[724/280] w-full object-cover" />
              <span className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500 text-[12px] font-bold text-white shadow ring-2 ring-white/70">{s.n}</span>
            </span>
            <p className="flex-1 p-2.5 text-[12px] leading-relaxed text-gray-200">{s.text}</p>
          </li>
        ))}
      </ol>
      {tips.length > 0 && (
        <ul className="mt-3 grid gap-x-4 rounded-xl bg-white/[0.03] px-3 ring-1 ring-white/10 md:grid-cols-2">
          {tips.map(t => (
            <li key={t.k} className="flex gap-2 border-b border-white/[0.06] py-2.5 last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
              <RuleIcon>{t.icon}</RuleIcon>
              <span className="min-w-0 text-[12.5px] leading-snug text-gray-300">
                {t.title && <b className="block text-[13px] font-semibold text-cyan-100">{t.title}</b>}
                {t.desc}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
