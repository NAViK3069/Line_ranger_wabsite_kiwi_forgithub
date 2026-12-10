// metadata ของ /special-stage (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/special-stage', 'Special Stage', 'ดาวพิเศษ (Special Stage) ของ Line Rangers — ตารางเปิดรายวัน ศัตรู บอส และของรางวัลของแต่ละดาว')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
