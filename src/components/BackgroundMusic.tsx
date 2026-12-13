'use client'
// ====================================================
// BackgroundMusic — เพลงพื้นหลังของแต่ละโหมด (เพลงจริงของเกม)
//   • เลือกเพลงจาก path (TRACKS) — หน้าแรก/หน้าทั่วไป = เพลงล็อบบี้ · แต่ละด่าน/โหมด = เพลงของโหมดนั้น
//   • ดัง BGM_LEVEL (75%) ของ volume หลัก — ปรับ slider / ปิดเสียง แล้วเพลงตามทันที
//   • เริ่มเล่นหลังผู้ใช้แตะ/กดคีย์ครั้งแรกเท่านั้น (กฎ autoplay ของเบราว์เซอร์)
//   • เปลี่ยนหน้า = ค่อยๆ เบาเพลงเดิม แล้วค่อยๆ ดังเพลงใหม่ · หน้าเดียวกันเพลงเดียวกัน = เล่นต่อไม่เริ่มใหม่
//   • สลับแท็บ/ย่อหน้าต่าง = หยุดชั่วคราว · ปิดได้ที่ปุ่มลำโพง (bgmOn ใน SoundContext)
//   • ไฟล์โหลดจาก lerico ตรงๆ ด้วย <audio> (ไม่ต้องใช้ CORS / ไม่ผ่าน Worker) — แคชเบราว์เซอร์ 12 ชม.
// ====================================================

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useSound } from '@/contexts/SoundContext'

const BASE = 'https://rangers.lerico.net/res/_raw/sounds/'
/** เพลงพื้นหลังดังกี่ส่วนของ volume หลัก */
export const BGM_LEVEL = 0.75

const LOBBY = 'bgm_lobby_20240322122352797.ogg'
const GACHA = 'bgm_gotcha_20180704182525069.ogg'
const GACHA_GEAR = 'bgm_gacha_gear_20151123104810269.ogg'

/** path prefix → ไฟล์เพลง (null = เงียบ เช่น หน้าวิดีโอที่มีเสียงของตัวเอง / แอดมิน) — เช็คจากบนลงล่าง */
const TRACKS: [prefix: string, file: string | null][] = [
  ['/admin', null],
  ['/custom-video', null],
  ['/billboard-dev', null],
  ['/res', null],
  ['/gacha', GACHA_GEAR],                  // /gacha-ranger ใช้เพลงเดียวกับ /gacha-gear (รวม /gacha, หน้า -test)
  ['/custom-gacha-ranger', GACHA],
  ['/main-stage', 'bgm_stage_s1_20160527191435241.ogg'],
  ['/special-stage', 'bgm_lobby_sp_20180829111722077.ogg'],
  ['/advent-stage', 'bgm_advent_20180829111721803.ogg'],
  ['/event-stage', 'bgm_eventstage_20190725161641307.ogg'],
  ['/labyrinth', 'bgm_labyrinth_20240220132948274.ogg'],
  ['/spacetrain', 'BGM_SpaceTrain_Lobby_20250214105927077.ogg'],
  ['/guild-raid', 'bgm_guild_20151123104810613.ogg'],
  ['/infinity-tower', 'bgm_infinity_mode_lobby_20170413115456663.ogg'],
  ['/meta', 'bgm_arena_20151123104809225.ogg'],   // อันดับ PVP = เพลงอารีน่า
  ['/lobby', 'bgm_lobby2_20151123104811121.ogg'],
]

function trackFor(path: string | null): string | null {
  if (!path) return null
  for (const [prefix, file] of TRACKS) {
    if (path === prefix || path.startsWith(prefix)) return file ? BASE + file : null
  }
  return BASE + LOBBY   // หน้าแรกและหน้าอื่นๆ
}

const FADE_MS = 600

/**
 * พักเพลงพื้นหลังชั่วคราว (เช่น ป๊อปอัปฟังเสียงของเกม) — ไม่แตะค่าที่ผู้ใช้ตั้งไว้ (bgmOn)
 * คืนฟังก์ชันปล่อย · พักซ้อนกันได้ (นับจำนวน) — ปล่อยครบทุกตัวเพลงค่อยกลับมา
 */
let holds = 0
const HOLD_EVENT = 'bgm-hold'
export function holdBgm(): () => void {
  holds++
  window.dispatchEvent(new Event(HOLD_EVENT))
  let done = false
  return () => {
    if (done) return
    done = true
    holds = Math.max(0, holds - 1)
    window.dispatchEvent(new Event(HOLD_EVENT))
  }
}

export default function BackgroundMusic() {
  const path = usePathname()
  const { volume, bgmOn } = useSound()
  const [unlocked, setUnlocked] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [held, setHeld] = useState(false)
  useEffect(() => {
    const on = () => setHeld(holds > 0)
    on()
    window.addEventListener(HOLD_EVENT, on)
    return () => window.removeEventListener(HOLD_EVENT, on)
  }, [])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const fadeRef = useRef<number | null>(null)

  // ปลดล็อกหลัง interact ครั้งแรก
  useEffect(() => {
    const on = () => setUnlocked(true)
    window.addEventListener('pointerdown', on, { once: true })
    window.addEventListener('keydown', on, { once: true })
    return () => { window.removeEventListener('pointerdown', on); window.removeEventListener('keydown', on) }
  }, [])

  useEffect(() => {
    const on = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  const track = trackFor(path)
  const target = Math.max(0, Math.min(1, volume * BGM_LEVEL))
  const want = unlocked && bgmOn && !hidden && !held && target > 0 && !!track

  useEffect(() => {
    let a = audioRef.current
    if (!a) {
      a = new Audio()
      a.loop = true
      a.preload = 'none'
      a.volume = 0
      audioRef.current = a
    }
    const audio = a

    const fade = (to: number, done?: () => void) => {
      if (fadeRef.current) window.clearInterval(fadeRef.current)
      const from = audio.volume
      const t0 = performance.now()
      fadeRef.current = window.setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / FADE_MS)
        audio.volume = Math.max(0, Math.min(1, from + (to - from) * k))
        if (k >= 1) {
          if (fadeRef.current) window.clearInterval(fadeRef.current)
          fadeRef.current = null
          done?.()
        }
      }, 30)
    }
    const start = (src: string) => {
      if (audio.src !== src) { audio.src = src; audio.currentTime = 0 }
      audio.volume = 0
      audio.play().then(() => fade(target)).catch(() => {
        // เบราว์เซอร์ยังไม่อนุญาต (เช่น Safari) — ลองใหม่ตอนแตะครั้งถัดไป
        window.addEventListener('pointerdown', () => { if (audio.src === src) audio.play().then(() => fade(target)).catch(() => {}) }, { once: true })
      })
    }

    if (!want) {
      if (!audio.paused) fade(0, () => audio.pause())
      return
    }
    if (audio.src === track && !audio.paused) { fade(target); return }   // เพลงเดิม — แค่ปรับระดับ
    if (!audio.paused) fade(0, () => start(track!))                        // เปลี่ยนเพลง — เบาเพลงเดิมก่อน
    else start(track!)
  }, [want, track, target])

  // ออกจากเว็บ/unmount — หยุดเพลง
  useEffect(() => () => {
    if (fadeRef.current) window.clearInterval(fadeRef.current)
    audioRef.current?.pause()
  }, [])

  return null
}
