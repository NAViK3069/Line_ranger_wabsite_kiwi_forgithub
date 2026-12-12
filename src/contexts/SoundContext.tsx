'use client'
// ====================================================
// SoundContext — ระดับเสียง (volume) + helper เล่นเสียง UI
//   • volume 0..1 เก็บใน localStorage ('sound-volume'), ค่าเริ่มต้น 0.1 (10%) — ผู้ใช้ปรับขึ้นเองได้
//   • play(name, vol) เล่นไฟล์จาก /public/sound/<name> ที่ระดับ volume*vol
//     (ข้ามถ้า volume = 0); สร้าง Audio ใหม่ทุกครั้ง → เล่นทับกันได้
//     ไฟล์เดียวกันซ้ำภายใน 50ms = เล่นครั้งเดียว (กันเสียงซ้อนจากคลิกเดียวที่มีทั้ง handler + UiClickSound)
//   • tick() เสียงสไลเดอร์ (ch_expup ของเกม) — throttle ~1 ครั้ง/70ms ระหว่างลาก ไม่รัว
//   • SFX = ชื่อไฟล์เสียงตามชนิดการกระทำ — การกระทำแบบเดียวกันใช้เสียงเดียวกันทั้งเว็บ
//   • mute: toggleMute() ปิด/เปิดเสียง — จำระดับก่อนปิดไว้ ('sound-volume-prev') เปิดกลับได้ระดับเดิม
//   • bgmOn: เปิด/ปิดเพลงพื้นหลัง (ตัวเล่นอยู่ที่ components/BackgroundMusic.tsx — ดังเป็น 75% ของ volume หลัก)
//   • playedWithin(ms): มีเสียงใดเล่นไปเมื่อไม่กี่ ms ก่อนไหม — เสียงคลิกทั่วไป (fallback) ใช้เพื่อไม่ซ้อนกับเสียงเฉพาะ
//   • preload เบาๆ: หลังผู้ใช้แตะหน้าเว็บครั้งแรก โหลดไฟล์คลิกที่ใช้บ่อยเข้าแคช (ไม่มีเสียงก่อนผู้ใช้ interact)
// ====================================================

import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'

/** เสียง UI จากไฟล์ของเกม (public/sound/) — การกระทำชนิดเดียวกันใช้ไฟล์เดียวกันทั้งเว็บ */
export const SFX = {
  click: 'click_global.ogg',          // ปุ่ม/ตัวเลือกทั่วไป
  tab: 'ch_swap.ogg',                 // สลับแท็บ/หมวด (เสียงสลับตัวละครในทีมของเกม — สั้น 0.08s)
  tick: 'ch_expup.ogg',               // สไลเดอร์/ปุ่ม +/− (เสียงหลอด EXP ขึ้นของเกม — 0.07s)
  max: 'levelup_result.ogg',          // ตั้งค่าเป็นสูงสุด / เลเวลขึ้น
  reset: 'click_cancel.ogg',          // รีเซ็ต/ล้างค่า
  open: 'click_collect.ogg',          // เปิด popup รายละเอียด
  close: 'click_collect_cancel.ogg',  // ปิด popup รายละเอียด
  select: 'ui_click_go.ogg',          // เลือกด่าน/สเตจ/ชั้น/ไอเท็มในรายการ (เสียง "ไป" สั้นๆ ของ UI ใหม่ในเกม)
  place: 'click_collect_unit.ogg',    // วาง/เพิ่มเรนเจอร์ลงช่อง (เทียร์ลิสต์ · ทีมใน Lobby)
  pick: 'ch_swap.ogg',                // หยิบเรนเจอร์ขึ้นมาลาก
  saved: 'eventstage_item_get.ogg',   // บันทึกรูป/ไฟล์ · คัดลอกสำเร็จ (เสียงเก็บไอเท็มในด่านอีเวนต์)
  reward: 'get_item.ogg',             // เปิดดูรางวัล
  error: 'ui_click_lock.ogg',         // ทำไม่ได้/ผิดพลาด/ปุ่มล็อก
  denied: 'click_button_deac.ogg',    // ปุ่มที่ยังกดไม่ได้
} as const

/** เสียงเข้าโหมดจากเมนูหน้าแรก — ใช้เสียงปุ่มเข้าโหมดนั้นของเกมจริง (ตัดเหลือ ≤2 วิ) */
export const NAV_SFX: Record<string, string> = {
  '/gacha-ranger': 'click_gacha.ogg',
  '/main-stage': 'click_mainstage.ogg',
  '/special-stage': 'click_spstage.ogg',
  '/advent-stage': 'click_special.ogg',
  '/event-stage': 'click_eventstage.ogg',
  '/labyrinth': 'click_labyrinth.ogg',
  '/spacetrain': 'click_SpaceTrain.ogg',
  '/rangers-pass': 'click_mission.ogg',
  '/machine-upgrade-book': 'click_ui_wood.ogg',
  '/guild-raid': 'click_guildraid.ogg',
  '/infinity-tower': 'click_endless.ogg',
}

interface SoundContextValue {
  volume: number                                   // 0..1
  setVolume: (v: number) => void
  /** เพลงพื้นหลัง (BGM) เปิดอยู่ไหม — จำใน localStorage ('bgm-enabled'), ค่าเริ่มต้นเปิด */
  bgmOn: boolean
  setBgmOn: (on: boolean) => void
  /** ปิดเสียง ↔ เปิดกลับระดับเดิม */
  toggleMute: () => void
  /** มีเสียงเล่นไปภายใน ms ล่าสุดไหม (กันเสียงคลิกทั่วไปซ้อนเสียงเฉพาะ) */
  playedWithin: (ms: number) => boolean
  play: (name: string, vol?: number) => void
  // เล่นไฟล์จาก URL เต็ม (เช่นเสียงท่าของเรนเจอร์บน lerico) — ใช้ระดับเสียงหลักชุดเดียวกับ play
  playUrl: (url: string, vol?: number) => void
  // เล่นแบบวนซ้ำ (เช่น เสียงกล่อง idle) — คืนฟังก์ชันหยุด; null ถ้าเล่นไม่ได้ (muted)
  //   overlapSec > 0 → เริ่มรอบใหม่ก่อนรอบปัจจุบันจบ overlapSec วินาที (เล่นซ้อนต่อเนื่อง)
  playLoop: (name: string, vol?: number, overlapSec?: number) => (() => void) | null
  // เสียงติ๊กของสไลเดอร์ — เรียกได้ทุก onChange (throttle ในตัว)
  tick: () => void
}

const DEFAULT_VOLUME = 0.1
const STORAGE_KEY = 'sound-volume'
const PREV_KEY = 'sound-volume-prev'
const BGM_KEY = 'bgm-enabled'
// ไฟล์ที่กดบ่อย — โหลดเข้าแคชหลัง interact ครั้งแรก (ไฟล์ละ 4–18 KB)
const PRELOAD = ['click_global.ogg', 'ch_swap.ogg', 'ui_click_go.ogg', 'click_collect.ogg', 'click_collect_cancel.ogg', 'click_collect_unit.ogg']

const SoundContext = createContext<SoundContextValue>({
  volume: DEFAULT_VOLUME,
  setVolume: () => {},
  toggleMute: () => {},
  bgmOn: true,
  setBgmOn: () => {},
  playedWithin: () => false,
  play: () => {},
  playUrl: () => {},
  playLoop: () => null,
  tick: () => {},
})

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME)
  const [bgmOn, setBgmOnState] = useState(true)

  // hydrate จาก localStorage (client เท่านั้น — กัน SSR mismatch)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw !== null) {
        const n = parseFloat(raw)
        if (!isNaN(n)) setVolumeState(clamp01(n))
      }
      if (localStorage.getItem(BGM_KEY) === '0') setBgmOnState(false)
    } catch { /* ignore */ }
  }, [])

  // ref ให้ play อ่านค่า volume ล่าสุดโดยไม่ต้อง re-create callback
  const volumeRef = useRef(volume)
  useEffect(() => { volumeRef.current = volume }, [volume])

  const setVolume = useCallback((v: number) => {
    const next = clamp01(v)
    setVolumeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, String(next))
      if (next > 0) localStorage.setItem(PREV_KEY, String(next))
    } catch { /* ignore */ }
  }, [])

  const setBgmOn = useCallback((on: boolean) => {
    setBgmOnState(on)
    try { localStorage.setItem(BGM_KEY, on ? '1' : '0') } catch { /* ignore */ }
  }, [])

  const toggleMute = useCallback(() => {
    if (volumeRef.current > 0) {
      try { localStorage.setItem(PREV_KEY, String(volumeRef.current)) } catch { /* ignore */ }
      setVolume(0)
      return
    }
    let prev = DEFAULT_VOLUME
    try {
      const n = parseFloat(localStorage.getItem(PREV_KEY) ?? '')
      if (n > 0) prev = clamp01(n)
    } catch { /* ignore */ }
    volumeRef.current = prev
    setVolume(prev)
  }, [setVolume])

  // preload เบาๆ หลัง interact ครั้งแรก (ไม่เล่นเสียง — แค่ให้ไฟล์อยู่ในแคช คลิกแรกจะไม่ดีเลย์)
  useEffect(() => {
    const warm = () => {
      if (volumeRef.current <= 0) return
      window.removeEventListener('pointerdown', warm)
      for (const f of PRELOAD) {
        try { const a = new Audio(); a.preload = 'auto'; a.src = `/sound/${f}` } catch { /* ignore */ }
      }
    }
    window.addEventListener('pointerdown', warm, { passive: true })
    return () => window.removeEventListener('pointerdown', warm)
  }, [])

  // เวลาเล่นล่าสุดต่อไฟล์ — กันไฟล์เดียวกันซ้อนจากคลิกเดียว
  const lastPlayedRef = useRef(new Map<string, number>())
  // เวลาเล่นล่าสุดของเสียงใดๆ — ให้ fallback click รู้ว่ามีเสียงเฉพาะเล่นไปแล้ว
  const lastAnyRef = useRef(-1e9)
  const playedWithin = useCallback((ms: number) => performance.now() - lastAnyRef.current < ms, [])

  const playUrl = useCallback((url: string, vol = 1) => {
    const master = volumeRef.current
    if (master <= 0 || typeof window === 'undefined') return
    const now = performance.now()
    const last = lastPlayedRef.current.get(url)
    if (last !== undefined && now - last < 50) return
    lastPlayedRef.current.set(url, now)
    lastAnyRef.current = now
    try {
      const audio = new Audio(url)
      audio.volume = clamp01(master * vol)
      audio.play().catch(() => { /* autoplay policy / ยังไม่ interact */ })
    } catch { /* ignore */ }
  }, [])

  const play = useCallback((name: string, vol = 1) => playUrl(`/sound/${name}`, vol), [playUrl])

  // สไลเดอร์: ติ๊กเบาๆ ระหว่างลาก — throttle 70ms (ลากเร็วก็ไม่เกิน ~14 ครั้ง/วินาที)
  const lastTickRef = useRef(0)
  const tick = useCallback(() => {
    const now = performance.now()
    if (now - lastTickRef.current < 70) return
    lastTickRef.current = now
    play(SFX.tick, 0.6)
  }, [play])

  // เล่นแบบวนซ้ำ — คืนฟังก์ชันหยุด (หรือ null ถ้า muted/เล่นไม่ได้)
  //   overlapSec = 0 → วนต่อกันตอนจบพอดี (native-like)
  //   overlapSec > 0 → เริ่มรอบใหม่ก่อนจบ overlapSec วินาที (เล่นซ้อน → ต่อเนื่องไม่มีรอยต่อ)
  const playLoop = useCallback((name: string, vol = 1, overlapSec = 0): (() => void) | null => {
    if (volumeRef.current <= 0 || typeof window === 'undefined') return null
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const active = new Set<HTMLAudioElement>()

    const playOnce = () => {
      if (stopped) return
      try {
        const audio = new Audio(`/sound/${name}`)
        audio.volume = clamp01(volumeRef.current * vol)   // อ่าน volume ล่าสุดทุกรอบ
        active.add(audio)
        audio.addEventListener('ended', () => active.delete(audio), { once: true })

        const schedule = () => {
          if (stopped) return
          const dur = audio.duration
          if (!isFinite(dur) || dur <= 0) return
          const delay = Math.max(0, dur - overlapSec) * 1000
          timer = setTimeout(playOnce, delay)   // ตั้งเวลาเริ่มรอบถัดไป (ก่อนจบ overlapSec)
        }
        if (isFinite(audio.duration) && audio.duration > 0) schedule()
        else audio.addEventListener('loadedmetadata', schedule, { once: true })

        audio.play().catch(() => {})
      } catch { /* ignore */ }
    }

    playOnce()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      active.forEach(a => { try { a.pause(); a.currentTime = 0 } catch { /* ignore */ } })
      active.clear()
    }
  }, [])

  return (
    <SoundContext.Provider value={{ volume, setVolume, toggleMute, bgmOn, setBgmOn, playedWithin, play, playUrl, playLoop, tick }}>
      {children}
    </SoundContext.Provider>
  )
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext)
}
