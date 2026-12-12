'use client'

// ====================================================
// WorkerDownNotice — แถบแจ้งเมื่อเซิร์ฟเวอร์รูปเกม (Cloudflare Worker) ใช้โควตาฟรีของวันหมด
//   public/game-res.js ตรวจเจอ → window.__kiwiWorkerDown + event 'kiwi:worker-down'
//   โควตา Workers แพลนฟรี (100,000 ครั้ง/วัน) รีเซ็ตทุก 00:00 UTC → แสดงเป็นเวลาในเครื่องคนดู (ไทย = 07:00)
//   ปิดได้ (จำไว้ถึงรีเซ็ตรอบนั้น · sessionStorage)
// ====================================================

import { useEffect, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { tr } from '@/i18n/ui'
import { LOCALE } from '@/i18n/langs'

declare global {
  interface Window { __kiwiWorkerDown?: boolean }
}

/** 00:00 UTC ครั้งถัดไป */
const nextResetUtc = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))

export default function WorkerDownNotice() {
  const { lang } = useLanguage()
  const [down, setDown] = useState(false)
  const [hidden, setHidden] = useState(false)
  const reset = nextResetUtc()
  const key = `kiwi:worker-down-dismissed:${reset.toISOString().slice(0, 10)}`

  useEffect(() => {
    const on = () => setDown(true)
    if (window.__kiwiWorkerDown) on()
    window.addEventListener('kiwi:worker-down', on)
    try { if (sessionStorage.getItem(key)) setHidden(true) } catch { /* โหมดส่วนตัวบางเบราว์เซอร์ */ }
    return () => window.removeEventListener('kiwi:worker-down', on)
  }, [key])

  if (!down || hidden) return null

  // เวลาในเครื่องคนดู + ชื่อโซนเวลา (เช่น 07:00 GMT+7 / 7:00 AM PST)
  const local = new Intl.DateTimeFormat(lang === 'en' ? undefined : LOCALE[lang], { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(reset)
  const hours = Math.max(1, Math.ceil((reset.getTime() - Date.now()) / 3_600_000))
  const dismiss = () => { setHidden(true); try { sessionStorage.setItem(key, '1') } catch { /* ไม่เป็นไร */ } }

  return (
    <div role="status" className="fixed inset-x-2 bottom-3 z-[90] mx-auto max-w-xl rounded-2xl border border-amber-300/30 bg-[#2a1a08]/95 p-3 pr-10 text-[12.5px] leading-snug text-amber-50 shadow-[0_10px_30px_rgba(0,0,0,0.6)] backdrop-blur-sm sm:bottom-4 sm:text-[13px]">
      <p className="flex items-start gap-2">
        <span className="material-icons-round shrink-0 text-[20px] text-amber-300">schedule</span>
        <span>
          {tr('เซิร์ฟเวอร์รูปเกมใช้โควตาฟรีของวันนี้ครบแล้ว รูปและอนิเมชั่นบางส่วนอาจไม่ขึ้นชั่วคราว — จะกลับมาเองตอน', 'Our game-image server has used up today\'s free quota, so some images and animations may not load for now. It resets automatically at')}{' '}
          <b className="text-amber-200">{local}</b>{' '}
          {tr(`(00:00 UTC · อีกประมาณ ${hours} ชม.) ไม่ต้องทำอะไร`, `(00:00 UTC, in about ${hours} h). Nothing for you to do.`)}
        </span>
      </p>
      <button onClick={dismiss} aria-label={tr('ปิด', 'Close')} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-amber-200/70 hover:bg-white/10 hover:text-white">
        <span className="material-icons-round text-[18px]">close</span>
      </button>
    </div>
  )
}
