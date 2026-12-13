'use client'

// ====================================================
// พรสวรรค์หลัก (ab_tlt_N + ความสามารถย่อย _a, _b …) — แสดงแบบในเกม + เทียบก่อน/หลังทีละผล
//   ข้อความ = ข้อความทางการปัจจุบันของเกม (เงื่อนไข + รายการ "*") · ผลย่อยเรียงตามรหัส = ลำดับ "*"
//   ค่า: rec.tal (ไปป์ไลน์ส่งผลทั้งชุดก่อน/หลัง) · ข้อมูลเก่าไม่มี tal → ประกอบจาก ctx แล้วคืนฟิลด์ที่เปลี่ยน
//   จับคู่ผลก่อน ↔ หลัง ตามชนิดค่าพลัง → เห็นว่าผลย้ายแถวแต่ค่าเท่าเดิม หรือค่าเปลี่ยนจริง
// ====================================================

import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { gameLangOf } from '@/i18n/langs'
import { apiFetch } from '@/lib/staticApi'
import { KIND_STYLE, fmtValue, kindLabel } from '@/lib/updateHistory'
import type { UhKind, UhRecord, UhTalEff } from '@/lib/updateHistoryTypes'
import { ConfBadge, SourceLine } from './UhParts'

type Row = Record<string, unknown>
interface Localized { en?: string; th?: string; ko?: string; ja?: string; zh?: string }
interface TalentApi {
  hasTalent: boolean
  primary?: { triggerRate: string; condition: string; conditionL?: Localized; buffs: { triggerRate: string; effect: string; effectL?: Localized }[] }
}

const ROOT_RE = /^(ab_tlt_\d+)(?:_([a-z]))?$/
export const talentRoot = (entity: string) => ROOT_RE.exec(entity)?.[1] ?? null

const talentCache = new Map<string, Promise<TalentApi>>()
function loadTalent(id: string) {
  let p = talentCache.get(id)
  if (!p) {
    p = apiFetch(`/api/ranger/talents/${encodeURIComponent(id)}?v=3`).then(r => r.json() as Promise<TalentApi>).catch(() => ({ hasTalent: false }))
    talentCache.set(id, p)
  }
  return p
}

/** ชนิดผลของพรสวรรค์ (buffFactorType) ที่ชื่อค่าพลังทั่วไปไม่มี */
const TALENT_STAT: Record<string, [string, string]> = {
  DMG_SKILL: ['ความเสียหายทักษะ', 'Skill damage'], DMG_NORMAL: ['ความเสียหายโจมตีปกติ', 'Normal attack damage'],
  HEAL: ['ฟื้นฟู HP', 'Heal'], ALL_SKILL_COOLDOWN: ['ลดคูลดาวน์ทักษะ', 'Skill cooldown'], SKILL_IGNORE: ['ยกเลิกทักษะ', 'Skill cancel'],
  STUN_TIME: ['เวลาชะงัก', 'Stun time'], DEBUFF_TIME: ['เวลาดีบัฟ', 'Debuff time'], PASS_PHY_DEF: ['ไม่สนใจพลังป้องกันกายภาพ', 'Ignore Physical DEF'],
  PASS_MAG_DEF: ['ไม่สนใจพลังป้องกันเวท', 'Ignore Magic DEF'], SUMMON_TIME: ['เวลาอัญเชิญ', 'Summon time'], TEMP_COUNT: ['จำนวนครั้ง', 'Count'],
}

const n = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0)
const s = (v: unknown) => (typeof v === 'string' ? v : '')

interface Eff { type: string; amount: number; apply: string; sec: number }
interface Item { code: string; eff: Eff | null; known: boolean }
const sameEff = (a: Eff | null, b: Eff | null) => !!a && !!b && a.type === b.type && a.amount === b.amount && a.sec === b.sec
const effOf = (r: Row | null | undefined): Eff | null => {
  const type = s(r?.buffFactorType)
  return r && type && type !== 'NONE' ? { type, amount: n(r.buffFactor), apply: s(r.factorApplyType), sec: n(r.subBuffFactor) } : null
}
const fromTal = (l: UhTalEff[]): Item[] => l.map(e => ({ code: e.code, eff: { type: e.type, amount: n(e.amount), apply: e.apply, sec: n(e.sec) }, known: true }))

/** ข้อมูลเก่า (ไม่มี tal): ประกอบค่าหลังจาก ctx แล้วคืนฟิลด์ที่เปลี่ยน = ค่าก่อน · แถวที่ไม่มีบันทึก = ไม่รู้ค่า */
function fromRecords(root: string, recs: UhRecord[]): { A: Item[]; B: Item[] } {
  const after = new Map<string, Row | null>(), before = new Map<string, Row | null>()
  const by = new Map<string, UhRecord[]>()
  for (const r of recs) { const a = by.get(r.entity) ?? []; a.push(r); by.set(r.entity, a) }
  for (const [code, rs] of by) {
    const ins = rs.find(r => r.op === 'ins'), del = rs.find(r => r.op === 'del')
    if (ins) { after.set(code, { ...(ins.row ?? {}) }); before.set(code, null); continue }
    if (del) { before.set(code, { ...(del.row ?? {}) }); after.set(code, null); continue }
    const a: Row = { ...(rs.find(r => r.ctx)?.ctx ?? {}) }, b: Row = { ...a }
    for (const r of rs) if (r.op === 'mod' && r.field) { a[r.field] = r.after; b[r.field] = r.before }
    after.set(code, a); before.set(code, b)
  }
  const subs = (rt: Row | null | undefined, m: Map<string, Row | null>) =>
    (rt && 'subAbilities' in rt ? s(rt.subAbilities).split(',').map(x => x.trim()).filter(Boolean)
      : [...m.keys()].filter(c => c !== root && m.get(c) !== null)).sort()
  const list = (m: Map<string, Row | null>): Item[] => {
    const rt = m.get(root)
    const out: Item[] = []
    const re = effOf(rt)
    if (re) out.push({ code: root, eff: re, known: true })
    for (const c of subs(rt, m)) out.push({ code: c, eff: effOf(m.get(c)), known: m.has(c) })
    return out
  }
  return { A: list(after), B: list(before) }
}

export default function TalentCompare({ root, recs, rangerId, raw, showSource }: {
  root: string; recs: UhRecord[]; rangerId: string; raw: boolean; showSource: boolean
}) {
  const { T, lang } = useLanguage()
  const [tal, setTal] = useState<TalentApi | null>(null)
  useEffect(() => { let on = true; loadTalent(rangerId).then(d => { if (on) setTal(d) }); return () => { on = false } }, [rangerId])

  const g = gameLangOf(lang)
  const loc = (zh: string, l?: Localized) => {
    const t = (g === 'zh' ? l?.zh || zh : l?.[g]) || l?.en || l?.th || zh
    return t.replace(/\\n/g, '\n').replace(/\n+/g, g === 'th' || g === 'zh' || g === 'ja' ? '' : ' ').trim()
  }

  const view = useMemo(() => {
    const full = recs.find(r => r.tal?.before && r.tal.after)?.tal
    const { A, B } = full ? { A: fromTal(full.after!), B: fromTal(full.before!) } : fromRecords(root, recs)
    const known = A.every(x => x.known) && B.every(x => x.known)
    const key = (l: Item[]) => l.filter(x => x.eff).map(x => `${x.eff!.type}:${x.eff!.amount}:${x.eff!.sec}`).sort().join('|')
    // จับคู่ตามชนิดค่าพลัง → ไม่เจอ = ผลใหม่ · ก่อนที่เหลือ = ถูกเอาออก
    const used = new Set<number>()
    const rows = A.map(x => {
      let bi = B.findIndex((y, j) => !used.has(j) && !!y.eff && !!x.eff && y.eff.type === x.eff.type)
      if (bi < 0 && !x.eff) bi = B.findIndex((y, j) => !used.has(j) && y.code === x.code)
      if (bi >= 0) used.add(bi)
      return { a: x, b: bi >= 0 ? B[bi] : null }
    })
    const gone = B.filter((y, j) => !used.has(j) && y.eff)
    const subsA = A.map(x => x.code).filter(c => c !== root)
    const subsB = B.map(x => x.code).filter(c => c !== root)
    return { rows, gone, sameTotal: known && key(A) === key(B), subsA, subsB }
  }, [recs, root])

  const fmtEff = (e: Eff | null): string => {
    if (!e) return T('ไม่มี', 'None')
    const stat = TALENT_STAT[e.type] ? T(...TALENT_STAT[e.type]) : fmtValue('buffFactorType', e.type, lang)
    const amt = e.amount ? ` ${e.apply === 'MUL' ? '×' : '+'}${(e.amount * 100).toLocaleString(lang, { maximumFractionDigits: 2 })}%` : ''
    const sec = e.sec ? ` (${e.sec}${T(' วินาที', 's')})` : ''
    return `${stat}${amt}${sec}`
  }
  // ตำแหน่งของผลในคำอธิบาย: แถวหลัก / ข้อที่ N
  const slot = (code: string, subs: string[]) => (code === root ? T('แถวหลัก', 'main row') : T(`ข้อ ${subs.indexOf(code) + 1}`, `item ${subs.indexOf(code) + 1}`))

  const buffs = tal?.hasTalent ? tal.primary?.buffs ?? [] : []
  const cond = tal?.hasTalent && tal.primary ? loc(tal.primary.condition, tal.primary.conditionL) : ''
  const kinds = [...new Set(recs.map(r => r.kind).filter(k => k !== 'technical'))] as UhKind[]
  const conf = recs.find(r => r.conf !== 'confirmed')?.conf ?? recs[0]?.conf

  return (
    <div className="mt-2 rounded-xl bg-[#140b26] p-2.5 ring-1 ring-amber-300/20 sm:p-3">
      <div className="flex items-start gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/gacha/images/tlt1.png" alt="" className="h-9 w-9 shrink-0 object-contain sm:h-11 sm:w-11" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[15px] font-bold text-amber-200">{T('พรสวรรค์หลัก', 'Major Talent')}</span>
            {tal?.primary?.triggerRate && <span className="rounded-md bg-[#241a3d] px-1.5 text-[11.5px] leading-[20px] text-gray-200">{T('โอกาส', 'Chance')} {tal.primary.triggerRate}</span>}
            {showSource && <span className="font-mono text-[10.5px] text-gray-500">{root}</span>}
          </div>
          {cond && <p className="mt-0.5 text-[12.5px] leading-snug text-gray-200 sm:text-[13px]">{cond}</p>}
        </div>
      </div>

      <ol className="mt-2 space-y-1.5">
        {view.rows.map(({ a, b }) => {
          const bi = view.subsA.indexOf(a.code)
          const text = bi >= 0 && buffs[bi] ? loc(buffs[bi].effect, buffs[bi].effectL) : ''
          const isNew = !b
          const same = !!b && a.known && b.known && (sameEff(a.eff, b.eff) || (!a.eff && !b.eff))
          const moved = !!b && b.code !== a.code
          const tone = !a.known || same ? 'bg-[#1d1433] ring-white/10' : isNew ? 'bg-[#13243a] ring-sky-300/35' : 'bg-[#2a1f14] ring-amber-300/40'
          return (
            <li key={a.code} className={`rounded-lg px-2.5 py-2 ring-1 ${tone}`}>
              {text && <p className="flex gap-1.5 text-[12.5px] leading-snug text-gray-100 sm:text-[13px]"><span className="shrink-0 text-gray-500" aria-hidden>*</span><span className="min-w-0">{text}</span></p>}
              {/* ก่อน / หลัง — มือถือ 2 บรรทัด · จอกว้างคู่กัน */}
              <dl className={`grid grid-cols-[44px_1fr] gap-x-2 gap-y-0.5 text-[13px] sm:grid-cols-[44px_1fr_44px_1fr] ${text ? 'mt-1.5 border-t border-white/10 pt-1.5' : ''}`}>
                <dt className="text-[11.5px] leading-[19px] text-gray-400">{T('ก่อน', 'Before')}</dt>
                <dd className={`min-w-0 ${same || !a.known ? 'text-gray-200' : 'text-gray-400'}`}>
                  <span className={!same && !isNew && a.known ? 'line-through decoration-white/30' : ''}>
                    {!a.known ? T('ไม่เปลี่ยน', 'Unchanged') : isNew ? T('ไม่มี (ผลใหม่)', 'None (new effect)') : fmtEff(b!.eff)}
                  </span>
                  {moved && b && <span className="ml-1 text-[11px] text-gray-500">({slot(b.code, view.subsB)})</span>}
                </dd>
                <dt className="text-[11.5px] leading-[19px] text-gray-400">{T('หลัง', 'After')}</dt>
                <dd className={`min-w-0 font-semibold ${!a.known || same ? 'text-gray-100' : isNew ? 'text-sky-100' : 'text-amber-100'}`}>
                  {!a.known ? T('ไม่เปลี่ยน', 'Unchanged') : fmtEff(a.eff)}
                  {same && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-emerald-400/15 px-1 text-[10.5px] font-semibold text-emerald-100"><span className="material-icons-round text-[12px]" aria-hidden>check</span>{T('เท่าเดิม', 'Same')}</span>}
                  {raw && <span className="ml-1 font-mono text-[10.5px] font-normal text-gray-500">{a.code}</span>}
                </dd>
              </dl>
            </li>
          )
        })}
        {view.gone.map(x => (
          <li key={`gone-${x.code}`} className="rounded-lg bg-[#2a1420] px-2.5 py-2 text-[13px] ring-1 ring-rose-300/35">
            <span className="mr-1.5 rounded bg-rose-400/20 px-1 text-[11px] text-rose-100">{T('ถูกเอาออก', 'Removed')}</span>
            <span className="text-gray-300 line-through">{fmtEff(x.eff)}</span>
          </li>
        ))}
      </ol>

      <div className="mt-2 flex flex-wrap items-center gap-1">
        {view.sameTotal
          ? <span className="inline-flex items-center gap-1 rounded-md bg-sky-400/15 px-1.5 text-[11.5px] font-semibold leading-[20px] text-sky-100 ring-1 ring-sky-300/35">
              <span className="material-icons-round text-[13px]" aria-hidden>swap_vert</span>{T('จัดโครงสร้างใหม่ ผลเท่าเดิม — ไม่ใช่บัฟ/เนิร์ฟ', 'Restructured, same effect — not a buff/nerf')}
            </span>
          : kinds.map(k => (
            <span key={k} className={`inline-flex items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold leading-[20px] ring-1 ${KIND_STYLE[k].bg} ${KIND_STYLE[k].text} ${KIND_STYLE[k].ring}`}>
              <span className="material-icons-round text-[13px]" aria-hidden>{KIND_STYLE[k].icon}</span>{kindLabel(k)}
            </span>
          ))}
        {conf && <ConfBadge conf={conf} />}
        <span className="text-[11px] text-gray-500">{T('ข้อความ = ข้อความปัจจุบันในเกม', 'Text = current in-game text')}</span>
      </div>
      {showSource && recs[0] && <SourceLine rec={recs[0]} />}
    </div>
  )
}
