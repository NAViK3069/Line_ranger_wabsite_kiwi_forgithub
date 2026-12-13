'use client'

/**
 * ป๊อปอัปฟังเสียงของเกม (ไฟล์ .ogg ในรายการทรัพยากร)
 * - เล่นจากไฟล์รุ่นนั้นตรงๆ (lerico /res/_raw/<โฟลเดอร์>/<ไฟล์>) · ไฟล์ที่เปลี่ยน = ฟังรุ่นก่อน/หลังได้
 * - เปิดอยู่ = พักเพลงพื้นหลังของเว็บ · ปิดแล้วเพลงกลับมาเอง
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useTRanger } from './RangerTile'
import { useSound } from '@/contexts/SoundContext'
import { holdBgm } from '@/components/BackgroundMusic'
import { LERICO_ORIGIN } from '@/lib/staticApi'
import type { UhRecord } from '@/lib/updateHistoryTypes'
import { RangerFace } from './UhParts'

export const isSoundRec = (rec: UhRecord) => rec.table === 'resource' && !!rec.res && /^(ogg|mp3|wav|m4a)$/i.test(rec.res.ext)
export const soundUrl = (folder: string, file: string) => `${LERICO_ORIGIN}/res/_raw/${folder}/${file}`

/** ชนิดเสียงจากชื่อไฟล์ (deck_ / attrd_ / skatt_ / sk2attrd_ …) + เรนเจอร์ในชื่อ */
export function soundInfo(name: string): { kind: [string, string] | null; ranger: string | null } {
  const base = name.replace(/\.[a-z0-9]+$/i, '')
  const ranger = base.match(/(u\d+[a-z]?-[a-z0-9]+)/)?.[1] ?? null
  const pre = base.split('_')[0]
  const kind: [string, string] | null =
    pre === 'deck' ? ['เสียงตอนจัดทีม', 'Team select voice']
      : /^sk2/.test(pre) ? ['เสียงสกิล 2', 'Skill 2 sound']
        : /^sk/.test(pre) ? ['เสียงสกิล', 'Skill sound']
          : /^att/.test(pre) ? ['เสียงโจมตี', 'Attack sound']
            : /^(bgm|music)/.test(pre) ? ['เพลงประกอบ', 'Music'] : null
  return { kind, ranger }
}

const fmtT = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

export default function SoundPopup({ rec, onClose }: { rec: UhRecord; onClose: () => void }) {
  const { T } = useLanguage()
  const tRanger = useTRanger()
  const { volume } = useSound()
  const r = rec.res!
  const versions = [
    ...(rec.src.prev ? [{ id: 'prev', label: T('ก่อนเปลี่ยน', 'Before'), file: rec.src.prev }] : []),
    { id: 'cur', label: rec.src.prev ? T('หลังเปลี่ยน', 'After') : T('ไฟล์นี้', 'This file'), file: rec.src.file },
  ]
  const [ver, setVer] = useState(versions[versions.length - 1].id)
  const file = versions.find(v => v.id === ver)!.file
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const [err, setErr] = useState(false)
  const [loop, setLoop] = useState(false)
  const info = soundInfo(rec.entity)

  // พักเพลงพื้นหลังตลอดที่ป๊อปอัปเปิด
  useEffect(() => holdBgm(), [])
  // ปุ่ม Esc · ล็อกการเลื่อนหน้า
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', onKey, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev }
  }, [onClose])
  // ระดับเสียง = ระดับเสียงหลักของเว็บ (ปิดเสียงเว็บอยู่ → ยังฟังได้ที่ 60%)
  useEffect(() => { if (audio.current) audio.current.volume = volume > 0 ? volume : 0.6 }, [volume, file])
  // เปลี่ยนรุ่น/เปิดป๊อปอัป = เล่นเลย (เปิดจากการกดของผู้ใช้ เบราว์เซอร์จึงอนุญาต)
  useEffect(() => {
    const a = audio.current
    if (!a) return
    a.currentTime = 0
    a.play().catch(() => setPlaying(false))
  }, [file])

  const toggle = () => {
    const a = audio.current
    if (!a) return
    if (a.paused) { if (a.ended) a.currentTime = 0; a.play().catch(() => {}) } else a.pause()
  }
  const name = info.ranger ? tRanger(info.ranger, '') : ''

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={rec.entity}
      className="uh-root fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-3" onClick={onClose}>
      <div className="w-full max-w-[440px] rounded-2xl bg-[#1a1530] p-4 ring-1 ring-white/10 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          {info.ranger
            ? <RangerFace id={info.ranger} size={52} popup={false} />
            : <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 ring-1 ring-cyan-300/30">
                <span className="material-icons-round text-[28px] text-cyan-200">music_note</span>
              </span>}
          <div className="min-w-0 flex-1">
            {info.kind && <p className="text-[12.5px] font-semibold text-cyan-200">{T(...info.kind)}</p>}
            <p className="break-words text-[16px] font-bold leading-snug text-white">{name || rec.entity}</p>
            {name && <p className="break-all font-mono text-[11.5px] text-gray-400">{rec.entity}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={T('ปิด', 'Close')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20">
            <span className="material-icons-round text-[22px]">close</span>
          </button>
        </div>

        {versions.length > 1 && (
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-[#140c27] p-1 ring-1 ring-white/10">
            {versions.map(v => (
              <button key={v.id} type="button" onClick={() => setVer(v.id)} aria-pressed={ver === v.id}
                className={`h-9 rounded-lg text-[13.5px] font-semibold ${ver === v.id ? 'bg-cyan-400/25 text-cyan-50 ring-1 ring-cyan-300/50' : 'text-gray-300 hover:bg-white/10'}`}>
                {v.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#140c27] p-3 ring-1 ring-white/10">
          <button type="button" onClick={toggle} disabled={err} aria-label={playing ? T('หยุดชั่วคราว', 'Pause') : T('เล่น', 'Play')}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-[#10202a] shadow-lg hover:bg-cyan-300 disabled:opacity-40">
            <span className="material-icons-round text-[34px]">{playing ? 'pause' : 'play_arrow'}</span>
          </button>
          <div className="min-w-0 flex-1">
            <input type="range" min={0} max={dur || 0} step={0.01} value={Math.min(t, dur || 0)} aria-label={T('ตำแหน่งเสียง', 'Seek')}
              onChange={e => { if (audio.current) audio.current.currentTime = Number(e.target.value) }}
              className="w-full accent-cyan-300" disabled={!dur} />
            <div className="mt-0.5 flex justify-between text-[12px] tabular-nums text-gray-400">
              <span>{fmtT(t)}</span>
              {err ? <span className="text-rose-300">{T('เล่นไฟล์นี้ไม่ได้', 'Cannot play this file')}</span> : <span>{fmtT(dur)}</span>}
            </div>
          </div>
          <button type="button" onClick={() => setLoop(v => !v)} aria-pressed={loop} title={T('เล่นวนซ้ำ', 'Loop')}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ${loop ? 'bg-cyan-400/25 text-cyan-100 ring-cyan-300/50' : 'bg-[#231840] text-gray-400 ring-white/10 hover:bg-white/10'}`}>
            <span className="material-icons-round text-[20px]">repeat</span>
          </button>
        </div>

        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[12px] text-gray-400">
          <span className="material-icons-round text-[15px] text-gray-500">music_off</span>
          {T('พักเพลงพื้นหลังของเว็บไว้ระหว่างฟัง', 'Site music is paused while listening')}
          <a href={soundUrl(r.folder, file)} target="_blank" rel="noopener noreferrer" className="ml-auto text-cyan-200/80 underline-offset-2 hover:underline">
            {T('เปิดไฟล์', 'Open file')}
          </a>
        </p>

        <audio ref={audio} src={soundUrl(r.folder, file)} preload="auto" loop={loop}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
          onTimeUpdate={e => { const a = e.currentTarget; setT(a.currentTime); if (Number.isFinite(a.duration)) setDur(a.duration) }}
          onDurationChange={e => { if (Number.isFinite(e.currentTarget.duration)) setDur(e.currentTarget.duration) }}
          onLoadedMetadata={e => { setDur(e.currentTarget.duration); setErr(false) }}
          onError={() => { setErr(true); setPlaying(false) }} />
      </div>
    </div>,
    document.body,
  )
}
