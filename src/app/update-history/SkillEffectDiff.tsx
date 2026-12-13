'use client'

/**
 * ผลของสกิลก่อน → หลัง แบบตารางรายละเอียดทักษะของหน้าเรนเจอร์
 *   เอฟเฟกต์ · ค่าสัมประสิทธิ์ (ATK × 300% / +30% …) · ระยะเวลา · ระยะ · โอกาสใช้ · สเตจอีเวนต์ / ผู้พิทักษ์ / ไซส์ยักษ์
 *   ค่าทั้งแถวมาจาก ctx (ค่าหลังเปลี่ยน) · ก่อนเปลี่ยน = ctx แทนช่องที่เปลี่ยนด้วยค่าเดิม
 *   ช่องที่เปลี่ยนเน้นสีตามชนิด (บัฟ/เนิร์ฟ) · ไม่มีข้อมูลพอ (ข้อมูลเก่า) → คืน null ให้ใช้แบบเดิม
 */
import type { ReactNode } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { resolveFactor, skillEffectLabel } from '@/lib/skillDetail'
import type { SkillGame } from '@/lib/rangerGameCalc'
import { KIND_STYLE, kindLabel } from '@/lib/updateHistory'
import type { UhRangerKind, UhRecord } from '@/lib/updateHistoryTypes'

type Row = Record<string, unknown>
/** ฟิลด์ที่ตารางนี้แสดงแล้ว — ที่เหลือ (เช่น เวลารอ, ข้อความ) ยังใช้กล่องค่าเดิม */
export const EFFECT_FIELDS = new Set(['skillType', 'buffFactorType', 'factor', 'factorType', 'factorApplyType', 'buffFactor', 'subFactor',
  'subFactorType', 'subFactorApplyType', 'range', 'probability', 'affectEventStage', 'affectGuardian', 'affectColossus', 'targetType'])

const n = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0)
const s = (v: unknown) => (typeof v === 'string' ? v : '')
const num = (v: number) => `${+v.toFixed(2)}`
const pct = (v: number) => `${+(v * 100).toFixed(1)}%`
const FLAT = new Set(['NORMAL_DEF', 'SPECIAL_DEF'])
const CHANCE_COUNT = new Set(['BUBBLE', 'FEAR', 'SKILL_RESET'])
const COUNT_TYPES = new Set(['TEMPT', 'SUMMON_ENEMY', 'BUBBLE', 'FEAR', 'SKILL_RESET', 'SUMMON'])

/** ค่าตามชนิด — GRADE ใช้ดาวของเรนเจอร์ (ไม่รู้ = แสดงสูตร) · LEVEL แสดงสูตร (ขึ้นกับเลเวล) */
function factorText(type: string, apply: string, f: number, grade: number | null, T: (a: string, b: string) => string): { v: number | null; text: string } {
  if (type === 'LEVEL') {
    const op = apply === 'ADD' ? '+' : apply === 'DIV' ? '÷' : '×'
    return { v: null, text: `${T('เลเวล', 'Lv')} ${op} ${num(f)}` }
  }
  if (type === 'GRADE' && grade == null) {
    const op = apply === 'SUB' ? '−' : apply === 'MUL' ? '×' : '+'
    return { v: null, text: `★ ${op} ${num(f)}` }
  }
  const v = resolveFactor(type, apply, f, grade ?? 0, 0)
  return { v, text: v == null ? '' : num(v) }
}

function effectValue(r: Row, grade: number | null, T: (a: string, b: string) => string): string {
  const type = s(r.factorType), st = s(r.skillType), bf = s(r.buffFactorType), f = n(r.factor)
  if (type === 'ATTACK') return `ATK × ${pct(f)}`
  if (type === 'HP') return `HP × ${pct(f)}`
  const parts: string[] = []
  const { v, text } = factorText(type, s(r.factorApplyType), f, grade, T)
  if (CHANCE_COUNT.has(st) && f > 0) parts.push(T(`โอกาส ${pct(f)}`, `${pct(f)} chance`))
  else if (st === 'BUFF' || st === 'DEBUFF') {
    if (v == null) parts.push(text)
    else if (bf === 'CHANGE_SPLASH') parts.push(T(`รัศมี ${num(v)}`, `radius ${num(v)}`))
    else {
      const sv = st === 'BUFF' ? v : -v
      parts.push(`${sv >= 0 ? '+' : '−'}${FLAT.has(bf) ? num(Math.abs(v)) : pct(Math.abs(v))}`)
    }
  } else if (v == null && text) parts.push(text)
  else if (v) parts.push(num(v))
  if (COUNT_TYPES.has(st) && n(r.buffFactor) > 0) parts.push(T(`สูงสุด ${num(n(r.buffFactor))} ตัว`, `max ${num(n(r.buffFactor))}`))
  return parts.join(' · ') || '–'
}

function duration(r: Row, grade: number | null, T: (a: string, b: string) => string): string {
  const t = s(r.subFactorType)
  if (!t || t === 'NONE') return '–'
  const { v, text } = factorText(t, s(r.subFactorApplyType), n(r.subFactor), grade, T)
  if (v == null) return text ? T(`${text} วินาที`, `${text}s`) : '–'
  return v > 0 ? T(`${num(v)} วินาที`, `${num(v)}s`) : '–'
}

const label = (r: Row) => {
  const st = s(r.skillType)
  if (!st || st === 'NONE') return '–'
  const l = skillEffectLabel({ skillType: st, buffFactorType: s(r.buffFactorType) || 'NONE' } as SkillGame, '')
  return l.replace(/\s*NONE\s*/g, ' ').trim() || st
}

const YesNo = ({ v, T }: { v: boolean; T: (a: string, b: string) => string }) => (
  <span className={`inline-flex items-center gap-0.5 ${v ? 'text-emerald-200' : 'text-rose-300'}`}>
    <span className="material-icons-round text-[16px]" aria-hidden>{v ? 'check' : 'close'}</span>{v ? T('ใช่', 'Yes') : T('ไม่', 'No')}
  </span>
)

/** recs = การเปลี่ยนแปลงของสกิล (หรือสกิลย่อย) ตัวเดียวกันในอัปเดตเดียว */
export default function SkillEffectDiff({ recs, grade = null, extra }: { recs: UhRecord[]; grade?: number | null; extra?: ReactNode }) {
  const { T } = useLanguage()
  const ctx = (recs[0]?.ctx ?? {}) as Row
  // ข้อมูลเก่าที่ ctx ไม่มีตัวเลข → ใช้แบบเดิม
  if (!recs[0] || !hasEffectCtx(recs[0])) return null
  const after: Row = { ...ctx }, before: Row = { ...ctx }
  const kindOf: Record<string, UhRangerKind> = {}
  for (const r of recs) {
    if (r.op !== 'mod' || !r.field) continue
    after[r.field] = r.after
    before[r.field] = r.before
    kindOf[r.field] = r.kind
  }
  const changed = (...f: string[]) => f.find(x => x in kindOf)
  const real = new Set<UhRangerKind>()   // ชนิดของช่องที่ค่าจริงเปลี่ยน (ไม่ใช่แค่สูตรเปลี่ยน)
  let formulaOnly = false
  const cell = (title: string, fields: string[], fmt: (r: Row) => ReactNode, _wide = false, formula?: (r: Row) => string) => {
    const c = changed(...fields)
    const b = fmt(before), a = fmt(after)
    const same = !c || (typeof a === 'string' && a === b)
    const st = c ? KIND_STYLE[kindOf[c]] : null
    if (c && !same) real.add(kindOf[c])
    // ฟิลด์เปลี่ยนแต่ค่าจริงเท่าเดิม (เช่น สูตรตามดาว ★ − 4.7 → ค่าคงที่ 1.3 ของเรนเจอร์ ★6)
    const fOld = c && same && formula ? formula(before) : ''
    if (fOld) formulaOnly = true
    return (
      <div key={title} className={`min-w-0 rounded-lg px-2 py-1.5 ring-1 sm:px-2.5 sm:py-2 ${same ? 'bg-[#1f1538] ring-white/[0.07]' : `${st!.bg} ${st!.ring}`}`}>
        <p className="truncate text-[11px] text-gray-400 sm:text-[11.5px]">{title}</p>
        {same
          ? <>
            <p className="break-words text-[13.5px] font-semibold text-gray-100 sm:text-[14px]">{a}</p>
            {fOld && <p className="text-[11.5px] text-sky-200/80">{T(`เดิมคิดจากสูตร ${fOld} — ค่าจริงเท่าเดิม`, `Was formula ${fOld} — same actual value`)}</p>}
          </>
          : (
            <p className="flex flex-wrap items-center gap-x-1.5 text-[13.5px] font-semibold sm:text-[14px]">
              <span className="text-gray-400 line-through decoration-white/30">{b}</span>
              <span className="material-icons-round text-[15px] text-gray-500" aria-hidden>arrow_forward</span>
              <span className={st!.text}>{a}</span>
            </p>
          )}
      </div>
    )
  }
  const main = !('parent' in ctx)
  const rawF = (t: string, ap: string, f: unknown) => (t === 'GRADE' || t === 'LEVEL' ? factorText(t, ap, n(f), null, T).text : '')
  // ① ผลหลัก: เอฟเฟกต์ + ค่าสัมประสิทธิ์ (มือถือเรียงลง · จอกว้างคู่กัน)
  const primary = [
    cell(T('เอฟเฟกต์ทักษะ', 'Skill effect'), ['skillType', 'buffFactorType'], label),
    cell(T('ค่าสัมประสิทธิ์', 'Coefficient'), ['factor', 'factorType', 'factorApplyType', 'buffFactor'], r => effectValue(r, grade, T), false,
      r => rawF(s(r.factorType), s(r.factorApplyType), r.factor)),
  ]
  // ② ค่าประกอบ: ระยะเวลา · ระยะ · โอกาสใช้ (ช่องเล็ก แถวเดียวทุกจอ)
  const secondary = [
    cell(T('ระยะเวลา', 'Duration'), ['subFactor', 'subFactorType', 'subFactorApplyType'], r => duration(r, grade, T), false,
      r => rawF(s(r.subFactorType), s(r.subFactorApplyType), r.subFactor)),
    cell(T('ระยะ', 'Range'), ['range'], r => (n(r.range) ? num(n(r.range)) : '–')),
    ...((main || 'probability' in kindOf) ? [cell(T('อัตราการใช้สกิล', 'Skill chance'), ['probability'], r => (r.probability == null ? '–' : pct(n(r.probability))))] : []),
  ]
  // ③ มีผลกับ: ชิปเล็ก (เปลี่ยน = สีตามชนิด)
  const affects = (['affectEventStage', 'affectGuardian', 'affectColossus'] as const).map(f => {
    const name = f === 'affectEventStage' ? T('สเตจอีเวนต์', 'Event stage') : f === 'affectGuardian' ? T('ผู้พิทักษ์', 'Guardian') : T('ไซส์ยักษ์', 'Colossus')
    const val = (r: Row) => (f === 'affectColossus' ? r[f] !== 0 : !!r[f])
    const ch = f in kindOf && val(before) !== val(after)
    if (ch) real.add(kindOf[f])
    const st = ch ? KIND_STYLE[kindOf[f]] : null
    return (
      <span key={f} className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12.5px] ring-1 ${st ? `${st.bg} ${st.ring} ${st.text} font-semibold` : 'bg-[#1f1538] ring-white/[0.08] text-gray-300'}`}>
        {name}
        {ch && <><YesNo v={val(before)} T={T} /><span className="material-icons-round text-[14px] text-gray-500" aria-hidden>arrow_forward</span></>}
        <YesNo v={val(after)} T={T} />
      </span>
    )
  })
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">{primary}</div>
      <div className={`grid gap-1.5 ${secondary.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>{secondary}</div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11.5px] text-gray-400">{T('มีผลกับ', 'Applies to')}</span>
        {affects}
      </div>
      {/* ป้ายตามค่าจริง — ฟิลด์ดิบบอกเนิร์ฟ แต่ค่าจริงเท่าเดิม = ไม่ใช่เนิร์ฟ */}
      <div className="flex flex-wrap items-center gap-1 pt-0.5">
        {[...real].map(k => (
          <span key={k} className={`inline-flex items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold leading-[20px] ring-1 ${KIND_STYLE[k].bg} ${KIND_STYLE[k].text} ${KIND_STYLE[k].ring}`}>
            <span className="material-icons-round text-[13px]" aria-hidden>{KIND_STYLE[k].icon}</span>{kindLabel(k)}
          </span>
        ))}
        {!real.size && formulaOnly && (
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-400/10 px-1.5 text-[11.5px] font-semibold leading-[20px] text-sky-100 ring-1 ring-sky-300/30">
            <span className="material-icons-round text-[13px]" aria-hidden>functions</span>{T('เปลี่ยนสูตร ค่าเท่าเดิม', 'Formula changed, same value')}
          </span>
        )}
        {extra}
      </div>
    </div>
  )
}

/** สรุปแถวสกิลหนึ่งแถว (ใช้กับรหัสในรายการสกิลย่อย): เอฟเฟกต์ · ค่าสัมประสิทธิ์ · ระยะเวลา · ระยะ · โอกาส */
export function skillRowFacts(r: Row, T: (a: string, b: string) => string): { label: string; facts: [string, string][] } {
  const facts: [string, string][] = [[T('ค่าสัมประสิทธิ์', 'Coefficient'), effectValue(r, null, T)], [T('ระยะเวลา', 'Duration'), duration(r, null, T)]]
  if (n(r.range)) facts.push([T('ระยะ', 'Range'), num(n(r.range))])
  if (n(r.probability) && n(r.probability) < 1) facts.push([T('โอกาส', 'Chance'), pct(n(r.probability))])
  return { label: label(r), facts: facts.filter(([, v]) => v && v !== '–') }
}

/** ctx ของรายการมีตัวเลขพอให้แสดงแบบตารางไหม (ข้อมูลเก่าไม่มี) */
export const hasEffectCtx = (rec: UhRecord) => {
  const c = (rec.ctx ?? {}) as Row
  return rec.table === 'skill' && ('factor' in c || 'subFactor' in c || 'range' in c)
}
