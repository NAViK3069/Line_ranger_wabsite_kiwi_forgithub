'use client'

// ====================================================
// ชิ้นส่วนของหน้า Update History — ป้ายชนิด/ความมั่นใจ · รูปเรนเจอร์ · ค่าก่อน→หลัง · เทียบสกิล · รายการหนึ่งแถว
// ใช้ทั้งในหน้า /update-history และแท็บประวัติในป๊อปอัปเรนเจอร์ (src/components/UpdateHistoryTab.tsx)
// ====================================================

import PlanetStill from '../exp-calculator/PlanetStill'
import { useEffect, useState, type ReactNode } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { apiFetch, LERICO_ORIGIN } from '@/lib/staticApi'
import { TALENT_STAT, abilityEffectText, abilityFieldMeaning, skillEffectLabel, statLabel } from '@/lib/skillDetail'
import type { AbilityGame } from '@/lib/rangerGameCalc'
import type { SkillGame } from '@/lib/rangerGameCalc'
import { RangerTile, RoundFace, isGuardian, useBookRow, useTRanger } from './RangerTile'
import SkillEffectDiff, { EFFECT_FIELDS, hasEffectCtx, skillRowFacts } from './SkillEffectDiff'
import ImageLightbox from './ImageLightbox'
import SoundPopup, { isSoundRec, soundInfo } from './SoundPopup'
import { useGearPopup, useRangerPopup } from './RangerPopup'
import type { UhRangerKind, UhRecord } from '@/lib/updateHistoryTypes'
import {
  BOOL_FIELDS, CONF_STYLE, ELEMENT_FIELD, ELEMENT_IMG, KIND_STYLE, TYPE_IMG, abilityIcon, catLabel, catOf, fieldLabel, fmtDateTime, fmtDelta,
  ABILITY_REF_FIELD, SKILL_REF_FIELD, abilityBase, isRangerList, loadRefAlias, resUrl, statImg, findInDesc, fmtNum, loadSkillRefIcons, fmtValue, gearIcon, kindLabel, loadGameText, numDelta, rangerThumb, skillIcon, starImg, type UhGameText,
} from '@/lib/updateHistory'

/** ชื่อ/คำอธิบายในเกม (text/<ภาษา>.json ของประวัติ) — ทุกภาษารวมอังกฤษ */
export function useGameText(): UhGameText | null {
  const { lang } = useLanguage()
  const [m, setM] = useState<{ lang: string; t: UhGameText } | null>(null)
  useEffect(() => {
    let alive = true
    loadGameText(lang).then(t => { if (alive) setM({ lang, t }) })
    return () => { alive = false }
  }, [lang])
  return m?.lang === lang ? m.t : null
}
/** คำอธิบายเต็มในเกม + ไฮไลต์ตัวเลขที่เพิ่งเปลี่ยน */
function DescText({ desc, values }: { desc: string; values: unknown[] }) {
  const nums = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).map(String)
  const re = nums.length ? new RegExp(`((?<![\\d.,])(?:${nums.map(n => n.replace('.', '\\.')).join('|')})(?![\\d]|[.,]\\d)\\s*(?:วินาที|seconds?|secs?|秒|초|detik|%))`, 'g') : null
  const mark = (t: string) => (re ? t.split(re).map((part, i) => (i % 2 ? <b key={i} className="font-bold text-amber-200">{part}</b> : part)) : t)
  // บรรทัดแรก = คำอธิบายหลัก · ข้อที่ขึ้นต้นด้วย * หรือ • หรือขึ้นบรรทัดใหม่ = ข้อย่อย
  const parts = gameText(desc).split(/\s*(?:\n|\*|•)\s*/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const [lead, ...items] = parts
  return (
    <div className="mt-2.5 rounded-lg bg-[#1c1236] px-3 py-2.5 text-[13px] leading-relaxed text-gray-300 ring-1 ring-white/[0.06]">
      {lead && <p>{mark(lead)}</p>}
      {items.length > 0 && (
        <ul className={`space-y-1 ${lead ? 'mt-2 border-t border-white/[0.08] pt-2' : ''}`}>
          {items.map((b, i) => (
            <li key={i} className="flex gap-2"><span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-sky-300/70" aria-hidden /><span className="min-w-0">{mark(b)}</span></li>
          ))}
        </ul>
      )}
    </div>
  )
}
const textOf = (gt: UhGameText | null, rec: UhRecord) => {
  if (!gt) return undefined
  const cx = ({ ...(rec.row ?? {}), ...(rec.ctx ?? {}) }) as Record<string, unknown>
  const nc = typeof cx.nameCode === 'string' ? cx.nameCode.replace(/_nm$/, '') : ''
  const par = typeof cx.parent === 'string' ? cx.parent : ''
  const dc = typeof cx.descCode === 'string' ? cx.descCode : ''
  const all = [rec.entity, nc, par, dc, abilityBase(rec.entity)].filter(Boolean).map(c => gt[c]).filter(Boolean)
  // ชื่อจากตัวแรกที่มี · คำอธิบายจากตัวแรกที่มีคำอธิบาย (ผลย่อยใช้คำอธิบายของสกิลหลัก)
  return all.length ? { n: all.find(x => x.n)?.n, d: all.find(x => x.d)?.d } : undefined
}

/** ค่าที่เป็นรหัสสกิล/ความสามารถ/ชุดความสามารถ → ไอคอน + ชื่อในเกม (ไม่มีชื่อในเกม = รหัส) */
type RefKind = 'skill' | 'ability'
type RefData = { icons: Record<string, string>; alias: Record<string, string> }
let refData: RefData | null = null
let refPromise: Promise<RefData> | null = null
function useRefData() {
  const [d, setD] = useState(refData)
  useEffect(() => {
    if (d) return
    const p = (refPromise ??= Promise.all([loadSkillRefIcons(), loadRefAlias()]).then(([icons, alias]) => (refData = { icons, alias })))
    let a = true
    p.then(x => { if (a) setD(x) })
    return () => { a = false }
  }, [d])
  return d
}
function useRefName() {
  const { tSkill, tAbility } = useLanguage()
  const gt = useGameText()
  const d = useRefData()
  return (code: string, kind: RefKind) => {
    const c = d?.alias[code] ?? code
    return (kind === 'skill' ? tSkill(c, '') : tAbility(c, '')) || gt?.[c]?.n || gt?.[abilityBase(c)]?.n || code
  }
}
function CodeRef({ code, kind, strong }: { code: string; kind: RefKind; strong?: boolean }) {
  const d = useRefData()
  const name = useRefName()(code, kind)
  const c = d?.alias[code] ?? code
  const src = d ? (d.icons[c] ? resUrl(d.icons[c]) : kind === 'skill' ? skillIcon(undefined, c) : abilityIcon(undefined, c)) : null
  const box = 'h-8 w-8 shrink-0 rounded-md bg-black/40 ring-1 ring-white/10'
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${strong ? 'font-bold' : ''}`}>
      {d ? <Img key={src ?? c} src={src} alt="" className={`${box} object-contain`}
        fallback={<span className={`${box} inline-flex items-center justify-center`}><span className="material-icons-round text-[16px] text-gray-500" aria-hidden>{kind === 'skill' ? 'bolt' : 'auto_fix_high'}</span></span>} />
        : <span className={box} aria-hidden />}
      <span className="min-w-0 break-words">{name}</span>
    </span>
  )
}

/** รหัสสกิลเปลี่ยนแต่ชื่อในเกมเหมือนเดิม → บอกให้รู้ (ไม่อย่างนั้นดูเหมือนไม่มีอะไรเปลี่ยน) */
function SameNameNote({ a, b, kind }: { a: string; b: string; kind: RefKind }) {
  const { T } = useLanguage()
  const n = useRefName()
  if (n(a, kind) !== n(b, kind)) return null
  return <p className="mt-0.5 text-[11.5px] text-gray-500">{kind === 'skill'
    ? T('ชื่อสกิลเดิม แต่เปลี่ยนไปใช้ข้อมูลสกิลชุดใหม่', 'Same skill name, now uses a new skill entry')
    : T('ชื่อเดิม แต่เปลี่ยนไปใช้ข้อมูลความสามารถชุดใหม่', 'Same name, now uses a new ability entry')}</p>
}

/** รายชื่อเรนเจอร์ (u1450e-sg,…) → รูปเรนเจอร์ที่เพิ่ม / ที่ออก */
function RangerListChange({ label, before, after }: { label: ReactNode; before: unknown; after: unknown }) {
  const { T } = useLanguage()
  const list = (v: unknown) => (typeof v === 'string' ? v.split(',').map(x => x.trim()).filter(Boolean) : [])
  const b = list(before), a = list(after)
  const add = a.filter(x => !b.includes(x)), del = b.filter(x => !a.includes(x))
  const row = (ids: string[], t: string, cls: string, icon: string) => ids.length > 0 && (
    <div className="mt-1.5">
      <p className={`flex items-center gap-1 text-[12px] font-semibold ${cls}`}><span className="material-icons-round text-[15px]" aria-hidden>{icon}</span>{t} {ids.length}</p>
      <div className="mt-1 flex flex-wrap gap-1">{ids.map(id => <RangerFace key={id} id={id} size={40} />)}</div>
    </div>
  )
  return (
    <div className="min-w-0">
      {label}
      <p className="text-[15px] tabular-nums text-gray-300">{T(`${b.length} ตัว`, `${b.length}`)} <span className="material-icons-round align-middle text-[15px] text-gray-500" aria-hidden>arrow_forward</span> <b className="text-white">{T(`${a.length} ตัว`, `${a.length}`)}</b></p>
      {row(add, T('เพิ่มเข้ากลุ่ม', 'Added'), 'text-emerald-300', 'add_circle')}
      {row(del, T('ออกจากกลุ่ม', 'Removed'), 'text-rose-300', 'remove_circle')}
    </div>
  )
}

/** แถวความสามารถ (จากตาราง) → ข้อมูลที่ abilityEffect ใช้ */
function abilityGameOf(code: string, c: Record<string, unknown>): AbilityGame {
  const str = (k: string) => (typeof c[k] === 'string' && c[k] ? (c[k] as string) : 'NONE')
  return {
    code, actionType: str('actionType'), aptitudeType: str('aptitudeType'), searchType: str('searchType'),
    activeOnType: str('activeOnType'), activeWhenType: str('activeWhenType'), cond1Type: 'NONE', cond1Value: '', cond2Type: 'NONE', cond2Value: '',
    probability: Number(c.activeProbability ?? 1), factorType: str('factorType'), factorApplyType: str('factorApplyType'),
    buffFactorType: str('buffFactorType'), buffFactor: Number(c.buffFactor ?? 0), subBuffFactor: Number(c.subBuffFactor ?? 0),
  }
}

/** รายการรหัสย่อย (subSkills / subAbilities) เปลี่ยน → ผลที่เพิ่ม / ถูกลบ / คงเดิม พร้อมไอคอน ชื่อผล และค่าทั้งหมด */
function SubListChange({ rec, label }: { rec: UhRecord; label: ReactNode }) {
  const { T, lang } = useLanguage()
  const list = (v: unknown) => (typeof v === 'string' ? v.split(',').map(x => x.trim()).filter(Boolean) : [])
  const b = list(rec.before), a = list(rec.after)
  const add = a.filter(x => !b.includes(x)), del = b.filter(x => !a.includes(x)), keep = a.filter(x => b.includes(x))
  const ctx = (rec.ctx ?? {}) as Record<string, unknown>
  const isSkill = rec.table === 'skill'
  const item = (code: string, tone: 'add' | 'del' | 'keep') => {
    const r = rec.refRows?.[code]
    const icon = isSkill ? skillIcon(r?.iconResourcePath || ctx.iconResourcePath, rec.entity) : abilityIcon(r?.iconResourcePath || ctx.iconResourcePath, abilityBase(rec.entity))
    let title = code, facts: [string, string][] = []
    if (r && isSkill) { const x = skillRowFacts(r, T); title = x.label !== '–' ? x.label : code; facts = x.facts }
    else if (r) {
      const ag = abilityGameOf(code, r)
      const t = abilityEffectText(ag, lang)
      const bft = typeof r.buffFactorType === 'string' && r.buffFactorType !== 'NONE' ? r.buffFactorType : ''
      const tl = TALENT_STAT[bft]
      title = (bft && (statLabel(bft) ?? (tl ? T(tl[0], tl[1]) : null))) || (t && t !== '—' ? t.split(' · ')[0] : code)
      if (t && t !== '—') facts = t.split(' · ').map(p => ['', p] as [string, string])
      else {
        // ไม่มีประโยคสรุป → อ่านทีละช่องตามความหมายเดียวกับป๊อปอัปเรนเจอร์ (abilityFieldMeaning)
        const fmt = (v: number, u: 'pct' | 'sec' | 'num') => u === 'pct' ? `${fmtNum(+(v * 100).toFixed(2), lang)}%` : u === 'sec' ? T(`${fmtNum(v, lang)} วินาที`, `${fmtNum(v, lang)}s`) : fmtNum(v, lang)
        for (const f of ['buffFactor', 'subBuffFactor', 'activeProbability']) {
          const v = Number(r[f] ?? 0)
          if (!v || (f === 'activeProbability' && v >= 1)) continue
          const m = abilityFieldMeaning(ag, f) ?? (f === 'subBuffFactor' ? { label: T('ระยะเวลา', 'Duration'), unit: 'sec' as const } : null)
          if (m) facts.push([m.label === title ? '' : m.label, fmt(v, m.unit)])
        }
      }
    }
    const cls = tone === 'add' ? 'bg-emerald-400/10 ring-emerald-300/35' : tone === 'del' ? 'bg-rose-400/10 ring-rose-300/35' : 'bg-[#1f1538] ring-white/[0.08]'
    return (
      <li key={code} className={`flex gap-2.5 rounded-lg p-2 ring-1 ${cls}`}>
        <Img src={icon} alt="" className="h-9 w-9 shrink-0 rounded-md bg-black/40 object-contain ring-1 ring-white/10"
          fallback={<span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-black/40 ring-1 ring-white/10"><span className="material-icons-round text-[18px] text-gray-500" aria-hidden>{isSkill ? 'bolt' : 'auto_fix_high'}</span></span>} />
        <div className="min-w-0 flex-1">
          <p className={`text-[13.5px] font-bold leading-snug ${tone === 'del' ? 'text-rose-100 line-through decoration-rose-300/50' : 'text-white'}`}>{title}</p>
          {facts.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {facts.map(([k, v], i) => (
                <span key={i} className="rounded-md bg-black/25 px-1.5 text-[12px] leading-[20px] text-gray-200 ring-1 ring-white/[0.06]">
                  {k && <span className="text-gray-400">{k} </span>}<b className="font-semibold">{v}</b>
                </span>
              ))}
            </div>
          )}
          {!r && <p className="mt-0.5 text-[11.5px] text-gray-500">{T('ไม่มีรายละเอียดในข้อมูลเกม', 'No details in the game data')}</p>}
        </div>
      </li>
    )
  }
  const group = (ids: string[], t: string, icon: string, cls: string, tone: 'add' | 'del' | 'keep') => ids.length > 0 && (
    <div className="mt-2">
      <p className={`flex items-center gap-1 text-[12px] font-semibold ${cls}`}><span className="material-icons-round text-[15px]" aria-hidden>{icon}</span>{t} {ids.length}</p>
      <ul className="mt-1 grid gap-1.5 sm:grid-cols-2">{ids.map(c => item(c, tone))}</ul>
    </div>
  )
  return (
    <div className="min-w-0">
      {label}
      <p className="text-[14px] text-gray-300">{T(`ผลย่อย ${b.length} → ${a.length} อย่าง`, `Sub-effects ${b.length} → ${a.length}`)}</p>
      {group(add, T('เพิ่มผลใหม่', 'Added'), 'add_circle', 'text-emerald-300', 'add')}
      {group(del, T('ถูกลบออก', 'Removed'), 'remove_circle', 'text-rose-300', 'del')}
      {group(keep, T('คงเดิม', 'Unchanged'), 'check_circle', 'text-gray-400', 'keep')}
    </div>
  )
}

/** สรุปผลในเกม ก่อน → หลัง: แยกเป็นส่วน ๆ (คั่นด้วย ·) · ส่วนที่เปลี่ยนเป็นตัวหนาสีเหลือง */
function EffectSummary({ before, after }: { before: string; after: string }) {
  const { T } = useLanguage()
  const b = before.split(' · '), a = after.split(' · ')
  const row = (label: string, parts: string[], other: string[], now: boolean) => (
    <div className="grid grid-cols-[44px_1fr] gap-2">
      <span className={`pt-0.5 text-[11.5px] font-semibold ${now ? 'text-emerald-200' : 'text-gray-500'}`}>{label}</span>
      <ul className="flex flex-wrap gap-1">
        {parts.map((p, i) => {
          const changed = !other.includes(p)
          return (
            <li key={i} className={`rounded-md px-1.5 py-0.5 text-[12.5px] leading-snug ring-1 ${changed
              ? now ? 'bg-amber-400/15 font-bold text-amber-100 ring-amber-300/40' : 'bg-[#2a1f45] text-gray-300 line-through decoration-white/30 ring-white/10'
              : 'bg-[#221840] text-gray-300 ring-white/[0.06]'}`}>{p}</li>
          )
        })}
      </ul>
    </div>
  )
  return (
    <div className="space-y-1.5 rounded-lg bg-[#140b26] px-2.5 py-2 ring-1 ring-white/[0.07]">
      <p className="flex items-center gap-1 text-[12px] font-semibold text-gray-300">
        <span className="material-icons-round text-[15px] text-sky-300" aria-hidden>sports_esports</span>{T('ผลในเกม', 'Effect in game')}
      </p>
      {row(T('ก่อน', 'Before'), b, a, false)}
      {row(T('หลัง', 'After'), a, b, true)}
    </div>
  )
}

/** ประโยคจากคำอธิบายในเกมที่มีค่าใหม่ — ไฮไลต์ตัวเลข */
function DescHit({ hit }: { hit: NonNullable<ReturnType<typeof findInDesc>> }) {
  const { T } = useLanguage()
  const { line, at, len } = hit
  const end = at + len + (line.slice(at + len).match(/^\s*(วินาที|seconds?|secs?|秒|초|detik|%)/i)?.[0].length ?? 0)
  return (
    <p className="mt-1.5 flex gap-1.5 rounded-lg bg-[#1a1030] px-2.5 py-1.5 text-[12.5px] leading-snug text-gray-300 ring-1 ring-white/[0.07]">
      <span className="material-icons-round text-[15px] text-sky-300" aria-hidden>sports_esports</span>
      <span className="min-w-0"><span className="text-gray-500">{T('ในเกม', 'In game')}: </span>{line.slice(0, at)}<b className="text-amber-200">{line.slice(at, end)}</b>{line.slice(end)}</span>
    </p>
  )
}

export function KindBadge({ kind, count, small }: { kind: UhRangerKind; count?: number; small?: boolean }) {
  const s = KIND_STYLE[kind]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full ${s.bg} ${s.text} ring-1 ${s.ring} ${small ? 'px-2 text-[11.5px] leading-[20px]' : 'px-2.5 text-[12.5px] leading-[24px]'} font-bold whitespace-nowrap`}>
      <span className={`material-icons-round ${small ? 'text-[13px]' : 'text-[15px]'}`} aria-hidden>{s.icon}</span>
      {kindLabel(kind)}{count !== undefined && <span className="tabular-nums opacity-90">{count}</span>}
    </span>
  )
}

export function ConfBadge({ conf }: { conf: UhRecord['conf'] }) {
  const { T } = useLanguage()
  const s = CONF_STYLE[conf]
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 text-[11px] leading-[20px] font-semibold ring-1 ${s.cls}`}
      title={T('ระดับความมั่นใจของการจัดประเภท (ยืนยันแล้ว / อนุมาน / รอตรวจสอบ)', 'How sure the classification is (Confirmed / Inferred / Needs Review)')}>
      <span className="material-icons-round text-[12.5px]" aria-hidden>{s.icon}</span>{T(s.th, s.en)}
    </span>
  )
}

export function CatChip({ cat, n }: { cat: string; n?: number }) {
  const c = catOf(cat)
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#261b44] px-2 text-[12px] leading-[22px] text-gray-200 ring-1 ring-white/10 whitespace-nowrap">
      <span className="h-2 w-2 rounded-full" style={{ background: c.hex }} aria-hidden />
      {catLabel(cat)}{n !== undefined && <span className="tabular-nums text-gray-400">{n}</span>}
    </span>
  )
}

/** รูปที่โหลดไม่ขึ้น → ซ่อน (ไม่โชว์กรอบรูปเสีย) */
export function Img({ src, alt = '', className = '', fallback }: { src: string | null; alt?: string; className?: string; fallback?: ReactNode }) {
  const [bad, setBad] = useState(false)
  if (!src || bad) return <>{fallback ?? null}</>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" draggable={false} className={className} onError={() => setBad(true)} />
}

/** รูปเรนเจอร์ = การ์ดแบบเทียร์ลิสต์ (RangerTile.tsx) · kind ไม่ใช้แล้ว (คงไว้ให้ที่เรียกเดิมไม่ต้องแก้) */
/** popup = กดแล้วเปิดป๊อปอัปเรนเจอร์ (เฉพาะในหน้าที่มี RangerPopupProvider) */
export function RangerFace({ id, size = 44, className = '', popup = true, enemy = false }: { id: string; size?: number; kind?: UhRangerKind; className?: string; popup?: boolean; enemy?: boolean }) {
  const open = useRangerPopup()
  const tRanger = useTRanger()
  // ผู้พิทักษ์ / บอส / ศัตรู → รูปวงกลม (ไม่มีหน้ารายละเอียดเรนเจอร์ให้เปิด)
  if (isGuardian(id) || enemy) return <RoundFace id={id} size={size} className={className} tone={isGuardian(id) ? 'guardian' : 'enemy'} title={tRanger(id, '') || undefined} />
  return <RangerTile id={id} size={size} className={className} onClick={popup && open ? () => open(id) : undefined} />
}

/** แถบเทียบค่า ก่อน/หลัง (ความยาวเทียบกับค่าที่มากกว่า) */
function Bars({ before, after, kind }: { before: number; after: number; kind: UhRangerKind }) {
  const max = Math.max(Math.abs(before), Math.abs(after)) || 1
  const col = KIND_STYLE[kind].hex
  return (
    <div className="mt-1 grid gap-[3px]" aria-hidden>
      <div className="h-[4px] rounded-full bg-[#261b44] overflow-hidden"><div className="h-full rounded-full bg-white/35 uh-bar" style={{ width: `${(Math.abs(before) / max) * 100}%` }} /></div>
      <div className="h-[4px] rounded-full bg-[#261b44] overflow-hidden"><div className="h-full rounded-full uh-bar" style={{ width: `${(Math.abs(after) / max) * 100}%`, background: col }} /></div>
    </div>
  )
}

function BoolIcon({ v }: { v: unknown }) {
  const on = v === 1 || v === true
  if (v === null || v === undefined) return <span className="material-icons-round text-[16px] text-gray-500" aria-hidden>remove</span>
  return <span className={`material-icons-round text-[16px] ${on ? 'text-emerald-300' : 'text-rose-300'}`} aria-hidden>{on ? 'check_circle' : 'cancel'}</span>
}

/** ค่าก่อน → หลัง ของหนึ่งฟิลด์ (+ ผลต่าง / % / แถบเทียบ) */
const FIELD_IMG: Record<string, string> = { maxTalentGrade: '/gacha/images/tlt4.png', talentGroup: '/gacha/images/tlt4.png' }

/** ช่องรายการรหัสย่อย (subSkills / subAbilities) */
export const isSubList = (rec: UhRecord) => !!rec.field && /^sub(Skills|Abilities)$/.test(rec.field)

export function ValueChange({ field, before, after, kind, raw, desc, quote = true, pct = false, label, sec = false, rec }: { field: string; before: unknown; after: unknown; kind: UhRangerKind; raw: boolean; desc?: string; quote?: boolean; pct?: boolean; label?: string; sec?: boolean; rec?: UhRecord }) {
  const { lang, T } = useLanguage()
  const tRanger = useTRanger()
  const mats = useMaterials(typeof after === 'string' || typeof before === 'string')
  if (rec && !raw && isSubList(rec)) return <SubListChange rec={rec} label={<span className="text-[13px] text-gray-300">{fieldLabel(field, raw)}</span>} />
  const hit0 = desc ? findInDesc(desc, after, /^buffFactor$|Factor$/.test(field) && field !== 'subBuffFactor') : null
  if (hit0?.scale === 100) pct = true
  const fieldImg = FIELD_IMG[field] ?? statImg(field)
  const refKind: RefKind | null = raw ? null : SKILL_REF_FIELD.test(field) ? 'skill' : ABILITY_REF_FIELD.test(field) ? 'ability' : null
  const none = T('ไม่มี', 'None')
  const isRef = (v: unknown) => !!refKind && typeof v === 'string' && !!v && v !== none
  // ช่องอ้างอิงที่ว่าง = ไม่มีสกิล/ความสามารถ
  if (refKind && (before === '' || before == null)) before = none
  if (refKind && (after === '' || after == null)) after = none
  // ธาตุ (ไม่ใช่ไร้ธาตุ) → ไอคอนธาตุคู่กับชื่อเสมอ
  const elIcon = (v: unknown) => {
    const k = typeof v === 'string' ? v.toLowerCase() : ''
    return ELEMENT_FIELD.test(field) && ELEMENT_IMG[k] ? <Img src={ELEMENT_IMG[k]} alt="" className="h-5 w-5 shrink-0 object-contain" /> : null
  }
  const lbl = (
    <span className="inline-flex items-center gap-1 text-[13px] text-gray-300">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {fieldImg && !raw && <img src={fieldImg} alt="" className="h-6 w-6 object-contain" />}
      {label && !raw ? label : fieldLabel(field, raw)}
    </span>
  )
  if (pct && typeof before === 'number' && typeof after === 'number') {
    const s = KIND_STYLE[kind]
    const p = (v: number) => `${fmtNum(+(v * 100).toFixed(2), lang)}%`
    const d = +((after - before) * 100).toFixed(2)
    return (
      <div className="min-w-0">
        {lbl}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] tabular-nums">
          <span className="text-gray-300 line-through decoration-white/25">{p(before)}</span>
          <span className="material-icons-round text-[15px] text-gray-500" aria-hidden>arrow_forward</span>
          <span className={`font-bold ${s.text}`}>{p(after)}</span>
          {d !== 0 && <span className={`rounded px-1.5 text-[12px] font-semibold ${s.bg} ${s.text}`}>{d > 0 ? '+' : '−'}{fmtNum(Math.abs(d), lang)}%</span>}
        </div>
        <Bars before={before} after={after} kind={kind} />
        {hit0 && quote && <DescHit hit={hit0} />}
      </div>
    )
  }
  if (!raw && (isRangerList(before) || isRangerList(after))) return <RangerListChange label={lbl} before={before} after={after} />
  const hit = hit0
  const u = sec || hit?.unit === 'sec' ? ` ${T('วินาที', 'sec')}` : hit?.unit === '%' ? '%' : ''
  const nd = numDelta(before, after)
  const isBool = BOOL_FIELDS.has(field) && [0, 1, null, true, false].includes(before as never) && [0, 1, null, true, false].includes(after as never)
  const s = KIND_STYLE[kind]
  // ค่าเป็นรหัสเรนเจอร์/วัตถุดิบ (รางวัล ฯลฯ) → รูป + ชื่อในเกม
  const thing = (v: unknown, strong?: boolean) => {
    if (raw || typeof v !== 'string' || !v) return null
    const m = !isUnitCode(v) ? mats?.get(v) : undefined
    if (!isUnitCode(v) && !m) return null
    return (
      <span className={`inline-flex items-center gap-1.5 ${strong ? `font-bold ${s.text}` : 'text-gray-300'}`}>
        {isUnitCode(v) ? <RangerFace id={v} size={30} /> : <Img src={matIcon(v)} className="h-7 w-7 object-contain" />}
        <span className="break-words">{isUnitCode(v) ? tRanger(v, v) : (m![lang] || m!.en || v)}</span>
      </span>
    )
  }
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        {lbl}
      </div>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] tabular-nums">
        {isBool && <BoolIcon v={before} />}
        {elIcon(before)}
        {isRef(before)
          ? <span className="text-gray-300"><CodeRef code={before as string} kind={refKind!} /></span>
          : thing(before) ?? <span className="text-gray-300 line-through decoration-white/25 break-words whitespace-pre-line">{fmtValue(field, before, lang)}{typeof before === 'number' && u}</span>}
        <span className="material-icons-round text-[15px] text-gray-500" aria-hidden>arrow_forward</span>
        {isBool && <BoolIcon v={after} />}
        {elIcon(after)}
        {isRef(after)
          ? <span className={s.text}><CodeRef code={after as string} kind={refKind!} strong /></span>
          : thing(after, true) ?? <span className={`font-bold ${s.text} break-words whitespace-pre-line`}>{fmtValue(field, after, lang)}{typeof after === 'number' && u}</span>}
        {nd && !isBool && (
          <span className={`rounded px-1.5 text-[12px] font-semibold ${s.bg} ${s.text}`}>
            {fmtDelta(field, nd.d, lang)}{u}{nd.pct !== null && <> ({nd.pct > 0 ? '+' : ''}{fmtNum(+nd.pct.toFixed(2), lang)}%)</>}
          </span>
        )}
      </div>
      {isRef(before) && isRef(after) && <SameNameNote a={before as string} b={after as string} kind={refKind!} />}
      {nd && !isBool && <Bars before={before as number} after={after as number} kind={kind} />}
      {hit && quote && <DescHit hit={hit} />}
    </div>
  )
}

// ── วัตถุดิบวิวัฒนาการ (unit_evln_mtrl): ชื่อ/รูปจาก Materials Book · ไอเทม u…-… = ใช้เรนเจอร์เป็นวัตถุดิบ ──
type MatName = Record<string, string>
let matPromise: Promise<Map<string, MatName>> | null = null
let matCache: Map<string, MatName> | null = null
function loadMaterials(): Promise<Map<string, MatName>> {
  matPromise ??= apiFetch('/api/materials-book').then(r => r.json())
    .then((d: { items?: { c: string; name: MatName }[] }) => (matCache = new Map((d.items ?? []).map(x => [x.c, x.name]))))
    .catch(() => { matPromise = null; return new Map() })
  return matPromise
}
function useMaterials(on: boolean): Map<string, MatName> | null {
  const [m, setM] = useState<Map<string, MatName> | null>(matCache)
  useEffect(() => { if (on && !m) { let a = true; loadMaterials().then(x => a && setM(x)); return () => { a = false } } }, [on, m])
  return m
}
const matIcon = (code: string) => `${LERICO_ORIGIN}/res/evolve_items/evolve_material_${code}.png`
const isUnitCode = (c: string) => /^u\d+[a-z]?-/.test(c)
const EVO_MAT: Record<string, { th: string; en: string }> = {
  EVOLUTION: { th: 'วัตถุดิบวิวัฒนาการ', en: 'Evolution material' }, HYPER: { th: 'วัตถุดิบไฮเปอร์', en: 'Hyper material' },
  TRANSCEND: { th: 'วัตถุดิบอัลตร้า', en: 'Ultra material' }, ELEMENT: { th: 'วัตถุดิบเปลี่ยนธาตุ', en: 'Element material' },
}

/** ระดับ/ชนิดของด่าน (จากตารางเกม) + รหัสด่าน */
const STAGE_TAG: Record<string, [string, string, string]> = {
  very_easy: ['ง่ายมาก', 'Very easy', '#6ee7b7'], easy: ['ง่าย', 'Easy', '#6ee7b7'], normal: ['ปกติ', 'Normal', '#93c5fd'],
  hard: ['ยาก', 'Hard', '#fca5a5'], very_hard: ['ยากมาก', 'Very hard', '#f87171'], extreme: ['เอ็กซ์ตรีม', 'Extreme', '#f472b6'],
  half: ['แบ่งครึ่ง', 'Split', '#c4b5fd'], dual: ['ป้อมคู่', 'Dual tower', '#c4b5fd'], boss: ['บอส', 'Boss', '#fbbf24'],
}
function StageTag({ rec }: { rec: UhRecord }) {
  const { T } = useLanguage()
  const ctx = (rec.ctx ?? {}) as Record<string, unknown>
  if (!ctx.stgImg && !ctx.stgPlanet) return null
  const t = STAGE_TAG[String(ctx.stgTag ?? '')]
  return (
    <>
      {t && <span className="rounded px-1.5 py-px text-[11px] font-bold ring-1 ring-white/10 bg-white/[0.04]" style={{ color: t[2] }}>{T(t[0], t[1])}</span>}
      {rec.names && /^[a-z]{2}[\w-]*$/.test(rec.entity) && <span className="rounded bg-[#231840] px-1.5 py-px font-mono text-[11px] text-gray-400">{rec.entity}</span>}
    </>
  )
}

/** ไอคอนของสิ่งที่เปลี่ยน (สกิล/ความสามารถ/เกียร์/เรนเจอร์) จากรูปเกมจริง */
export function EntityIcon({ rec, size = 42 }: { rec: UhRecord; size?: number }) {
  const ctx = ({ ...(rec.row ?? {}), ...(rec.ctx ?? {}) }) as Record<string, unknown>
  // ด่าน: ภาพปกแบบหน้า EXP Calculator — ดาวสเตจพิเศษ (อนิเมชัน) · แลนด์มาร์กพื้นที่ · หน้าบอส/ผู้พิทักษ์ · ไอคอนโหมด
  if (typeof ctx.stgPlanet === 'string' || typeof ctx.stgImg === 'string') {
    const img = typeof ctx.stgImg === 'string' ? (ctx.stgImg.startsWith('/') ? ctx.stgImg : resUrl(ctx.stgImg)) : null
    const S = Math.round(size * 1.3)
    return (
      <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#2a2150] to-[#120a24] ring-1 ring-white/15" style={{ width: S, height: S }}>
        {typeof ctx.stgPlanet === 'string' ? <PlanetStill code={ctx.stgPlanet} dim={false} />
          : <Img src={img} className={`h-full w-full ${/-thum\.png$/.test(img ?? '') ? 'object-cover' : 'object-contain p-0.5'} drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]`} />}
      </span>
    )
  }
  let src: string | null = null
  if (ctx.talent && rec.owners?.length && !rec.rangers.length) return <RangerFace id={rec.owners[0]} size={size} popup={false} />
  if (Array.isArray(ctx.gears) && ctx.gears.length) src = gearIcon(String(ctx.gears[0]))
  else if (rec.table === 'skill') src = skillIcon(ctx.iconResourcePath, (ctx.parent as string) ?? rec.entity)
  else if (rec.table === 'ability') src = abilityIcon(ctx.iconResourcePath, rec.entity)
  else if ((rec.table === 'group_buff' || rec.table === 'awake_ability_group') && ctx.iconResourcePath) src = abilityIcon(ctx.iconResourcePath)
  else if (rec.table === 'game_item_equip') src = gearIcon(rec.entity)
  else if (rec.table === 'unit' || rec.table === 'unit_reinforce_rate') src = rangerThumb(rec.entity)
  else if (rec.table === 'game_item') {
    const t = String(ctx.itemType ?? '')
    if (t === 'PROFILE_IMAGE') src = `${LERICO_ORIGIN}/res/user_profile_img/${rec.entity}.png`
    else if (t === 'EV_MTRL') src = matIcon(rec.entity)
  } else if (rec.table === 'unit_evln_mtrl') {
    const mc = String(ctx.materialItemCode ?? '')
    if (isUnitCode(mc)) return <RangerFace id={mc} size={size} />
    if (mc) src = matIcon(mc)
  }
  const c = catOf(rec.cat)
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#120a24] ring-1 ring-white/10" style={{ width: size, height: size }}>
      <Img src={src} className="h-full w-full object-contain"
        fallback={<span className="material-icons-round text-[22px]" style={{ color: c.hex }} aria-hidden>{c.icon}</span>} />
    </span>
  )
}

/** ชื่อผลของสกิลย่อยจากชนิดในตาราง (เช่น DMG → ความเสียหาย · BUFF ATK → เพิ่มพลังโจมตี) — ไม่มีข้อมูล = '' */
function skillEffect(ctx: Record<string, unknown>): string {
  const t = ctx.skillType
  if (typeof t !== 'string' || !t || t === 'NONE') return ''
  return skillEffectLabel({ skillType: t, buffFactorType: String(ctx.buffFactorType ?? 'NONE') } as SkillGame, '')
}

/** ชื่อที่ผู้เล่นรู้จักของสิ่งที่เปลี่ยน */
/** ความสามารถที่เกมไม่มีชื่อ (เช่น พรสวรรค์เกียร์ eq_tlt_*) → เรียกตามชนิด */
function abilityKindName(ctx: Record<string, unknown>, T: (a: string, b: string) => string): string {
  const t = String(ctx.abilityType ?? '')
  if (t === 'EQUIP_TALENT_ACC') return T('พรสวรรค์เกียร์ (เครื่องประดับ)', 'Gear talent (accessory)')
  if (t.startsWith('EQUIP_TALENT')) return T('พรสวรรค์เกียร์', 'Gear talent')
  return ''
}

export function useEntityName() {
  const { T, lang, tSkill: tSkill0, tAbility: tAbility0, tGear } = useLanguage()
  const tRanger = useTRanger()
  const mats = useMaterials(true)
  const gt = useGameText()
  const tSkill = (c: string, fb: string) => tSkill0(c, '') || gt?.[c]?.n || fb
  const tAbility = (c: string, fb: string) => tAbility0(c, '') || gt?.[c]?.n || fb
  /** สกิล: ชื่อในเกม · สกิลย่อย = ชื่อสกิลหลัก · ผลของสกิลย่อย (จากชนิดในตาราง) */
  const skillName = (e: string, ctx: Record<string, unknown>): string => {
    const n = tSkill(e, '')
    if (n) return n
    // สกิลย่อย: ctx.parent (ข้อมูลใหม่) หรือตัดท้าย _a/_b/_c… (ข้อมูลเก่าที่ไม่มี parent)
    const guess = e.replace(/_[a-z]\d?$/, '')
    const parent = (ctx.parent as string | undefined) ?? (guess !== e && tSkill(guess, '') ? guess : undefined)
    const nameCode = typeof ctx.nameCode === 'string' ? ctx.nameCode.replace(/_nm$/, '') : ''
    const byCode = nameCode ? tSkill(nameCode, '') : ''
    const eff = skillEffect(ctx)
    if (parent) return `${tSkill(parent, '') || byCode || parent} · ${eff || e.slice(parent.length + 1) || e}`
    if (byCode) return eff ? `${byCode} · ${eff}` : byCode
    return eff ? `${eff} (${e})` : e
  }
  /** ข้อความในเกม (lang_*): key = "SKILL|ko|usk1471_ma_na_desc" → ชื่อสิ่งนั้น · ส่วนของข้อความ · ภาษา */
  const textName = (rec: UhRecord): string | null => {
    const [type, lng, code] = rec.key.split('|')
    if (!code) return null
    const m = code.match(/^(.*?)(_na)?_(desc|nm|snm)$/)
    if (!m) return null
    const base = m[1]
    const name = type === 'SKILL' ? skillName(base, {})
      : type === 'UNIT' ? tRanger(base, '')
      : type === 'EQUIP' ? tGear(base, '')
      : type === 'ABILITY' ? tAbility(base, '') : ''
    if (!name || name === base) return null
    const part = m[3] === 'desc' ? (m[2] ? T('คำอธิบาย (ร่างพิเศษ)', 'Description (special form)') : T('คำอธิบาย', 'Description'))
      : m[3] === 'snm' ? T('ชื่อย่อ', 'Short name') : T('ชื่อ', 'Name')
    return `${name} · ${part}${lng ? ` (${lng.toUpperCase()})` : ''}`
  }
  return (rec: UhRecord): string => {
    const e = rec.entity
    const ctx = ({ ...(rec.row ?? {}), ...(rec.ctx ?? {}) }) as Record<string, unknown>
    // พรสวรรค์หลัก (ไม่มีชื่อในเกม) → "พรสวรรค์หลัก · เรนเจอร์" · ขั้นเสริม → "ขั้น N: ค่าพลัง +x"
    const ownerName = rec.owners?.length ? tRanger(rec.owners[0], '') : ''
    if (rec.table === 'tlnt') {
      const step = typeof ctx.talStep === 'number' ? ctx.talStep : 0
      if (rec.names) return `${step ? `${T('พรสวรรค์ขั้น', 'Talent step')} ${step}: ` : ''}${rec.names[lang] || rec.names.en}`
      if (ctx.talAb) return ownerName ? `${T('พรสวรรค์หลัก', 'Major talent')} · ${ownerName}` : T('พรสวรรค์หลัก', 'Major talent')
    }
    if (rec.table === 'ability' && ctx.talent && !tAbility(e, '')) {
      const st = typeof ctx.buffFactorType === 'string' && ctx.buffFactorType !== 'NONE' ? statLabel(ctx.buffFactorType) : ''
      return [T('พรสวรรค์หลัก', 'Major talent'), ownerName, st].filter(Boolean).join(' · ')
    }
    // สกิลเกียร์ (eq_tlt_*) → ชื่อออปชันพิเศษในเกม · ผลย่อย
    const spc = ctx.spcNames as Record<string, string> | undefined
    if (rec.table === 'ability' && spc) {
      const st = typeof ctx.buffFactorType === 'string' && ctx.buffFactorType !== 'NONE' ? statLabel(ctx.buffFactorType) : ''
      return [`${T('สกิลเกียร์', 'Gear skill')}: ${spc[lang] || spc.en}`, st].filter(Boolean).join(' · ')
    }
    if (rec.names) {
      const n = rec.names[lang] || rec.names.en || e
      return /^unit_eqip_(skl_plus_)?attr$/.test(rec.table) ? `${T('ออปชันเกียร์', 'Gear option')}: ${n}` : n
    }
    if (rec.cat === 'localization' && rec.key.includes('|')) return textName(rec) ?? e
    if (rec.table === 'unit_evln_mtrl') {
      const mc = String(ctx.materialItemCode ?? '')
      const t = EVO_MAT[String(ctx.evolveMaterialType ?? '')]
      const n = isUnitCode(mc) ? tRanger(mc, mc) : (mats?.get(mc)?.[lang] || mats?.get(mc)?.en || mc)
      return n ? `${t ? T(t.th, t.en) : T('วัตถุดิบ', 'Material')} · ${n}` : e
    }
    if (rec.table === 'unit' || rec.table === 'unit_reinforce_rate') return tRanger(e, e)
    if (rec.table === 'skill') return skillName(e, ctx)
    if (rec.table === 'ability') {
      const nc = typeof ctx.nameCode === 'string' ? ctx.nameCode.replace(/_nm$/, '') : ''
      const base = abilityBase(e)
      const sub = base !== e && tAbility(base, '')
      const st = typeof ctx.buffFactorType === 'string' && ctx.buffFactorType !== 'NONE' ? statLabel(ctx.buffFactorType) : null
      if (!tAbility(e, '') && sub) return st ? `${sub} · ${st}` : sub
      return tAbility(e, '') || (nc ? tAbility(nc, '') : '') || (abilityKindName(ctx, T) ? `${abilityKindName(ctx, T)}${e.match(/_0*(\d+)$/) ? ` #${e.match(/_0*(\d+)$/)![1]}` : ''}` : '') || e
    }
    if (rec.table === 'game_item_equip') return tGear(e, e).replace(/\\n|\n/g, ' ')
    if (rec.table === 'group_buff' || rec.table === 'awake_ability_group') {
      const ab = Array.isArray(ctx.abCodes) ? (ctx.abCodes as string[]) : []
      const ns = [...new Set(ab.map(c => tAbility(c, '') || gt?.[abilityBase(c)]?.n || '').filter(Boolean))]
      const kindName = rec.table === 'group_buff' ? T('บัฟกลุ่ม', 'Group buff') : T('ชุดความสามารถปลุกพลัง', 'Awakening ability set')
      return ns.length ? `${kindName}: ${ns.join(' / ')}` : `${kindName} ${e}`
    }
    if (rec.table === 'game_item') return mats?.get(e)?.[lang] || mats?.get(e)?.en || e
    return e
  }
}

/** แหล่งที่มาของรายการ (ไฟล์ · เวลา · แฮช · กฎ · id) */
export function SourceLine({ rec }: { rec: UhRecord }) {
  const { T, lang } = useLanguage()
  return (
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-gray-500 font-mono">
      <span title={T('ไฟล์ที่ใช้เทียบ', 'Files compared')}>{rec.src.prev ?? '∅'} → {rec.src.file}</span>
      {rec.src.sha && <span title="sha256">#{rec.src.sha}</span>}
      <span>{fmtDateTime(rec.src.ts, lang)}{rec.src.stamp ? ' *' : ''}</span>
      <span title={T('กฎที่ใช้จัดประเภท', 'Classification rule')}>{rec.rule}</span>
      <span title="record id">{rec.id}</span>
      {rec.src.missingBetween ? <span className="text-amber-300/80">{T(`ข้ามรุ่นที่ถอดไม่ได้ ${rec.src.missingBetween} รุ่น`, `${rec.src.missingBetween} unreadable version(s) skipped`)}</span> : null}
      {rec.override && <span className="text-sky-300/80">{T('แก้ไขด้วยมือ', 'Manual override')}{rec.override.note ? `: ${rec.override.note}` : ''}</span>}
    </div>
  )
}

/** รายการเดียว (ใช้ในการ์ดอัปเดตและแท็บเรนเจอร์) */
export function RecordRow({ rec, raw, showSource, showRangers = true, note }: { rec: UhRecord; raw: boolean; showSource: boolean; showRangers?: boolean; note?: ReactNode }) {
  const { T, lang } = useLanguage()
  const name = useEntityName()(rec)
  const gt = useGameText()
  const grpAb = (rec.table === 'group_buff' || rec.table === 'awake_ability_group') && Array.isArray((rec.ctx as Record<string, unknown> | undefined)?.abCodes)
    ? ((rec.ctx as Record<string, unknown>).abCodes as string[])[0] : undefined
  const talAb = typeof (rec.ctx as Record<string, unknown> | undefined)?.talAb === 'string' ? (rec.ctx as Record<string, string>).talAb : ''
  const desc = rec.table === 'tlnt' && talAb ? gt?.[talAb]?.d : rec.table === 'ability' || rec.table === 'skill' ? textOf(gt, rec)?.d : grpAb ? (gt?.[grpAb]?.d ?? gt?.[abilityBase(grpAb)]?.d) : undefined
  const rt = String(((rec.ctx ?? {}) as Record<string, unknown>).reinforceType ?? '')
  const pct = /^unit_eqip_(skl_plus_)?attr$/.test(rec.table) && /(_MUL|PROB|RATE)/.test(rt)
  // ผลย่อยของความสามารถ (ab231_bloodlust_a): ไม่โชว์คำอธิบายยาวซ้ำทุกข้อ → โชว์เฉพาะประโยคที่เกี่ยว
  const isSub = rec.table === 'ability' && !!desc && !gt?.[rec.entity]?.d
  const cx = (rec.ctx ?? {}) as Record<string, unknown>
  const bft = typeof cx.buffFactorType === 'string' && cx.buffFactorType !== 'NONE' ? statLabel(cx.buffFactorType) : null
  // ความหมายของแต่ละช่อง: ตรรกะเดียวกับป๊อปอัปเรนเจอร์ (abilityFieldMeaning) → ชื่อ + หน่วย
  const agOf = (over: Record<string, unknown>): AbilityGame => {
    const c = { ...cx, ...over }
    const str = (k: string) => (typeof c[k] === 'string' ? (c[k] as string) : 'NONE')
    return {
      code: rec.entity, actionType: str('actionType'), aptitudeType: str('aptitudeType'), searchType: str('searchType'),
      activeOnType: str('activeOnType'), activeWhenType: str('activeWhenType'), cond1Type: 'NONE', cond1Value: '', cond2Type: 'NONE', cond2Value: '',
      probability: Number(c.activeProbability ?? 1), factorType: str('factorType'), factorApplyType: str('factorApplyType'),
      buffFactorType: str('buffFactorType'), buffFactor: Number(c.buffFactor ?? 0), subBuffFactor: Number(c.subBuffFactor ?? 0),
    }
  }
  // สกิลเกียร์ (eqip_tlnt_attr): ชื่อ/หน่วยของแต่ละช่อง — ค่าผลใช้หน่วยตามคำอธิบายในเกม ({$Np} = % · {$Nf} = วินาที)
  const gearField = (f: string): { label: string; unit?: 'pct' | 'sec' } | null => {
    if (rec.table !== 'eqip_tlnt_attr') return null
    const m = f.match(/^(activeProbability|buffFactor|subBuffFactor)(Min|Max|EnchantIncrease)$/)
    if (!m) return null
    const base = m[1] === 'activeProbability' ? T('โอกาสเกิดผล', 'Effect chance') : m[1] === 'buffFactor' ? T('ค่าของผล', 'Effect value') : T('ระยะเวลาของผล', 'Effect duration')
    const suf = m[2] === 'Min' ? T(' (ต่ำสุด)', ' (min)') : m[2] === 'Max' ? T(' (สูงสุด)', ' (max)') : T(' · เพิ่มต่อการเสริมพลัง 1 ระดับ', ' · per enhance level')
    const unit = m[1] === 'activeProbability' ? 'pct' : m[1] === 'subBuffFactor' ? 'sec' : cx.gearUnit === 'pct' ? 'pct' : cx.gearUnit === 'sec' ? 'sec' : undefined
    return { label: base + suf, unit }
  }
  /** ระยะเวลา ≤ 0 = ผลไม่มีระยะเวลา */
  const gearVal = (f: string, v: unknown) => (rec.table === 'eqip_tlnt_attr' && /^subBuffFactor(Min|Max)$/.test(f) && typeof v === 'number' && v <= 0 ? T('ไม่มีระยะเวลา', 'No duration') : v)
  const meaning = (f: string) => (rec.table === 'ability' ? abilityFieldMeaning(agOf({}), f) : gearField(f))
  const changedPairs: [string, unknown, unknown][] = rec.op === 'mod' ? (rec.field ? [[rec.field, rec.before, rec.after]] : Object.entries(rec.changes ?? {}).map(([f, [a, b]]) => [f, a, b])) : []
  const effBefore = rec.table === 'ability' && changedPairs.length ? abilityEffectText(agOf({ ...(rec.prev ?? {}), ...Object.fromEntries(changedPairs.map(([f, a]) => [f, a])) }), lang) : '—'
  const effAfter = rec.table === 'ability' && changedPairs.length ? abilityEffectText(agOf(Object.fromEntries(changedPairs.map(([f, , b]) => [f, b]))), lang) : '—'
  const labelOf = (f: string, v: unknown) => gearField(f) ? gearField(f)!.label : rec.table !== 'ability' ? undefined
    : meaning(f)?.label
    ?? (f === 'buffFactor' && bft ? `${T('ค่าบัฟ', 'Buff')}: ${bft}`
    : f === 'subBuffFactor' && desc && findInDesc(desc, v)?.unit === 'sec' ? T('ระยะเวลา', 'Duration')
    : undefined)
  const openGear = useGearPopup()
  const gd = cx.gearDesc as Record<string, string> | undefined
  const gearDesc = gd ? gd[lang] || gd.en : undefined
  const s = KIND_STYLE[rec.kind]
  const book = useBookRow(rec.rangers[0] ?? '')
  let body: ReactNode = null
  if (rec.op === 'mod' && rec.field && hasEffectCtx(rec) && EFFECT_FIELDS.has(rec.field)) body = <SkillEffectDiff recs={[rec]} grade={book?.grade ?? null} />
  else if (rec.op === 'mod' && rec.field) body = <ValueChange rec={rec} field={rec.field} before={gearVal(rec.field, rec.before)} after={gearVal(rec.field, rec.after)} kind={rec.kind} raw={raw} desc={desc} quote={rec.table !== 'ability' || isSub} pct={pct || meaning(rec.field)?.unit === 'pct'} sec={meaning(rec.field)?.unit === 'sec'} label={labelOf(rec.field, rec.after)} />
  else if (rec.op === 'modrow' && rec.changes) {
    body = (
      <div className="grid gap-1.5 sm:grid-cols-2">
        {Object.entries(rec.changes).filter(([, [a, b]]) => raw || !((a == null || a === '') && (b == null || b === ''))).slice(0, 12).map(([f, [a, b]]) => <ValueChange key={f} field={f} before={gearVal(f, a)} after={gearVal(f, b)} kind={rec.kind} raw={raw} desc={desc} quote={rec.table !== 'ability' || isSub} pct={pct || meaning(f)?.unit === 'pct'} sec={meaning(f)?.unit === 'sec'} label={labelOf(f, b)} />)}
        {Object.keys(rec.changes).length > 12 && <span className="text-[11px] text-gray-500">+{Object.keys(rec.changes).length - 12}</span>}
      </div>
    )
  } else if ((rec.op === 'ins' || rec.op === 'del') && rec.table === 'ability' && !raw) {
    // ความสามารถใหม่/ที่ลบ: ผลในเกมอ่านง่าย (ไม่โชว์ชนิด/รหัสดิบ — เปิด "ชื่อฟิลด์ดิบ" ถ้าต้องการ)
    // สกิลเกียร์: ค่าจริงอยู่ที่ eqip_tlnt_attr (แสดงในคำอธิบายแล้ว) — แถว ability เป็น 0
    const eff = cx.spcNames ? '—' : abilityEffectText(agOf({ ...((rec.row ?? {}) as Record<string, unknown>) }), lang)
    body = eff !== '—' && !(desc ?? gearDesc ?? '').includes(eff) ? <p className="text-[13.5px] text-gray-200"><span className="text-gray-500">{T('ผลในเกม', 'In-game effect')}</span> <b className="text-amber-200">{eff}</b></p> : null
  } else if (rec.op === 'ins' || rec.op === 'del') {
    body = <RowFacts rec={rec} raw={raw} />
  } else if (rec.op === 'sum' && rec.summary) {
    const m = rec.summary
    body = (
      <div className="text-[12.5px] text-gray-300">
        <span className="tabular-nums">{T(`เพิ่ม ${m.inserted} · ลบ ${m.deleted} · แก้ ${m.modified} แถว`, `${m.inserted} added · ${m.deleted} removed · ${m.modified} changed rows`)}</span>
        {m.groupCount > 0 && m.keyCols && <span className="text-gray-500"> · {T(`${m.groupCount} กลุ่ม (${m.keyCols[0]})`, `${m.groupCount} groups (${m.keyCols[0]})`)}</span>}
        {Object.keys(m.fields).length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {Object.entries(m.fields).slice(0, 10).map(([f, n]) => <span key={f} className="rounded bg-[#231840] px-1.5 text-[11px] text-gray-300">{fieldLabel(f, raw)} <span className="text-gray-500">{n}</span></span>)}
          </div>
        )}
      </div>
    )
  } else if (rec.op === 'schema' || rec.op === 'meta') {
    body = <div className="text-[12.5px] text-gray-300">{fieldLabel(rec.field ?? '', raw)}: <span className="font-mono">{String(rec.before ?? '∅')}</span> → <span className="font-mono">{String(rec.after ?? '∅')}</span></div>
  } else if (rec.res) {
    body = <ResourceFacts rec={rec} />
  }
  return (
    <li className="uh-rec group relative rounded-xl bg-[#21173b] p-3 ring-1 ring-white/[0.07] hover:bg-[#261b44] transition-colors">
      <span className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r ${s.dot}`} aria-hidden />
      {/* ชั้นที่ 1: หัวรายการ — ไอคอน + ชื่อ / ป้าย */}
      <div className="flex items-center gap-3 pl-1">
        {isSoundRec(rec) ? <SoundButton rec={rec} />
          : rec.table === 'game_item_equip' && openGear ? (
            <button type="button" onClick={() => openGear({ code: rec.entity, grade: Number((rec.row as Record<string, unknown> | undefined)?.equipGrade) || undefined })}
              title={T('ดูรายละเอียดเกียร์', 'Gear details')} className="shrink-0 rounded-lg transition-transform hover:scale-105"><EntityIcon rec={rec} /></button>
          ) : <EntityIcon rec={rec} />}
        <div className="min-w-0 flex-1">
          <p className="font-bold text-[15px] leading-snug text-white break-words">{name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <KindBadge kind={rec.kind} small />
            <ConfBadge conf={rec.conf} />
            <StageTag rec={rec} />
            <span className="text-[11.5px] text-gray-500">{catLabel(rec.cat)}</span>
            {showSource && <span className="text-[11px] text-gray-500 font-mono break-all">{rec.entity} · {rec.table}</span>}
          </div>
        </div>
      </div>
      {/* เกียร์ที่ใช้ออปชัน/สกิลนี้ + ผลในเกม (ข้อความทางการ แทนค่าจากตารางปัจจุบัน) */}
      {Array.isArray(cx.gears) && cx.gears.length > 0 && <GearList codes={cx.gears as string[]} grades={cx.gearGrades as number[] | undefined} />}
      {gearDesc && <DescText desc={gearDesc} values={[]} />}
      {/* ชั้นที่ 2: คำอธิบายในเกม (เต็มความกว้าง) */}
      {desc && (rec.table === 'skill' || rec.table === 'tlnt' || !isSub) && <DescText desc={desc} values={rec.op === 'mod' ? (rec.field ? [rec.after] : Object.values(rec.changes ?? {}).map(c => c[1])) : []} />}
      {/* รายละเอียด = ชั้นแยกเต็มความกว้างใต้หัวรายการ */}
      {(body || showRangers || showSource) && (
        <div className="mt-2.5 space-y-2 rounded-lg bg-[#1a1030] p-2.5 ring-1 ring-white/[0.06] empty:hidden">
          {body}
          {effBefore !== '—' && effAfter !== '—' && effBefore !== effAfter && (
            <EffectSummary before={effBefore} after={effAfter} />
          )}
          {showRangers && rec.table !== 'unit' && (rec.rangers.length > 0 || (rec.owners?.length ?? 0) > 0) && (
            <Owners ids={rec.rangers.length ? rec.rangers : rec.owners!} enemy={!rec.rangers.length && !cx.talent}
              label={cx.talent ? T('เรนเจอร์ที่มีพรสวรรค์นี้', 'Rangers with this talent') : rec.table === 'skill' || rec.table === 'ability' ? T('เจ้าของ', 'Owner') : T('มีผลกับ', 'Affects')} />
          )}
          {showSource && <SourceLine rec={rec} />}
        </div>
      )}
      {note}
    </li>
  )
}

/** เกียร์ที่ใช้ออปชัน/สกิลเกียร์นี้ — รูป + ชื่อในเกม */
function GearList({ codes, grades }: { codes: string[]; grades?: number[] }) {
  const { T, tGear } = useLanguage()
  const open = useGearPopup()
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      <span className="text-[12px] text-gray-400">{T('เกียร์ที่ได้รับผล', 'Gear affected')}</span>
      {codes.slice(0, 6).map((c, i) => (
        <button key={c} type="button" disabled={!open} onClick={() => open?.({ code: c, grade: grades?.[i] })}
          title={T('ดูรายละเอียดเกียร์', 'Gear details')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a1030] py-0.5 pl-0.5 pr-2 ring-1 ring-white/[0.08] enabled:hover:bg-[#2a1d4d] enabled:hover:ring-amber-300/50 transition-colors">
          <Img src={gearIcon(c)} className="h-8 w-8 rounded-md object-contain" />
          <span className="text-[13px] font-semibold text-gray-100">{tGear(c, c).replace(/\\n|\n/g, ' ')}</span>
          {open && <span className="material-icons-round text-[15px] text-gray-500" aria-hidden>info</span>}
        </button>
      ))}
      {codes.length > 6 && <span className="text-[12px] text-gray-400">+{codes.length - 6}</span>}
    </div>
  )
}

/** รูปเจ้าของสกิล/ค่า — เรนเจอร์กดเปิดป๊อปอัปได้ · ศัตรู/บอส/ผู้พิทักษ์ แสดงรูปอย่างเดียว */
function Owners({ ids, label, enemy }: { ids: string[]; label: string; enemy: boolean }) {
  const tRanger = useTRanger()
  const max = 8
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[12px] text-gray-400">{label}</span>
      {ids.slice(0, max).map(id => <RangerFace key={id} id={id} size={38} popup={!enemy} enemy={enemy} />)}
      {ids.length > max && <span className="text-[12px] text-gray-400">+{ids.length - max}</span>}
      {ids.length === 1 && tRanger(ids[0], '') && <span className="text-[13px] text-gray-200">{tRanger(ids[0], '')}</span>}
    </div>
  )
}

/** คอลัมน์รหัส/ไฟล์รูปที่ผู้เล่นไม่ต้องเห็น (ยังดูได้ในโหมดแหล่งที่มา) */
const HIDDEN_COLS = new Set(['equipTalentCode', 'targetAbilityCode', 'rootAbilityCode', 'iconResourcePath', 'nameCode', 'descriptionCode', 'language', 'registered', 'modified', 'created', 'unitCode', 'materialItemCode', 'evolveMaterialType', 'itemNameCode'])
/** ข้อความในเกมมี "\\n" เป็นตัวอักษร → ขึ้นบรรทัดจริง */
export const gameText = (t: string) => t.replace(/\\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()

function RowFacts({ rec, raw }: { rec: UhRecord; raw: boolean }) {
  const { T, lang } = useLanguage()
  const row = (rec.row ?? {}) as Record<string, unknown>
  if (rec.table === 'unit') {
    const g = Number(row.grade) || 0
    const el = String(row.unitElement ?? '').toLowerCase()
    const ty = String(row.unitCategoryType ?? '')
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-gray-300">
        {g > 0 && <Img src={starImg(g, rec.entity)} className="h-4 w-auto" alt={`${g}★`} />}
        {ELEMENT_IMG[el] && <Img src={ELEMENT_IMG[el]} className="h-5 w-5" alt={el} />}
        {TYPE_IMG[ty] && <Img src={TYPE_IMG[ty]} className="h-5 w-5" alt={ty} />}
        {typeof row.initialHp === 'number' && <span>HP {fmtNum(row.initialHp, lang)}</span>}
        {typeof row.initialAttack === 'number' && <span>ATK {fmtNum(row.initialAttack, lang)}</span>}
        {typeof row.summonEnergy === 'number' && <span>{T('ค่าเรียก', 'Cost')} {fmtNum(row.summonEnergy, lang)}</span>}
        {rec.op === 'ins' && <span className="text-sky-300/80">{T('เห็นครั้งแรกในข้อมูล (ไม่ใช่วันเปิดตัวทางการ)', 'First seen in data (not an official release date)')}</span>}
      </div>
    )
  }
  if (typeof row.msg === 'string') return <div className="whitespace-pre-line text-[13.5px] leading-relaxed text-gray-300">{gameText(row.msg)}</div>
  const entries = Object.entries(row).filter(([k, v]) => v !== null && v !== '' && v !== rec.entity && !HIDDEN_COLS.has(k)).slice(0, 8)
  if (!entries.length) return null
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-gray-300">
      {entries.map(([k, v]) => {
        const spc = k === 'specialOptionCode' && !raw ? (rec.ctx as { spcNames?: Record<string, string> } | undefined)?.spcNames : undefined
        return <span key={k}><span className="text-gray-500">{fieldLabel(k, raw)}</span> {spc ? <b className="text-amber-200">{spc[lang] || spc.en}</b> : fmtValue(k, v, lang, row)}</span>
      })}
    </div>
  )
}

/** ปุ่มฟังเสียง (แทนไอคอนของแถว) → ป๊อปอัปเล่นเสียง */
function SoundButton({ rec, size = 42 }: { rec: UhRecord; size?: number }) {
  const { T } = useLanguage()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={e => { e.stopPropagation(); setOpen(true) }} aria-label={T('ฟังเสียง', 'Listen')} title={T('ฟังเสียง', 'Listen')}
        className="group/snd relative inline-flex shrink-0 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/40 hover:bg-cyan-400/30"
        style={{ width: size, height: size }}>
        <span className="material-icons-round text-[26px] transition-transform group-hover/snd:scale-110" aria-hidden>play_arrow</span>
      </button>
      {open && <SoundPopup rec={rec} onClose={() => setOpen(false)} />}
    </>
  )
}

function ResourceFacts({ rec }: { rec: UhRecord }) {
  const { T, lang } = useLanguage()
  const tRanger = useTRanger()
  const r = rec.res!
  const kb = (b: number) => `${fmtNum(+(b / 1024).toFixed(1), lang)} KB`
  const fl = r.files
  const snd = isSoundRec(rec) ? soundInfo(rec.entity) : null
  const sndName = snd?.ranger ? tRanger(snd.ranger, '') : ''
  return (
    <div className="text-[13px] text-gray-300">
      {snd && (snd.kind || sndName) && (
        <p className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[13.5px] text-cyan-100">
          {snd.ranger && <RangerFace id={snd.ranger} size={26} />}
          {snd.kind && <span>{T(...snd.kind)}</span>}
          {sndName && <span className="text-white">{sndName}</span>}
        </p>
      )}
      {rec.op === 'res-first'
        ? <span>{T('ไฟล์แรกที่มีในรายการไฟล์', 'First file in the listing')} · {kb(r.size)}</span>
        : <span>{T('แพ็กเกจเปลี่ยน', 'Package changed')} · {r.prevSize !== null ? kb(r.prevSize) : '?'} → {kb(r.size)}</span>}
      {fl ? (
        <>
          <span className="text-gray-400"> · {T(`รูปใหม่ ${fl.nNew} · เปลี่ยน ${fl.nChanged}`, `${fl.nNew} new · ${fl.nChanged} changed images`)}{fl.nRemoved ? T(` · ลบ ${fl.nRemoved}`, ` · ${fl.nRemoved} removed`) : ''}</span>
          {fl.new.length > 0 && <ImageGrid folder={r.folder} names={fl.new} total={fl.nNew} label={T('ใหม่', 'New')} tone="text-sky-200" />}
          {fl.changed.length > 0 && <ImageGrid folder={r.folder} names={fl.changed} total={fl.nChanged} label={T('เปลี่ยน', 'Changed')} tone="text-amber-100" />}
        </>
      ) : r.ext === 'zip' && <span className="text-gray-500"> · {T('ไม่ได้เปิดดูไฟล์ข้างใน (รายงานเฉพาะว่าแพ็กเกจเปลี่ยน)', 'Contents not inspected (package change only)')}</span>}
    </div>
  )
}

/** รูปในแพ็กเกจที่เพิ่ม/เปลี่ยน — รูปจาก lerico /res/<folder>/<ชื่อไฟล์> (เป็นรุ่นล่าสุดของไฟล์นั้น) · ชื่อสกิล/ความสามารถถ้ารู้ */
function ImageGrid({ folder, names, total, label, tone }: { folder: string; names: string[]; total: number; label: string; tone: string }) {
  const { T, tSkill, tAbility } = useLanguage()
  const [all, setAll] = useState(false)
  const [view, setView] = useState<number | null>(null)
  const SHOW = 24
  const list = all ? names : names.slice(0, SHOW)
  const title = (n: string) => {
    const base = n.replace(/\.[a-z]+$/i, '')
    const sk = base.match(/^skill_icon_(.+)$/)
    const ab = base.match(/^(.+)_icon$/)
    const name = sk ? tSkill(sk[1], '') : folder === 'ability_icon' && ab ? tAbility(ab[1], '') : ''
    return name ? `${name} · ${n}` : n
  }
  return (
    <div className="mt-2">
      <p className={`text-[12px] font-semibold ${tone}`}>{label} {total}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {list.map((n, k) => (
          <button key={n} type="button" onClick={e => { e.stopPropagation(); setView(k) }} title={title(n)} aria-label={title(n)}
            className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-[#120a24] ring-1 ring-white/10 hover:ring-white/40">
            <Img src={`${LERICO_ORIGIN}/res/${folder}/${n}`} alt={n} className="max-h-full max-w-full object-contain"
              fallback={<span className="material-icons-round text-[18px] text-white/20">image</span>} />
          </button>
        ))}
        {names.length > SHOW && (
          <button type="button" onClick={() => setAll(v => !v)} className="h-12 rounded-lg bg-[#231840] px-3 text-[12px] text-gray-300 ring-1 ring-white/10 hover:bg-white/10">
            {all ? T('ย่อ', 'Less') : `+${names.length - SHOW}`}
          </button>
        )}
        {total > names.length && <span className="self-center text-[12px] text-gray-500">{T(`(แสดง ${names.length} จาก ${total})`, `(showing ${names.length} of ${total})`)}</span>}
      </div>
      {view !== null && (
        <ImageLightbox label={label} index={view} onClose={() => setView(null)}
          items={names.map(n => ({ src: `${LERICO_ORIGIN}/res/${folder}/${n}`, name: n, title: title(n) === n ? undefined : title(n).split(' · ')[0] }))} />
      )}
    </div>
  )
}
