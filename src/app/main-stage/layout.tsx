// metadata ของ /main-stage (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/main-stage', 'Main Stage', 'ด่านหลัก Line Rangers ครบทุกพื้นที่ Normal, Hard และ Extreme — ศัตรู บอส และของรางวัลในแต่ละด่าน')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
