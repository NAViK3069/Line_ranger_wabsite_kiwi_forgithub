'use client'
// ====================================================
// SoundToggle — ปุ่มไอคอนเสียง + dropdown slider ปรับระดับเสียง
//   (วางซ้ายปุ่มเปลี่ยนภาษา)
// ====================================================

import { useState, useRef, useEffect } from 'react'
import { useSound } from '@/contexts/SoundContext'
import { useLanguage } from '@/contexts/LanguageContext'

interface SoundToggleProps {
  className?: string
  /** เปิดแถบปรับเสียงขึ้นด้านบน ชิดขวา (ใช้ในแถบควบคุมล่างของวิดีโอตอนเต็มจอ) */
  dropUp?: boolean
}

export default function SoundToggle({ className = '', dropUp = false }: SoundToggleProps) {
  const { volume, setVolume, toggleMute, bgmOn, setBgmOn, play } = useSound()
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const label = lang === 'th' ? 'ระดับเสียง' : 'Volume'
  const muteLabel = volume <= 0 ? (lang === 'th' ? 'เปิดเสียง' : 'Unmute') : (lang === 'th' ? 'ปิดเสียง' : 'Mute')

  // ปิด dropdown เมื่อคลิกข้างนอก
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [open])

  const pct = Math.round(volume * 100)
  const icon = volume <= 0 ? 'volume_off' : volume < 0.5 ? 'volume_down' : 'volume_up'

  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label="Sound volume"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`flex items-center justify-center w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 transition ${
          volume <= 0 ? 'text-gray-400' : 'text-white'
        }`}
      >
        <span className="material-icons-round text-lg">{icon}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Sound volume"
          className={`absolute ${dropUp ? 'right-0 bottom-full mb-1.5' : 'left-1/2 -translate-x-1/2 mt-1.5'} w-56 rounded-xl bg-gray-900/95 backdrop-blur border border-white/10 shadow-xl z-50 p-3.5`}
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-300">
              <span className="material-icons-round text-base text-purple-300">{icon}</span>
              {label}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-xs font-bold text-purple-300 tabular-nums">{pct}%</span>
              {/* ปิด/เปิดเสียง — จำระดับเดิมไว้ เปิดกลับได้ระดับเดิม (เงียบเอง: ปุ่มนี้ไม่มีเสียงคลิก) */}
              <button
                type="button"
                data-sound="none"
                onClick={() => {
                  const unmuting = volume <= 0
                  toggleMute()
                  if (unmuting) setTimeout(() => play('click_button.ogg'), 0)
                }}
                aria-pressed={volume <= 0}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition ${
                  volume <= 0 ? 'border-purple-400/60 bg-purple-500/25 text-purple-100' : 'border-white/15 bg-white/5 text-gray-300 hover:bg-white/10'
                }`}
              >
                <span className="material-icons-round text-sm">{volume <= 0 ? 'volume_up' : 'volume_off'}</span>
                {muteLabel}
              </button>
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={pct}
            onChange={(e) => setVolume(parseInt(e.target.value, 10) / 100)}
            // เล่นเสียงตัวอย่างเมื่อปล่อยนิ้ว → ได้ยินระดับที่ตั้ง
            onPointerUp={() => play('click_button.ogg')}
            onKeyUp={() => play('click_button.ogg')}
            className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-white/15 accent-purple-500"
            aria-label="Volume level"
          />

          {/* เพลงพื้นหลังของแต่ละโหมด — เปิด/ปิดแยกจากเสียงปุ่ม (จำค่าไว้) */}
          <button
            type="button"
            role="switch"
            aria-checked={bgmOn}
            onClick={() => setBgmOn(!bgmOn)}
            className="mt-3 w-full flex items-center justify-between gap-2 text-xs font-semibold text-gray-300"
          >
            <span className="flex items-center gap-1.5">
              <span className={`material-icons-round text-base ${bgmOn ? 'text-purple-300' : 'text-gray-500'}`}>{bgmOn ? 'music_note' : 'music_off'}</span>
              {lang === 'th' ? 'เพลงพื้นหลัง' : 'Background music'}
            </span>
            <span className={`relative inline-block w-8 h-[18px] rounded-full transition-colors ${bgmOn ? 'bg-purple-500' : 'bg-white/15'}`}>
              <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${bgmOn ? 'left-[16px]' : 'left-[2px]'}`} />
            </span>
          </button>
        </div>
      )}
    </div>
  )
}
