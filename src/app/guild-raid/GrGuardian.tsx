'use client'

// ====================================================
// รายละเอียดผู้พิทักษ์ 1 ด่าน — ฉากต่อสู้ของเกม + อนิเมชันผู้พิทักษ์ · ค่าพลังตามดาว/เลเวล · สกิล · รางวัล · ลูกน้องตามช่วง
//   ข้อมูลลูกน้อง: /api/guild-raid/<stage> (โหลดตอนเลือกด่าน)
// ====================================================

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/staticApi'
import type { TEnemy } from '@/lib/infinityTower'
import type { MainStageDetail } from '@/lib/mainStage'
import type { GrGuardian, GrStage, GuildRaidIndex } from '@/lib/guildRaid'
import { GameIcon } from '../infinity-tower/atlas'
import TowerEnemyPopup from '../infinity-tower/TowerEnemyPopup'
import { EnemySkeleton, SamLoop } from '../infinity-tower/TowerLoading'
import { Chip, EnemyList, fmt, H, RewardList, triggerText, TRIGGER_TONE, tx, TYPE_ICON, type L, type Tfn } from '../main-stage/StageParts'
import { COUNTER_OF, ElIcon, gradeSprite, elName, EL_RING, IC, MISSION_IMG, Stars, statsAt } from './GrParts'
import { SFX } from '@/contexts/SoundContext'
import SkillDetailSheet from '@/components/SkillDetailSheet'

const StageScene = dynamic(() => import('../main-stage/StageScene'), { ssr: false })

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`

export default function GrGuardianPanel({ data, stage, lang, T, badge }: {
  data: GuildRaidIndex; stage: GrStage; lang: L; T: Tfn; badge?: React.ReactNode
}) {
  const g = data.guardians[stage.guardian]
  const [grade, setGrade] = useState(1)
  const [level, setLevel] = useState(1)
  const [detail, setDetail] = useState<MainStageDetail | null>(null)
  const [err, setErr] = useState(false)
  const [enemy, setEnemy] = useState<TEnemy | null>(null)

  // เปลี่ยนด่าน → กลับไป ★1 Lv.1 (ผู้พิทักษ์ของเรดเริ่มที่เลเวล 1 ทุกสัปดาห์)
  useEffect(() => { setGrade(1); setLevel(1) }, [stage.code])
  useEffect(() => {
    let live = true
    setDetail(null); setErr(false)
    apiFetch(`/api/guild-raid/${stage.code}`).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: MainStageDetail) => { if (live) setDetail(d) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [stage.code])

  if (!g) return null
  const counter = COUNTER_OF[g.element]
  const sprite = gradeSprite(g, grade)   // ภาพเปลี่ยนตามดาวที่เลือก

  return (
    <section className="rounded-2xl border border-white/10 bg-[#1a1018]/95 overflow-hidden">
      {/* ── หัว: ฉากต่อสู้ของเกม + ผู้พิทักษ์ ── */}
      <div className="relative flex min-h-[180px] flex-col justify-end overflow-hidden bg-[#1b1010] sm:min-h-[220px]">
        {stage.bg && <StageScene bg={stage.bg} field={stage.distance ?? 825} seed={stage.code} />}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 sm:left-4">
          {badge}
          <Chip label={T('ธาตุของผู้พิทักษ์', 'Guardian element')}><ElIcon el={g.element} className="ml-1 h-4 w-4" />{elName(g.element, T)}</Chip>
          {TYPE_ICON[g.type] && (
            <Chip label={T('ประเภท', 'Type')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={TYPE_ICON[g.type]} alt={g.type} className="ml-1 h-4 w-4" />{g.type}
            </Chip>
          )}
        </div>
        <div className="relative flex flex-1 items-end gap-3 px-3 pb-3 pt-14 sm:px-4 sm:pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{stage.code} · GUARDIAN</p>
            <h3 className="font-[family-name:var(--font-line)] text-[24px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] sm:text-[30px]">{tx(g.name, lang)}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Chip label={T('ตัวคูณ HP ของด่าน (ไฟล์เกม)', 'Stage HP multiplier (game file)')}><span className="pl-1.5 text-[11px] font-bold text-rose-300">HP</span>×{fmt(stage.mul.hp)}</Chip>
              <Chip label={T('ตัวคูณพลังโจมตีของด่าน (ไฟล์เกม)', 'Stage ATK multiplier (game file)')}><span className="pl-1.5 text-[11px] font-bold text-amber-300">ATK</span>×{fmt(stage.mul.atk)}</Chip>
              <Chip label={T('ตัวคูณพลังป้องกันของด่าน (ไฟล์เกม)', 'Stage DEF multiplier (game file)')}><span className="pl-1.5 text-[11px] font-bold text-sky-300">DEF</span>×{fmt(stage.mul.def)}</Chip>
              {stage.distance != null && <Chip label={T('ระยะสนาม', 'Field length')}><span className="pl-1.5 text-[11px] text-gray-300">{T('ระยะ', 'Distance')}</span>{fmt(stage.distance)}</Chip>}
            </div>
          </div>
          <SamLoop key={sprite} base={`${sprite}/${sprite}-body`} clip="idle"
            className="shrink-0 -mb-1 h-[120px] w-[130px] -scale-x-100 drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)] sm:h-[170px] sm:w-[190px]" />
        </div>
      </div>

      <div className="space-y-4 p-3 sm:p-4">
        {/* คำโปรยของผู้พิทักษ์ (ข้อความเกม) + ธาตุที่แนะนำ */}
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_260px]">
          {tx(g.desc, lang) && <p className="rounded-xl bg-white/[0.04] p-3 text-[12.5px] leading-relaxed text-gray-300 ring-1 ring-white/10">{tx(g.desc, lang).replace(/^\*[^*]*\*\s*/, '')}</p>}
          {counter && (
            <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/10 p-3 ring-1 ring-emerald-300/25">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/30 ring-2 ${EL_RING[counter]}`}><ElIcon el={counter} className="h-6 w-6" /></span>
              <span className="text-[12.5px] leading-tight">
                <b className="text-emerald-200">{T(`แนะนำเรนเจอร์ธาตุ${elName(counter, T)}`, `Bring ${elName(counter, T)} Rangers`)}</b>
                <span className="block text-gray-300">{T(`ชนะทางผู้พิทักษ์ธาตุ${elName(g.element, T)}`, `Strong against ${elName(g.element, T)}`)}</span>
              </span>
            </div>
          )}
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <StatPanel g={g} grade={grade} level={level} onGrade={n => { setGrade(n); setLevel(l => Math.min(l, g.grades[n - 1]?.maxLevel ?? l)) }} onLevel={setLevel} T={T} lang={lang} />
          <SkillPanel g={g} grade={grade} level={level} lang={lang} T={T} />
        </div>

        {/* รางวัลของด่าน */}
        <div className="grid gap-3 md:grid-cols-3">
          <RewardCard img={MISSION_IMG.last} icon={IC.last} title={tx(data.ui.GUILD_RAID_ENTER_LAST_ATTACK, lang) || T('ตีปิด', 'Last Attack')}
            desc={tx(data.ui.raid_lastattack_content, lang)}>
            {stage.lastAttack && <RewardList list={[stage.lastAttack]} data={data} lang={lang} />}
          </RewardCard>
          <RewardCard img={MISSION_IMG.first} icon={IC.first} title={tx(data.ui.GUILD_RAID_ENTER_FIRST_ATTACK, lang) || T('ตีแรก', 'First Attack')}
            desc={tx(data.ui.raid_firstattack_content, lang)} />
          <RewardCard img={MISSION_IMG.maxDamage} icon={IC.trophy} title={tx(data.ui.GUILD_RAID_ENTER_HIGHEST_DAMAGE, lang) || T('ดาเมจสูงสุด', 'Highest Damage')}
            desc={tx(data.ui.raid_maxdamage_content, lang)} />
        </div>
        {stage.exp != null && (
          <p className="flex items-center gap-1.5 text-[12px] text-gray-400">
            <GameIcon icon={IC.info} className="h-4 w-3" />
            {T(`ล้มผู้พิทักษ์ตัวนี้ได้ = EXP กิลด์ +${fmt(stage.exp)} และเลเวลผู้พิทักษ์ของกิลด์ขึ้น`, `Defeating this Guardian = Guild EXP +${fmt(stage.exp)} and the guild's Guardian levels up`)}
          </p>
        )}

        {/* ลูกน้องตามช่วง */}
        <section>
          <H>{T('ลูกน้องของผู้พิทักษ์', 'Guardian minions')} · {stage.enemyCount}</H>
          {err && <p className="text-sm text-rose-300">{T('โหลดศัตรูไม่ได้', 'Could not load enemies')}</p>}
          {!detail && !err && <EnemySkeleton />}
          {detail && (
            <ol className="space-y-3">
              {detail.waves.filter(w => w.enemies.length).map((w, i) => (
                <li key={i} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
                  <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold ring-1 ${TRIGGER_TONE[w.trigger] ?? TRIGGER_TONE.SPECIAL}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1 text-[13px] text-white">{w.trigger === 'ENEMY_HP' ? T(`เมื่อ HP ผู้พิทักษ์เหลือ ${w.value}%`, `When the Guardian drops to ${w.value}% HP`) : triggerText(w, T)}</span>
                    {w.delay > 0 && <span className="shrink-0 text-[11px] text-gray-400">+{w.delay}{T(' วิ', 's')}</span>}
                    <span className="shrink-0 rounded-full bg-white/10 px-1.5 text-[11px] leading-5 tabular-nums text-gray-300">{w.enemies.length}</span>
                  </div>
                  <EnemyList list={w.enemies} lang={lang} T={T} onEnemy={setEnemy} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      {enemy && <TowerEnemyPopup enemy={enemy} name={tx(enemy.name, lang)} bossLabel={T('บอส', 'Boss')} T={T} onClose={() => setEnemy(null)} />}
    </section>
  )
}

// ── ค่าพลังตามดาว/เลเวล ──
function StatPanel({ g, grade, level, onGrade, onLevel, T, lang }: {
  g: GrGuardian; grade: number; level: number; onGrade: (n: number) => void; onLevel: (n: number) => void; T: Tfn; lang: L
}) {
  const gr = g.grades[grade - 1] ?? g.grades[0]
  const s = useMemo(() => statsAt(gr, level), [gr, level])
  const rows: [string, string][] = [
    ['HP', fmt(s.hp)],
    [T('พลังโจมตี', 'ATK'), fmt(s.atk)],
    ...(s.satk ? [[T('พลังโจมตีเวท', 'Magic ATK'), fmt(s.satk)] as [string, string]] : []),
    [T('ป้องกันกายภาพ', 'Phys DEF'), fmt(s.def)],
    [T('ป้องกันเวท', 'Magic DEF'), fmt(s.sdef)],
    [T('โอกาสคริติคอล', 'Crit rate'), pct(gr.crit)],
    [T('ความแรงคริติคอล', 'Crit damage'), `×${gr.critRatio}`],
    [T('หลบการโจมตี', 'Evasion'), pct(gr.avoid)],
    [T('หลบทักษะ', 'Skill evasion'), pct(gr.skillAvoid)],
    [T('ต้านทานทักษะ', 'Skill resist'), pct(gr.skillResist)],
    [T('ระยะโจมตี', 'Range'), fmt(g.range)],
    [T('ความเร็วเดิน', 'Move speed'), fmt(g.speed)],
  ]
  return (
    <section className="rounded-xl border border-rose-300/20 bg-gradient-to-br from-rose-500/[0.10] to-transparent p-3">
      <H icon={IC.star}>{T('ค่าพลังผู้พิทักษ์', 'Guardian stats')}</H>
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label={T('ระดับดาว', 'Grade')}>
        {g.grades.map(x => (
          <button key={x.grade} data-sound={SFX.tab} onClick={() => onGrade(x.grade)} aria-pressed={grade === x.grade}
            className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[12px] font-semibold ring-1 transition-colors ${grade === x.grade ? 'bg-amber-400/25 text-amber-50 ring-amber-300/60' : 'bg-black/25 text-gray-300 ring-white/10 hover:bg-white/10'}`}>
            <GameIcon icon={IC.star} size={14} />{x.grade}
          </button>
        ))}
      </div>
      <label className="mb-3 block">
        <span className="mb-1 flex items-center justify-between text-[12px] text-gray-300">
          <span className="flex items-center gap-1.5"><Stars n={grade} size={12} /><span>{T('เลเวล', 'Level')}</span></span>
          <span className="font-[family-name:var(--font-line)] text-[16px] tabular-nums text-white">Lv.{Math.min(level, gr.maxLevel)}<span className="text-[11px] text-gray-400">/{gr.maxLevel}</span></span>
        </span>
        <input type="range" min={1} max={gr.maxLevel} value={Math.min(level, gr.maxLevel)} onChange={e => onLevel(Number(e.target.value))}
          className="w-full accent-rose-400" aria-label={T('เลเวลผู้พิทักษ์', 'Guardian level')} />
      </label>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] sm:text-[12.5px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-0.5">
            <dt className="truncate text-gray-400">{k}</dt>
            <dd className="font-semibold tabular-nums text-white">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] leading-snug text-amber-100/85">
        <GameIcon icon={IC.info} className="mt-0.5 h-4 w-3 shrink-0" />
        {T(
          `ค่าพลังพื้นฐานของผู้พิทักษ์จากไฟล์เกม (${tx(g.name, lang)} ★${grade} Lv.${Math.min(level, gr.maxLevel)}) · ในกิลด์เรดเกมคูณเพิ่มด้วยตัวคูณของด่าน และเลเวลของผู้พิทักษ์ขึ้นทุกครั้งที่กิลด์ล้มได้ (รีเซ็ตทุกสัปดาห์) — เลเวลที่ใช้จริงเซิร์ฟเวอร์เป็นคนกำหนด`,
          `Base Guardian stats from the game files (${tx(g.name, lang)} ★${grade} Lv.${Math.min(level, gr.maxLevel)}). In the raid the game also applies the stage multipliers, and the Guardian levels up each time the guild defeats it (reset weekly). The level actually used is set by the server.`,
        )}
      </p>
    </section>
  )
}

// ── สกิล ──
function SkillPanel({ g, grade, level, lang, T }: { g: GrGuardian; grade: number; level: number; lang: L; T: Tfn }) {
  const [open, setOpen] = useState<string | null>(null)
  const hasDetail = g.skills.some(s => s.game)
  const label = (slot: number) => (slot === 3 ? T('พาสซีฟ', 'Passive') : T(`สกิล ${slot}`, `Skill ${slot}`))
  return (
    <section className="rounded-xl border border-violet-300/20 bg-gradient-to-br from-violet-500/[0.12] to-transparent p-3">
      <H>{T('สกิลของผู้พิทักษ์', 'Guardian skills')}</H>
      {hasDetail && <p className="-mt-1 mb-2 text-[11px] text-gray-400">{T('กดที่สกิลเพื่อดูรายละเอียดค่าสกิล', 'Tap a skill for its full details')}</p>}
      <ul className="space-y-2">
        {g.skills.map(s => (
          <li key={s.code}>
          <button type="button" disabled={!s.game} data-sound={SFX.tab} onClick={() => setOpen(s.code)}
            className="flex w-full items-start gap-2.5 rounded-lg bg-black/25 p-2 text-left ring-1 ring-white/10 transition-colors enabled:hover:bg-violet-400/10 enabled:hover:ring-violet-300/40">
            {s.icon
              ? <GameIcon icon={{ url: s.icon }} size={44} className="shrink-0 rounded-lg" />
              : <span className="h-11 w-11 shrink-0 rounded-lg bg-white/[0.06]" />}
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded px-1.5 text-[10.5px] font-bold leading-5 ${s.slot === 3 ? 'bg-sky-400/20 text-sky-100' : 'bg-violet-400/25 text-violet-50'}`}>{label(s.slot)}</span>
                <b className="text-[13.5px] text-white">{tx(s.name, lang)}</b>
              </p>
              {tx(s.desc, lang) && <p className="mt-0.5 text-[12px] leading-snug text-gray-300">{tx(s.desc, lang)}</p>}
              {s.slot !== 3 && (s.probability != null || s.delay != null) && (
                <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-gray-400">
                  {s.probability != null && <span className="rounded-full bg-white/[0.06] px-2 leading-5">{T('โอกาสใช้', 'Chance')} <b className="text-gray-100">{pct(s.probability)}</b></span>}
                  {s.delay != null && s.delay > 0 && <span className="rounded-full bg-white/[0.06] px-2 leading-5">{T('ใช้ได้หลัง', 'Ready after')} <b className="text-gray-100">{s.delay}{T(' วิ', 's')}</b></span>}
                </p>
              )}
            </div>
            {s.game && <span className="material-icons-round shrink-0 self-center text-[20px] text-gray-400">chevron_right</span>}
          </button>
          </li>
        ))}
      </ul>
      {open && (
        <SkillDetailSheet kind="skill" focusCode={open} grade={grade} level={level} onClose={() => setOpen(null)}
          skills={g.skills.map(s => ({
            slot: s.slot === 3 ? 'passive' : `skill${s.slot}`, code: s.code, name: tx(s.name, lang), description: tx(s.desc, lang),
            iconUrl: s.icon ?? '', game: s.game, castSec: null,
          }))} />
      )}
    </section>
  )
}

function RewardCard({ img, icon, title, desc, children }: { img: string; icon: Parameters<typeof GameIcon>[0]['icon']; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-xl border border-amber-300/20 bg-gradient-to-br from-amber-400/[0.10] to-transparent p-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" className="h-12 w-12 shrink-0 rounded-lg" draggable={false} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[13px] font-semibold text-amber-50"><GameIcon icon={icon} size={18} />{title}</p>
        {desc && <p className="text-[11.5px] leading-snug text-gray-300">{desc}</p>}
        {children && <div className="mt-1.5">{children}</div>}
      </div>
    </div>
  )
}

