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
import { gearIcon, rangerThumb } from '@/lib/updateHistory'

const GachaRangerDetailPopup = dynamic(() => import('@/components/GachaRangerDetailPopup'), { ssr: false })
const GearDetailPopup = dynamic(() => import('@/components/GearDetailPopup'), { ssr: false })

/** ป๊อปอัปรายละเอียดเกียร์ (ตัวเดียวกับ Gear Book) — ช่องเกียร์จากรหัส (_wpn_ / _amr_ / _acc_) · เกรด 9 = มี Spec+ */
export interface GearRef { code: string; grade?: number }
const GearCtx = createContext<((g: GearRef) => void) | null>(null)
export const useGearPopup = () => useContext(GearCtx)
const slotOf = (code: string) => (/_amr_/.test(code) ? 'AMR' : /_acc_/.test(code) ? 'ACC' : 'WPN')

const Ctx = createContext<((id: string) => void) | null>(null)
export const useRangerPopup = () => useContext(Ctx)

export function RangerPopupProvider({ children }: { children: ReactNode }) {
  const tRanger = useTRanger()
  const { tGear } = useLanguage()
  const [id, setId] = useState<string | null>(null)
  const [gear, setGear] = useState<GearRef | null>(null)
  const open = useCallback((g: string) => setId(g), [])
  const openGear = useCallback((g: GearRef) => setGear(g), [])
  return (
    <Ctx.Provider value={open}>
    <GearCtx.Provider value={openGear}>
      {children}
      {gear && (
        <GearDetailPopup key={gear.code} gearName={tGear(gear.code, gear.code)} gearIconUrl={gearIcon(gear.code)} gearGrade={gear.grade ?? null}
          gearSlot={slotOf(gear.code)} league={0} hideRangerUsage onClose={() => setGear(null)} />
      )}
      {id && (
        <GachaRangerDetailPopup key={id} rangerId={id} rangerName={tRanger(id, id)} rangerImageUrl={rangerThumb(id)} mode="book"
          onClose={() => setId(null)} />
      )}
    </GearCtx.Provider>
    </Ctx.Provider>
  )
}
