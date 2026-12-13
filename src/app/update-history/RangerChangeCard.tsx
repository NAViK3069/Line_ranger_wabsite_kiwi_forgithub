'use client'

// ====================================================
// การ์ดการเปลี่ยนแปลงต่อเรนเจอร์ (ในอัปเดตหนึ่งชุด)
//   หัว: รูป · ชื่อ · รหัส · ดาว · ธาตุ · สาย · ร่าง · ป้ายรวม (ผสม = บัฟ+เนิร์ฟพร้อมกัน) · วันที่ · ลิงก์หน้าเรนเจอร์
//   เนื้อ: ค่าสถานะก่อน→หลัง (ผลต่าง/% /แถบ) · เทียบสกิลทีละสกิล (เฉพาะที่เปลี่ยน + ปุ่มดูทั้งหมด) · รายการอื่น
// ====================================================

import { useMemo, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import type { UhRangerKind, UhRecord } from '@/lib/updateHistoryTypes'
import { KIND_STYLE, evoOf, fieldLabel, fmtDate, fmtValue, skillIcon } from '@/lib/updateHistory'
import { ConfBadge, Img, KindBadge, RangerFace, RecordRow, SourceLine, ValueChange, gameText, isSubList, useEntityName } from './UhParts'
import { useBookRow, isGuardian, guardianStar, useTRanger } from './RangerTile'
import { useRangerPopup } from './RangerPopup'
import SkillEffectDiff, { EFFECT_FIELDS, hasEffectCtx } from './SkillEffectDiff'
import TalentCompare, { talentRoot } from './TalentCompare'
export { loadBook, useBookRow } from './RangerTile'

const EVO_LABEL: Record<string, { th: string; en: string; cls: string }> = {
  normal: { th: 'ปกติ', en: 'Normal', cls: 'text-yellow-200 bg-yellow-500/15 ring-yellow-400/30' },
  ultra: { th: 'อัลตร้า', en: 'Ultra', cls: 'text-cyan-200 bg-cyan-500/15 ring-cyan-400/30' },
  hyper: { th: 'ไฮเปอร์', en: 'Hyper', cls: 'text-pink-200 bg-pink-500/15 ring-pink-400/30' },
}

export function RangerHeader({ id, kind, date, extra, open: isOpen }: { id: string; kind: UhRangerKind; date?: number; extra?: React.ReactNode; open?: boolean }) {
  const { T, lang } = useLanguage()
  const tRanger = useTRanger()
  const popup = useRangerPopup()
  const book = useBookRow(id)
  const guard = isGuardian(id)
  const evo = guard ? null : (book?.evolution as keyof typeof EVO_LABEL | null) ?? evoOf(id)
  return (
    <div className="flex items-start gap-2.5 sm:items-center sm:gap-3">
      <RangerFace id={id} size={52} kind={kind} />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-[15px] leading-snug text-white break-words sm:text-[16.5px]">{tRanger(id, id)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-gray-400">
          <KindBadge kind={kind} small />
          {guard && <span className="rounded px-1.5 leading-[19px] ring-1 bg-amber-400/10 text-amber-200 ring-amber-300/30">{T('ผู้พิทักษ์', 'Guardian')} ★{guardianStar(id)}</span>}
          {evo && EVO_LABEL[evo] && <span className={`rounded px-1.5 leading-[19px] ring-1 ${EVO_LABEL[evo].cls}`}>{T(EVO_LABEL[evo].th, EVO_LABEL[evo].en)}</span>}
          {date && <span>{fmtDate(date, lang)}</span>}
          {extra}
        </div>
      </div>
      {book !== null && !guard && popup && (
        <button type="button" onClick={ev => { ev.stopPropagation(); popup(id) }}
          className="shrink-0 inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg bg-[#261b44] text-[13px] sm:w-auto sm:px-2.5 text-gray-200 ring-1 ring-white/10 hover:bg-white/[0.12]"
          title={T('ดูรายละเอียดเรนเจอร์', 'Ranger details')}>
          <span className="material-icons-round text-[17px]" aria-hidden>person_search</span><span className="hidden sm:inline">{T('รายละเอียด', 'Details')}</span>
        </button>
      )}
      {isOpen !== undefined && (
        <span className="material-icons-round shrink-0 text-[24px] text-gray-400 transition-transform duration-300" style={{ transform: isOpen ? 'rotate(180deg)' : undefined }} aria-hidden>expand_more</span>
      )}
    </div>
  )
}

export function RangerChangeCard({ id, recs, all, date, raw, showSource, kind }: {
  id: string; recs: UhRecord[]; all?: UhRecord[]; date: number; raw: boolean; showSource: boolean; kind: UhRangerKind
}) {
  const book = useBookRow(id)
  const stats = recs.filter(r => (r.table === 'unit' || r.table === 'unit_reinforce_rate') && r.op === 'mod')
  const skills = useMemo(() => {
    const m = new Map<string, UhRecord[]>()
    for (const r of recs) if (r.table === 'skill' && r.op === 'mod') { const a = m.get(r.entity) ?? []; a.push(r); m.set(r.entity, a) }
    return m
  }, [recs])
  // พรสวรรค์หลัก: ทุกบันทึกของ ab_tlt_N + ผลย่อย ในอัปเดตนี้ (รวมที่ถูกซ่อน) → เทียบทั้งชุดแบบในเกม
  const talents = useMemo(() => {
    const roots = new Set<string>()
    for (const r of recs) if (r.table === 'ability') { const t = talentRoot(r.entity); if (t) roots.add(t) }
    return [...roots].sort().map(t => ({ root: t, recs: (all ?? recs).filter(r => r.table === 'ability' && talentRoot(r.entity) === t) }))
  }, [recs, all])
  const rest = recs.filter(r => !stats.includes(r) && !(r.table === 'skill' && r.op === 'mod') && !(r.table === 'ability' && talentRoot(r.entity)))
  const s = KIND_STYLE[kind]
  const { T } = useLanguage()
  const [open, setOpen] = useState(false)
  const toggle = () => setOpen(o => !o)
  return (
    <section className={`uh-rc relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#251a44] to-[#1a1030] ring-1 ${s.ring}`}>
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl opacity-25" style={{ background: s.hex }} />
      <div role="button" tabIndex={0} aria-expanded={open} onClick={toggle}
        onKeyDown={ev => { if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); toggle() } }}
        className="relative cursor-pointer rounded-2xl p-3 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/60">
        <RangerHeader id={id} kind={kind} date={date} open={open}
          extra={<span className="text-gray-400">· {T(`${recs.length} รายการ`, `${recs.length} changes`)}</span>} />
      </div>
      {open && <div className="relative px-3 pb-3">
      {stats.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-xl bg-[#140c27] p-3 ring-1 ring-white/[0.06]">
          {stats.map(r => (
            <div key={r.id}>
              <ValueChange rec={r} field={r.field!} before={r.before} after={r.after} kind={r.kind} raw={raw} />
              <div className="mt-0.5 flex items-center gap-1"><ConfBadge conf={r.conf} /></div>
              {showSource && <SourceLine rec={r} />}
            </div>
          ))}
        </div>
      )}
      {[...skills.entries()].map(([code, rs]) => <SkillCompare key={code} code={code} recs={rs} raw={raw} showSource={showSource} grade={book?.grade ?? null} />)}
      {talents.map(t => <TalentCompare key={t.root} root={t.root} recs={t.recs} rangerId={id} raw={raw} showSource={showSource} />)}
      {rest.length > 0 && <ul className="mt-2 space-y-2">{rest.map(r => <RecordRow key={r.id} rec={r} raw={raw} showSource={showSource} showRangers={r.rangers.length > 1} />)}</ul>}
      </div>}
    </section>
  )
}

const SKILL_ORDER = ['factor', 'probability', 'subFactor', 'buffFactor', 'range', 'targetType', 'skillType', 'factorType', 'factorApplyType',
  'subFactorType', 'subFactorApplyType', 'buffFactorType', 'preSuccessProbability', 'skillDelayTime', 'skillProbCnt', 'timeSkillProb',
  'timeSkillCnt', 'timeSkillDelay', 'affectEventStage', 'affectGuardian', 'affectColossus']

/** เทียบสกิล: ค่าที่เปลี่ยน (ค่าเริ่มต้น) + "ดูค่าทั้งหมด" = ค่าบริบทของสกิลที่ไม่เปลี่ยน (เท่าที่ไฟล์บันทึกไว้) */
export function SkillCompare({ code, recs, raw, showSource, grade = null }: { code: string; recs: UhRecord[]; raw: boolean; showSource: boolean; grade?: number | null }) {
  const { T, lang, tSkillDesc } = useLanguage()
  const [full, setFull] = useState(false)
  const name = useEntityName()(recs[0])
  const ctx = (recs[0].ctx ?? {}) as Record<string, unknown>
  const parent = ctx.parent as string | undefined
  const icon = skillIcon(ctx.iconResourcePath, parent ?? code)
  const desc = tSkillDesc(parent ?? code, '')
  const sorted = [...recs].sort((a, b) => (SKILL_ORDER.indexOf(a.field!) + 99) % 99 - (SKILL_ORDER.indexOf(b.field!) + 99) % 99)
  const shared = recs[0].rangers
  const changed = new Set(recs.map(r => r.field))
  const ctxRows = Object.entries(ctx).filter(([k]) => !changed.has(k) && k !== 'parent' && k !== 'iconResourcePath' && k !== 'nameCode')
  return (
    <div className="mt-3 rounded-xl bg-[#140c27] p-2.5 ring-1 ring-yellow-300/15">
      <div className="flex items-start gap-2.5">
        <span className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/40 ring-1 ring-yellow-300/30">
          <Img src={icon} className="h-full w-full object-contain" fallback={<span className="material-icons-round text-[20px] text-yellow-300/70">bolt</span>} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-[15px] leading-snug text-yellow-50">{name}</span>
            {showSource && <span className="font-mono text-[10.5px] text-gray-500">{code}</span>}
          </div>
          {desc && <SkillDesc text={desc} part="lead" />}
          {shared.length > 1 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-gray-400">
              <span className="material-icons-round text-[15px]" aria-hidden>share</span>{T(`สกิลนี้ใช้ร่วมกัน ${shared.length} ร่าง`, `Shared by ${shared.length} forms`)}
              {shared.slice(0, 8).map(g => <RangerFace key={g} id={g} size={32} />)}
            </p>
          )}
        </div>
      </div>
      {desc && <SkillDesc text={desc} part="bullets" />}
      {hasEffectCtx(recs[0]) && (
        <div className="mt-2.5">
          <SkillEffectDiff recs={recs} grade={grade}
            extra={<ConfBadge conf={recs.find(r => r.conf !== 'confirmed')?.conf ?? recs[0].conf} />} />
          {showSource && recs.filter(r => EFFECT_FIELDS.has(r.field!)).map(r => <SourceLine key={r.id} rec={r} />)}
        </div>
      )}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {sorted.filter(r => !hasEffectCtx(r) || !EFFECT_FIELDS.has(r.field!)).map(r => (
          <div key={r.id} className={`rounded-lg bg-[#1f1538] p-2 ring-1 ring-white/[0.06] ${isSubList(r) && !raw ? 'sm:col-span-2' : ''}`}>
            <ValueChange rec={r} field={r.field!} before={r.before} after={r.after} kind={r.kind} raw={raw} />
            <div className="mt-1 flex flex-wrap items-center gap-1"><KindBadge kind={r.kind} small /><ConfBadge conf={r.conf} /></div>
            {showSource && <SourceLine rec={r} />}
          </div>
        ))}
      </div>
      {ctxRows.length > 0 && (
        <>
          <button onClick={() => setFull(v => !v)} className="mt-2 inline-flex items-center gap-1 text-[13px] text-sky-200 hover:text-sky-100">
            <span className="material-icons-round text-[16px]" aria-hidden>{full ? 'expand_less' : 'table_rows'}</span>
            {full ? T('ซ่อนค่าทั้งหมด', 'Hide full comparison') : T('ดูค่าทั้งหมด', 'Show full comparison')}
          </button>
          {full && (
            <table className="mt-1 w-full text-[13px]">
              <tbody>
                {ctxRows.map(([k, v]) => (
                  <tr key={k} className="border-t border-white/5">
                    <td className="py-1 pr-2 text-gray-400">{fieldLabel(k, raw)}</td>
                    <td className="py-1 text-gray-200">{fmtValue(k, v, lang, Object.fromEntries(ctxRows))}</td>
                    <td className="py-1 pl-2 text-right text-[10.5px] text-gray-500">{T('ไม่เปลี่ยน', 'unchanged')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  )
}

/** คำอธิบายสกิลแบบหน้ารายละเอียดเรนเจอร์: ประโยคนำ → เส้นคั่น → หัวข้อ "*" ทีละบรรทัด */
/** คำอธิบายสกิล: part="lead" = บรรทัดแรก (ข้างไอคอน) · part="bullets" = ข้อย่อย * เป็นกล่องแยกเต็มความกว้างใต้หัวการ์ด */
function SkillDesc({ text, part }: { text: string; part: 'lead' | 'bullets' }) {
  const norm = text.replace(/\\n/g, '\n')
  const [lead, ...items] = norm.split(/\s*\*\s*/).map(x => x.replace(/\s+/g, ' ').trim())
  const bullets = items.filter(Boolean)
  if (part === 'lead') return lead ? <p className="mt-1 text-[12.5px] leading-snug text-gray-300 sm:text-[13px]">{gameText(lead)}</p> : null
  if (!bullets.length) return null
  return (
    <ul className="mt-2.5 space-y-1 rounded-lg bg-[#1c1236] px-3 py-2 text-[12.5px] leading-snug text-gray-300 ring-1 ring-white/[0.07] sm:text-[13px]">
      {bullets.map((b, i) => (
        <li key={i} className="flex gap-1.5"><span className="shrink-0 text-yellow-300/70" aria-hidden>•</span><span className="min-w-0">{gameText(b)}</span></li>
      ))}
    </ul>
  )
}
