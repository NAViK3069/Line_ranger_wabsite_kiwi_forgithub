// metadata ของ /event-stage (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/event-stage', 'Event Stage', 'ด่านอีเวนต์ (Event Stage) ของ Line Rangers — เส้นทาง ศัตรู คะแนน และของรางวัล')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
