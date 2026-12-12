'use client'
// ====================================================
// LanguageSwitcher — เลือกภาษา (EN / TH / ID / KO / 繁中 / JA)
// ปุ่ม/เมนูเป็นธีมของเว็บ · ธง + ชื่อภาษาใช้รูปจากเกม (hd/popup/setting_language_popup_ui — ไฟล์บนเว็บเรา ไม่ผ่าน Worker)
// มือถือ: ปุ่มแสดงธง + ตัวย่อ · จอใหญ่: ธง + ชื่อเต็ม
// ====================================================

import { useState, useRef, useEffect } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { HTML_LANG, LANG_LABELS, LANG_SHORT, LANGS, type Lang } from '@/i18n/langs'
import { useSound } from '@/contexts/SoundContext'
import SoundToggle from '@/components/SoundToggle'

// ── ชีตของเกม (ไม่มีชิ้นหมุน) ──
const SHEET = '/gameres/hd/popup/setting_language_popup_ui.png'
const SHEET_W = 496, SHEET_H = 296
type Rect = [number, number, number, number]
/** ธง + ชื่อภาษา ตัวสีขาว (setting_languge_btn_normal_<ภาษา>) — ธงอยู่ซ้ายสุด 51×36 ทุกภาษา */
const LABEL: Record<Lang, Rect> = {
  en: [5, 213, 158, 36],
  th: [177, 129, 160, 36],
  id: [5, 79, 164, 44],
  ko: [345, 111, 146, 36],
  zh: [169, 213, 158, 36],
  ja: [343, 153, 148, 36],
}
/** ธงอย่างเดียว (ตัดซ้ายของป้าย · อินโดป้ายสูง 44 ธงเลื่อนลง 4) */
const flagOf = (l: Lang): Rect => { const [x, y, , h] = LABEL[l]; return [x, y + (h - 36) / 2, 51, 36] }

function Sprite({ r, h, className = '' }: { r: Rect; h: number; className?: string }) {
  const [x, y, w, rh] = r
  const k = h / rh
  return (
    <span aria-hidden className={`block shrink-0 ${className}`} style={{
      width: Math.round(w * k), height: h,
      backgroundImage: `url(${SHEET})`,
      backgroundSize: `${SHEET_W * k}px ${SHEET_H * k}px`,
      backgroundPosition: `-${x * k}px -${y * k}px`,
      backgroundRepeat: 'no-repeat',
    }} />
  )
}

interface LanguageSwitcherProps {
  className?: string
}

export default function LanguageSwitcher({ className = '' }: LanguageSwitcherProps) {
  const { lang, setLang, loading } = useLanguage()
  const { play } = useSound()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // ปิดเมนูเมื่อคลิกข้างนอก / กด Esc
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('mousedown', onClick); window.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* ปุ่มเปิด/ปิดเสียง — ซ้ายของปุ่มเปลี่ยนภาษา */}
      <SoundToggle />

      <div ref={ref} className="relative inline-block">
        <button
          type="button"
          onClick={() => { play('click_global.ogg'); setOpen(o => !o) }}
          className={`flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border text-white text-sm font-semibold transition ${
            open ? 'bg-white/20 border-purple-400/60' : 'bg-white/10 hover:bg-white/20 border-white/15'
          }`}
          aria-label="Change language"
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <Sprite r={flagOf(lang)} h={18} className="rounded-[3px]" />
          <span className="sm:hidden" lang={HTML_LANG[lang]}>{LANG_SHORT[lang]}</span>
          <span className="hidden sm:inline" lang={HTML_LANG[lang]}>{LANG_LABELS[lang]}</span>
          {loading
            ? <span className="material-icons-round text-base animate-spin opacity-80">refresh</span>
            : <span className={`material-icons-round text-sm opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}>expand_more</span>}
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Language"
            className="absolute right-0 mt-1.5 z-50 w-max p-1 rounded-xl bg-gray-900/95 backdrop-blur border border-white/10 shadow-xl shadow-black/40"
          >
            {LANGS.map((l) => {
              const on = l === lang
              return (
                <button
                  key={l}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => { play('click_global.ogg'); setLang(l); setOpen(false) }}
                  className={`flex items-center gap-2 w-full h-10 pl-2 pr-1.5 rounded-lg text-left transition ${
                    on ? 'bg-purple-500/30 ring-1 ring-inset ring-purple-400/50' : 'hover:bg-white/10'
                  }`}
                >
                  <Sprite r={LABEL[l]} h={l === 'id' ? 27 : 22} className={on ? '' : 'opacity-90'} />
                  <span className="sr-only" lang={HTML_LANG[l]}>{LANG_LABELS[l]}</span>
                  <span className="flex-1" />
                  <span className={`material-icons-round text-base ${on ? 'text-purple-300' : 'invisible'}`}>check</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
