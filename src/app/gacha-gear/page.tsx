// หน้า /gacha-gear — Gacha Simulator แท็บ Gear (ตัวหน้าอยู่ที่ src/views/gacha/GachaSimulator.tsx)
import GachaSimulator from '@/views/gacha/GachaSimulator'
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/gacha-gear', 'Gacha Simulator — Gear', 'จำลองการสุ่มกาชาเกียร์ Line Rangers ทุกตู้ปัจจุบัน ดูอัตราสุ่มจริงของแต่ละชิ้น แล้วลองสุ่มฟรีไม่จำกัด')

export default function GachaGearPage() {
  return <GachaSimulator initial="gear" />
}
