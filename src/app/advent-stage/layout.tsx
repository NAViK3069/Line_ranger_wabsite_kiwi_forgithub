// metadata ของ /advent-stage (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/advent-stage', 'Advent Stage', 'ด่านแอดเวนต์ (Advent Stage) ของ Line Rangers ทุกพื้นที่ — บอส กิมมิก และของรางวัลในแต่ละระดับ')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
