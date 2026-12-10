// หน้า /gacha-ranger — Gacha Simulator แท็บ Ranger (ตัวหน้าอยู่ที่ src/views/gacha/GachaSimulator.tsx)
import GachaSimulator from '@/views/gacha/GachaSimulator'
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/gacha-ranger', 'Gacha Simulator — Ranger', 'จำลองการสุ่มกาชาเรนเจอร์ Line Rangers ทุกตู้ปัจจุบัน ดูอัตราสุ่มจริงของแต่ละตัว แล้วลองสุ่มฟรีไม่จำกัด')

export default function GachaRangerPage() {
  return <GachaSimulator initial="ranger" />
}
