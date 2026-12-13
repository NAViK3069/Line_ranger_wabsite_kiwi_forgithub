'use client'

// ====================================================
// ป๊อปอัปรายละเอียดเรนเจอร์ในหน้า Update History (ตัวเดียวกับ Ranger Book · mode="book")
//   กดรูป/ชื่อเรนเจอร์ที่ไหนก็ได้ในหน้า → เปิดป๊อปอัปซ้อนบนหน้านี้ ไม่ต้องเด้งไปหน้า book
//   ไม่มี Provider (เช่นในป๊อปอัปของหน้าอื่น) → useRangerPopup() = null → รูปกดไม่ได้เหมือนเดิม
// ====================================================

import dynamic from 'next/dynamic'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useTRanger } from './RangerTile'
import { rangerThumb } from '@/lib/updateHistory'

const GachaRangerDetailPopup = dynamic(() => import('@/components/GachaRangerDetailPopup'), { ssr: false })

const Ctx = createContext<((id: string) => void) | null>(null)
export const useRangerPopup = () => useContext(Ctx)

export function RangerPopupProvider({ children }: { children: ReactNode }) {
  const tRanger = useTRanger()
  const [id, setId] = useState<string | null>(null)
  const open = useCallback((g: string) => setId(g), [])
  return (
    <Ctx.Provider value={open}>
      {children}
      {id && (
        <GachaRangerDetailPopup key={id} rangerId={id} rangerName={tRanger(id, id)} rangerImageUrl={rangerThumb(id)} mode="book"
          onClose={() => setId(null)} />
      )}
    </Ctx.Provider>
  )
}
