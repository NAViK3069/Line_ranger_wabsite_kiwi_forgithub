'use client'

/**
 * ป๊อปอัปดูรูปในแพ็กเกจ — รูปใหญ่ + ชื่อ · ←/→ เลื่อนรูป · Esc / กดพื้นหลังเพื่อปิด
 */
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/LanguageContext'

export type LightboxItem = { src: string; name: string; title?: string }

export default function ImageLightbox({ items, index, label, onClose }: {
  items: LightboxItem[]; index: number; label?: string; onClose: () => void
}) {
  const { T } = useLanguage()
  const [i, setI] = useState(index)
  const [failed, setFailed] = useState<Record<number, boolean>>({})
  const [nat, setNat] = useState<Record<number, [number, number]>>({})
  const n = items.length
  const go = useCallback((d: number) => setI(x => (x + d + n) % n), [n])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev }
  }, [go, onClose])

  const it = items[i]
  if (!it) return null
  const btn = 'flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20'

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={it.title || it.name}
      className="uh-root fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-3"
      onClick={onClose}>
      <div className="relative flex w-full max-w-[560px] flex-col items-center gap-3 rounded-2xl bg-[#1a1530] p-4 ring-1 ring-white/10 shadow-2xl"
        onClick={e => e.stopPropagation()}>
        <div className="flex w-full items-start gap-2">
          <div className="min-w-0 flex-1">
            {label && <p className="text-[12px] font-semibold text-sky-200">{label} · {i + 1}/{n}</p>}
            <p className="break-words text-[15px] font-bold text-white">{it.title || it.name}</p>
            {it.title && <p className="break-all font-mono text-[11.5px] text-gray-400">{it.name}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={T('ปิด', 'Close')} className={btn}>
            <span className="material-icons-round text-[22px]">close</span>
          </button>
        </div>
        <div className="flex h-[min(60vh,420px)] w-full items-center justify-center rounded-xl bg-black/40 ring-1 ring-white/10"
          style={{ backgroundImage: 'repeating-conic-gradient(#ffffff08 0 25%, transparent 0 50%)', backgroundSize: '20px 20px' }}>
          {failed[i]
            ? <span className="text-[13px] text-gray-400">{T('โหลดรูปไม่ได้', 'Image failed to load')}</span>
            // eslint-disable-next-line @next/next/no-img-element
            : <img key={it.src} src={it.src} alt={it.name} onError={() => setFailed(f => ({ ...f, [i]: true }))}
                onLoad={e => { const im = e.currentTarget; setNat(m => ({ ...m, [i]: [im.naturalWidth, im.naturalHeight] })) }}
                className="max-h-full max-w-full object-contain"
                // ไอคอนเล็ก (เช่น 60px) ขยายเต็มกรอบแบบคมชัด · รูปใหญ่แสดงตามขนาดจริง
                style={nat[i] && Math.max(...nat[i]) < 200
                  ? { width: nat[i][0] * Math.min(5, Math.floor(320 / Math.max(...nat[i]))), imageRendering: 'pixelated' }
                  : undefined} />}
        </div>
        {n > 1 && (
          <div className="flex w-full items-center justify-between gap-2">
            <button type="button" onClick={() => go(-1)} aria-label={T('รูปก่อนหน้า', 'Previous image')} className={btn}>
              <span className="material-icons-round text-[24px]">chevron_left</span>
            </button>
            <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto py-1">
              {items.map((x, k) => (
                <button key={x.src} type="button" onClick={() => setI(k)} ref={k === i ? el => el?.scrollIntoView({ block: 'nearest', inline: 'center' }) : undefined} aria-label={x.title || x.name}
                  className={`h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#120a24] ring-1 ${k === i ? 'ring-2 ring-sky-300' : 'ring-white/10 opacity-60 hover:opacity-100'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.src} alt="" loading="lazy" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
            <button type="button" onClick={() => go(1)} aria-label={T('รูปถัดไป', 'Next image')} className={btn}>
              <span className="material-icons-round text-[24px]">chevron_right</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
