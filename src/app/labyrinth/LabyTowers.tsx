'use client'
// ====================================================
// ฉากป้อมศัตรูของด่านต่อสู้ Labyrinth (อนิเมชัน .sam แบบเดียวกับป้อมในโหมดอื่น)
//   NORMAL  ป้อมศัตรู 1 ป้อม
//   DUAL    ป้อมศัตรู 2 ป้อม — แถว A กับแถว B
//   HALF    แถว A = พอร์ทัลที่ศัตรูเกิด (guildraid_portal/viollet_portal ท่า idle_loop) · แถว B = ป้อมศัตรู
//   BOSS    บอสเขาวงกต (res/<unit>/<unit>-body.sam)
// ป้อม = labyrinth_battle_stage.enemyTowerCode (tw-laby02) — ข้อมูลรุ่นก่อน Daily Data ไม่มีช่องนี้ → ใช้ tw-laby02
// ====================================================

import type { LbStage } from '@/lib/labyrinth'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import { SamLoop } from '../infinity-tower/TowerLoading'
import { short, type Tfn } from '../main-stage/StageParts'

const LANE_TONE = {
  A: 'from-amber-300 to-orange-500 text-amber-950 shadow-[0_0_12px_rgba(251,191,36,0.6)]',
  B: 'from-sky-300 to-indigo-500 text-sky-950 shadow-[0_0_12px_rgba(56,189,248,0.6)]',
} as const

type Slot = { lane?: 'A' | 'B'; kind: 'tower' | 'spawn' }

function Lane({ slot, tower, hp, T, big }: { slot: Slot; tower: string; hp: number; T: Tfn; big: boolean }) {
  const spawn = slot.kind === 'spawn'
  return (
    <div className="relative flex min-w-0 flex-1 flex-col items-center justify-end">
      {/* เงาพื้น */}
      <span aria-hidden className="absolute bottom-[26px] h-3 w-[62%] rounded-[50%] bg-black/55 blur-[3px]" />
      {spawn && <span aria-hidden className="absolute bottom-[30px] h-10 w-[48%] rounded-[50%] bg-violet-500/35 blur-xl" />}
      <SamLoop key={`${tower}-${slot.kind}`} base={spawn ? 'guildraid_portal/viollet_portal' : `${tower}/${tower}-body`} clip={spawn ? 'idle_loop' : 'normal_idle'}
        className={`relative drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)] ${spawn ? 'mb-[16px] h-[78%] w-[80%]'
          : big ? 'mb-[18px] h-[82%] w-[80%]' : 'mb-[18px] h-[74%] w-[88%]'}`} />
      {/* ป้ายใต้ป้อม */}
      <span className="absolute bottom-1.5 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-black/65 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-white ring-1 ring-white/15 backdrop-blur-sm">
        {slot.lane && (
          <b className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-gradient-to-b font-[family-name:var(--font-line)] text-[12px] font-normal ${LANE_TONE[slot.lane]}`}>{slot.lane}</b>
        )}
        {!slot.lane && <span className="w-1" />}
        {spawn ? T('จุดเกิดศัตรู', 'Enemy spawn')
          : <>{T('ป้อมศัตรู', 'Enemy tower')}<span className="tabular-nums text-rose-200">{short(hp)}</span></>}
      </span>
    </div>
  )
}

export default function LabyTowers({ s, T, className = '' }: { s: LbStage; T: Tfn; className?: string }) {
  const tower = s.enemyTower || 'tw-laby02'
  const slots: Slot[] = s.type === 'DUAL' ? [{ lane: 'A', kind: 'tower' }, { lane: 'B', kind: 'tower' }]
    : s.type === 'HALF' ? [{ lane: 'A', kind: 'spawn' }, { lane: 'B', kind: 'tower' }]
    : [{ kind: 'tower' }]

  return (
    <div className={`relative overflow-hidden rounded-xl bg-[#0d0a24] ring-2 ring-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.5)] ${className}`}>
      {/* ฉากหลังสนาม (บันไดลอยในอวกาศ) + พื้น */}
      <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-80" style={{ backgroundImage: `url(${LERICO_ORIGIN}/res/labyrinth_battle/labyrinth_battle_bg.png)` }} />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-[#1d1340] via-[#1d1340]/70 to-transparent" />
      <div aria-hidden className="absolute inset-x-0 bottom-[30px] h-px bg-gradient-to-r from-transparent via-indigo-200/30 to-transparent" />

      {s.boss ? (
        <div className="relative flex h-full items-end justify-center">
          <span aria-hidden className="absolute bottom-[26px] h-4 w-[42%] rounded-[50%] bg-black/60 blur-[3px]" />
          <span aria-hidden className="absolute bottom-[30px] h-16 w-[40%] rounded-[50%] bg-red-500/25 blur-2xl" />
          <SamLoop key={s.boss.unit} base={`${s.boss.unit}/${s.boss.unit}-body`} clip="idle"
            className="relative mb-[10px] h-[92%] w-[70%] -scale-x-100 drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" />
        </div>
      ) : (
        <div className={`relative flex h-full items-stretch ${slots.length > 1 ? 'gap-1 px-2' : 'justify-center'}`}>
          {slots.length > 1 && <span aria-hidden className="absolute inset-y-3 left-1/2 w-px bg-gradient-to-b from-transparent via-white/20 to-transparent" />}
          {slots.map((sl, i) => <Lane key={i} slot={sl} tower={tower} hp={s.enemyTowerHp} T={T} big={slots.length === 1} />)}
        </div>
      )}
    </div>
  )
}
