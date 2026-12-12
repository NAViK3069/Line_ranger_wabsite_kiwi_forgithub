'use client'

// ====================================================
// LabyParts — ชิ้นส่วนหน้าเขาวงกต: การ์ดโบราณวัตถุ · กลุ่มสุ่ม + อัตรา · ตารางโทษปรับ · คลังโบราณวัตถุ · รางวัล
// ====================================================

import { useMemo, useState } from 'react'
import type { TIcon } from '@/lib/infinityTower'
import type { LabyrinthIndex, LbArtifact, LbPenalty } from '@/lib/labyrinth'
import { GameIcon } from '../infinity-tower/atlas'
import { fmt, ItemIcon, tx, type L, type Tfn } from '../main-stage/StageParts'

export const GRADE = ['', 'C', 'B', 'A'] as const

/** ป้ายระดับของเกม (labyrinth_relic_grade_a/b/c 40×40) */
export function GradeIcon({ grade, className }: { grade: number; className: string }) {
  const g = GRADE[grade]
  if (!g) return null
  return <GameIcon icon={{ atlas: 'labyicon16', frame: `labyrinth_relic_grade_${g.toLowerCase()}.png` }} alt={g} className={className} />
}

export const artifactIcon = (a: LbArtifact): TIcon => ({ atlas: 'labyicon', frame: a.icon })
/** ชื่อไม่มีป้ายระดับ "[C]" ข้างหน้า (แสดงระดับเป็นป้ายแยก) */
export const artifactName = (a: LbArtifact, lang: L) => tx(a.name, lang).replace(/^\[[ABC]\]\s*/, '')
/** คำอธิบาย: บรรทัดแรก = เรื่องเล่า · ที่เหลือ = ผล */
export function artifactDesc(a: LbArtifact, lang: L) {
  const lines = tx(a.desc, lang).split('\n').map(s => s.trim()).filter(Boolean)
  return lines.length > 1 ? { story: lines[0], effect: lines.slice(1).join(' ') } : { story: '', effect: lines[0] ?? '' }
}

/** ไอคอนธาตุ/ชนิดที่โบราณวัตถุมีผล (ทั้งทีม = ไม่มี) */
const EL_TARGET: Record<string, string> = { FIRE: 'fire', WATER: 'water', TREE: 'wood', LIGHT: 'light', DARK: 'dark' }
function TargetIcon({ target, className }: { target: string; className: string }) {
  const t = target.toUpperCase()
  if (t === 'STR' || t === 'AGI' || t === 'INT') return <GameIcon icon={{ atlas: 'labyicon16', frame: `labyrinth_icon_${t === 'STR' ? 'power' : t.toLowerCase()}.png` }} alt={t} className={className} />
  // eslint-disable-next-line @next/next/no-img-element
  if (EL_TARGET[t]) return <img src={`/tierlist/el-${EL_TARGET[t]}.png`} alt={t} className={`${className} object-contain`} />
  return null
}

/** การ์ดโบราณวัตถุแบบในเกม:
 *  พื้น labyrinth_bottom_bg_frame_buff (ฟ้า) / _debuff (ม่วง) + กรอบ labyrinth_bottom_bg_frame_outline (แถบล่างเข้ม)
 *  ของ a_bf_* / a_df_* ตรงกลาง · ระดับ labyrinth_relic_grade_* มุมบนซ้าย (ล้นขอบ) · ธาตุ/ชนิดเป้าหมาย มุมบนขวา (ขนาดเท่ากัน)
 *  ลูกศร labyrinth_artifact_icon_buff/debuff ด้านขวาล่าง เหนือแถบคะแนน
 *  แถบล่าง: ถ้วย stage_labyrinth_artifact_icon (common_ui) + คะแนน */
export function ArtifactIcon({ a, size = 'w-[68px]' }: { a: LbArtifact; size?: string }) {
  const kind = a.effect === 'BUFF' ? 'buff' : 'debuff'
  return (
    <span className={`relative inline-block aspect-square shrink-0 ${size}`} style={{ containerType: 'inline-size' }}>
      <GameIcon icon={{ atlas: 'labyicon', frame: `labyrinth_bottom_bg_frame_${kind}.png` }} className="absolute inset-0 w-full h-full" />
      <GameIcon icon={{ atlas: 'labyicon16', frame: 'labyrinth_bottom_bg_frame_outline.png' }} className="absolute inset-0 w-full h-full" />
      <GameIcon icon={artifactIcon(a)} className="absolute left-[18%] top-[6%] w-[64%] h-[64%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]" />
      <GradeIcon grade={a.grade} className="absolute -left-[9%] -top-[9%] w-[30%] h-[30%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
      <GameIcon icon={{ atlas: 'labyicon', frame: `labyrinth_artifact_icon_${kind}.png` }} className="absolute right-[-8%] bottom-[16%] w-[48%] h-[48%]" />
      <TargetIcon target={a.target} className="absolute -right-[9%] -top-[9%] w-[30%] h-[30%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
      <span className="absolute inset-x-[4%] bottom-[3%] flex h-[24%] items-center justify-center gap-[4%]">
        <GameIcon icon={{ atlas: 'commonui', frame: 'stage_labyrinth_artifact_icon.png' }} className="h-[90%] w-auto" />
        <span className="font-[family-name:var(--font-line)] text-[19cqw] leading-none text-amber-300 tabular-nums [text-shadow:0_1px_0_#5a3200,0_0_2px_#000]">{fmt(a.point)}</span>
      </span>
    </span>
  )
}

/** แถวโบราณวัตถุ (ไอคอน + ชื่อ + ผล) */
export function ArtifactRow({ id, a, lang, T, rate }: { id: string; a: LbArtifact; lang: L; T: Tfn; rate?: number }) {
  const d = artifactDesc(a, lang)
  return (
    <li className="flex items-start gap-3 rounded-lg bg-black/20 p-2.5 ring-1 ring-white/[0.06]" title={d.story || id}>
      <ArtifactIcon a={a} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="min-w-0 truncate text-[13px] font-semibold text-white">{artifactName(a, lang)}</span>
          <span className={`shrink-0 rounded px-1 text-[9.5px] font-bold leading-4 ${a.effect === 'BUFF' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'}`}>
            {a.effect === 'BUFF' ? T('บัฟ', 'Buff') : T('ดีบัฟ', 'Debuff')}
          </span>
        </span>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-gray-300">{d.effect}</span>
      </span>
      <span className="shrink-0 text-right">
        {rate != null && <span className="block font-[family-name:var(--font-line)] text-[14px] leading-tight text-amber-200 tabular-nums">{rate < 10 ? rate.toFixed(1) : Math.round(rate)}%</span>}
      </span>
    </li>
  )
}

/** โบราณวัตถุในกลุ่มสุ่ม พร้อมโอกาส (rate ÷ ผลรวม) */
export function GroupList({ group, data, lang, T }: { group: string; data: LabyrinthIndex; lang: L; T: Tfn }) {
  const list = data.groups[group] ?? []
  const sum = list.reduce((s, g) => s + g.rate, 0) || 1
  if (!list.length) return <p className="text-[12px] text-gray-400">{T('ไม่มีข้อมูลกลุ่มนี้', 'No data for this group')}</p>
  return (
    <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
      {list.map(g => <ArtifactRow key={g.a} id={g.a} a={data.artifacts[g.a]} lang={lang} T={T} rate={(g.rate / sum) * 100} />)}
    </ul>
  )
}

/** สรุปกลุ่ม: ระดับ + บัฟ/ดีบัฟกี่ชิ้น */
export function groupSummary(group: string, data: LabyrinthIndex) {
  const list = (data.groups[group] ?? []).map(g => data.artifacts[g.a]).filter(Boolean)
  const grades = [...new Set(list.map(a => a.grade))].sort((a, b) => b - a)
  return { count: list.length, buff: list.filter(a => a.effect === 'BUFF').length, debuff: list.filter(a => a.effect === 'DEBUFF').length, grades }
}

// ── โทษปรับ ──
const pct = (v: number) => { const p = Math.round((v - 1) * 100); return p === 0 ? '—' : `${p > 0 ? '+' : ''}${p}%` }
export function PenaltyTable({ list, T, ui, lang }: { list: LbPenalty[]; T: Tfn; ui: LabyrinthIndex['ui']; lang: L }) {
  const cols: { k: keyof LbPenalty; l: string; f: (p: LbPenalty) => string; bad: (p: LbPenalty) => boolean }[] = [
    { k: 'atk', l: T('โจมตี', 'ATK'), f: p => pct(p.atk), bad: p => p.atk < 1 },
    { k: 'hp', l: 'HP', f: p => pct(p.hp), bad: p => p.hp < 1 },
    { k: 'mineral', l: T('แร่', 'Mineral'), f: p => pct(p.mineral), bad: p => p.mineral < 1 },
    { k: 'cool', l: T('เวลาเกิด', 'Cooldown'), f: p => pct(p.cool), bad: p => p.cool > 1 },
    { k: 'speed', l: T('ความเร็ว', 'Speed'), f: p => pct(p.speed), bad: p => p.speed < 1 },
    { k: 'range', l: T('ระยะ', 'Range'), f: p => pct(p.range), bad: p => p.range < 1 },
    { k: 'sealed', l: T('ผนึก', 'Sealed'), f: p => (p.sealed ? `+${p.sealed}` : '—'), bad: p => p.sealed > 0 },
    { k: 'bonus', l: tx(ui.LABYRINTH_RESULT_POPUP_ADVANTAGE_TITLE, lang) || T('โบนัส', 'Bonus'), f: p => `×${p.bonus}`, bad: () => false },
  ]
  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full min-w-[560px] text-[12.5px]">
        <thead className="bg-white/[0.04] text-[11px] text-gray-400">
          <tr>
            <th className="px-2.5 py-1.5 text-left font-medium">{tx(ui.LABYRINTH_ONGOING, lang) || T('ต่อเนื่อง', 'Streak')}</th>
            {cols.map(c => <th key={c.k} className="px-2 py-1.5 text-right font-medium">{c.l}</th>)}
          </tr>
        </thead>
        <tbody>
          {list.map(p => (
            <tr key={p.streak} className="border-t border-white/5">
              <td className="px-2.5 py-1.5 text-white tabular-nums">{T(`ครั้งที่ ${p.streak}`, `#${p.streak}`)}</td>
              {cols.map(c => (
                <td key={c.k} className={`px-2 py-1.5 text-right tabular-nums ${c.k === 'bonus' ? (p.bonus > 1 ? 'text-emerald-300 font-semibold' : 'text-gray-400') : c.bad(p) ? 'text-rose-300' : 'text-gray-500'}`}>{c.f(p)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── คลังโบราณวัตถุ ──
/** all = แสดงครบไม่ต้องกดดูทั้งหมด (ใน Popup) · bar = คลาสเพิ่มของแถบตัวกรอง (เช่น sticky) · grid = คลาสคอลัมน์ */
export function ArtifactBook({ data, lang, T, all, bar = '', grid = 'md:grid-cols-2 xl:grid-cols-3' }: {
  data: LabyrinthIndex; lang: L; T: Tfn; all?: boolean; bar?: string; grid?: string
}) {
  const [eff, setEff] = useState<'ALL' | 'BUFF' | 'DEBUFF'>('ALL')
  const [grade, setGrade] = useState(0)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const list = useMemo(() => Object.entries(data.artifacts)
    .filter(([, a]) => (eff === 'ALL' || a.effect === eff) && (!grade || a.grade === grade))
    .filter(([id, a]) => !q || `${id} ${Object.values(a.name).join(' ')} ${Object.values(a.desc).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
    .sort(([, a], [, b]) => b.grade - a.grade || (a.effect === b.effect ? 0 : a.effect === 'BUFF' ? -1 : 1) || b.point - a.point),
  [data, eff, grade, q])
  const shown = all || open || q ? list : list.slice(0, 12)
  const btn = (on: boolean) => `h-8 rounded-lg px-1.5 text-[12px] sm:px-2.5 sm:text-[12.5px] ring-1 ${on ? 'bg-amber-400/20 text-amber-50 ring-amber-300/50' : 'bg-black/30 text-gray-300 ring-white/10 hover:bg-white/10'}`
  return (
    <div>
      <div className={`mb-2 flex flex-wrap items-center gap-[3px] sm:gap-1.5 ${bar}`}>
        {(['ALL', 'BUFF', 'DEBUFF'] as const).map(e => (
          <button key={e} onClick={() => setEff(e)} className={btn(eff === e)} aria-pressed={eff === e}>
            {e === 'ALL' ? T('ทั้งหมด', 'All') : e === 'BUFF' ? tx(data.ui.LABYRINTH_ARTIFACT_BUFF, lang) || 'Buff' : tx(data.ui.LABYRINTH_ARTIFACT_DEBUFF, lang) || 'Debuff'}
          </button>
        ))}
        <span className="mx-0.5 hidden h-5 w-px bg-white/10 sm:block" />
        {[0, 3, 2, 1].map(g => (
          <button key={g} onClick={() => setGrade(g)} className={`${btn(grade === g)} ${g ? 'inline-flex w-7 items-center justify-center !px-0 sm:w-8' : ''}`} aria-pressed={grade === g} aria-label={g ? GRADE[g] : undefined}>
            {g ? <GradeIcon grade={g} className="w-6 h-6" /> : T('ทุกระดับ', 'Any grade')}
          </button>
        ))}
        <label className="relative ml-auto w-full sm:w-56">
          <span className="sr-only">{T('ค้นหาโบราณวัตถุ', 'Search artifacts')}</span>
          <span className="material-icons-round pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[18px] text-gray-500">search</span>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={T('ค้นหา…', 'Search…')}
            className="h-8 w-full rounded-lg bg-black/30 pl-8 pr-2 text-[13px] text-white ring-1 ring-white/10 outline-none placeholder:text-gray-500 focus:ring-amber-300/50" />
        </label>
      </div>
      <p className="mb-2 text-[11.5px] text-gray-400">{T(`${list.length} ชิ้น`, `${list.length} artifacts`)}</p>
      <ul className={`grid grid-cols-1 gap-1.5 ${grid}`}>
        {shown.map(([id, a]) => <ArtifactRow key={id} id={id} a={a} lang={lang} T={T} />)}
      </ul>
      {!all && !q && list.length > 12 && (
        <button onClick={() => setOpen(o => !o)} className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-white/[0.04] py-2 text-[13px] text-gray-200 ring-1 ring-white/10 hover:bg-white/[0.08]">
          {open ? T('ย่อ', 'Show less') : T(`ดูทั้งหมด ${list.length} ชิ้น`, `Show all ${list.length}`)}
          <span className="material-icons-round text-[18px]">{open ? 'expand_less' : 'expand_more'}</span>
        </button>
      )}
    </div>
  )
}
