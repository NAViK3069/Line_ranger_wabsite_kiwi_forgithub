'use client'

// ====================================================
// ปุ่มระดับความยากของสเตจจุติแบบในเกม (res/advent_select)
//   ภาพปุ่ม advent_popup_level_<ระดับ> (atlas advent) + ตัวหนังสือภาพ ml_advent_popup_level_<ระดับ>_<ภาษา>
//   (atlas advml_th / advml_en) — ขนาดตัวหนังสือเทียบกับปุ่ม 132×142 ตามไฟล์เกม ทุกปุ่มจึงดูเท่ากันแบบในเกม
// ====================================================

import type { TIcon } from '@/lib/infinityTower'
import type { AdvDiff } from '@/lib/adventStage'
import { GameIcon, langAtlas } from '../infinity-tower/atlas'
import type { L } from '../main-stage/StageParts'
import { SFX } from '@/contexts/SoundContext'
import { IMG_LANG } from '@/i18n/langs'

export const mlIcon = (name: string, lang: L): TIcon => ({ atlas: langAtlas('advml', lang), frame: `ml_advent_${name}_${IMG_LANG[lang]}.png` })

/** ขนาดภาพตัวหนังสือ ml_advent_popup_level_<ระดับ>_<ภาษา> (px ในไฟล์ ml_advent_<ภาษา>.plist · ปุ่มกว้าง 132) — แต่ละภาษาขนาดไม่เท่ากัน */
export const LABEL: Record<'th' | 'en' | 'ja' | 'tw' | 'ko', Record<AdvDiff, [number, number]>> = {
  th: { very_easy: [104, 36], easy: [54, 36], normal: [62, 30], hard: [54, 22], very_hard: [104, 22] },
  en: { very_easy: [64, 46], easy: [66, 24], normal: [108, 24], hard: [70, 24], very_hard: [68, 46] },
  ja: { very_easy: [108, 26], easy: [50, 26], normal: [50, 26], hard: [72, 26], very_hard: [66, 50] },
  tw: { very_easy: [100, 28], easy: [52, 28], normal: [52, 28], hard: [52, 26], very_hard: [100, 28] },
  ko: { very_easy: [64, 46], easy: [66, 24], normal: [108, 24], hard: [70, 24], very_hard: [68, 46] },
}

/** ตัวหนังสือระดับเดี่ยวๆ ขนาดตามไฟล์ × scale (ทุกระดับสเกลเดียวกัน = สัดส่วนเหมือนต้นฉบับ) */
export function LevelLabel({ diff, name, lang, scale = 0.5 }: { diff: AdvDiff; name: string; lang: L; scale?: number }) {
  const [w, h] = LABEL[IMG_LANG[lang]][diff]
  return (
    <span className="inline-flex shrink-0" style={{ width: w * scale, height: h * scale }}>
      <GameIcon icon={mlIcon(`popup_level_${diff}`, lang)} alt={name} className="w-full h-full" />
    </span>
  )
}

/** ภาพปุ่มระดับ (ปุ่ม + ตัวหนังสือ) ไม่มีการกด — สัดส่วน 132×142 ตามไฟล์เกม · ใช้ซ้ำในหน้าเครื่องคิด EXP */
export function LevelArt({ diff, name, lang, className = '' }: { diff: AdvDiff; name: string; lang: L; className?: string }) {
  return (
    <span className={`block aspect-[132/142] ${className}`}>
      <GameIcon icon={{ atlas: 'advent', frame: `advent_popup_level_${diff}.png` }} className="absolute inset-0 w-full h-full" />
      {/* ตัวหนังสือวางกึ่งกลางแถบล่างของปุ่ม (y ≈ 69% ของปุ่ม 142) */}
      <span className="absolute left-1/2 top-[69%] -translate-x-1/2 -translate-y-1/2 flex" style={{ width: `${(LABEL[IMG_LANG[lang]][diff][0] / 132) * 100}%`, aspectRatio: `${LABEL[IMG_LANG[lang]][diff][0]} / ${LABEL[IMG_LANG[lang]][diff][1]}` }}>
        <GameIcon icon={mlIcon(`popup_level_${diff}`, lang)} alt={name} className="w-full h-full" />
      </span>
    </span>
  )
}

/** แสงหลังปุ่มที่เลือก — สีตามปุ่ม (เหมือนปุ่มระดับของ /event-stage) */
const GLOW: Record<AdvDiff, string> = { very_easy: 'bg-lime-400', easy: 'bg-green-500', normal: 'bg-amber-400', hard: 'bg-orange-500', very_hard: 'bg-red-500' }

export function LevelChoice({ diff, name, lang, on, dim, onClick }: { diff: AdvDiff; name: string; lang: L; on?: boolean; dim?: boolean; onClick: () => void }) {
  return (
    <button data-sound={SFX.select} onClick={onClick} aria-pressed={on} aria-label={name} title={name}
      className={`group relative block w-full aspect-[132/142] transition-transform duration-150 ${on ? 'scale-[1.06] drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]' : 'hover:scale-[1.05] active:scale-[0.97]'} ${dim ? 'opacity-55 hover:opacity-100' : ''}`}>
      {/* ปุ่มที่เลือก: แสงเรืองจางๆ ด้านหลัง (ไม่มีกรอบ) */}
      <span aria-hidden className={`pointer-events-none absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 w-[62%] aspect-square rounded-full blur-xl transition-opacity ${on ? 'opacity-45' : 'opacity-0'} ${GLOW[diff]}`} />
      <LevelArt diff={diff} name={name} lang={lang} className="absolute inset-0" />
    </button>
  )
}
