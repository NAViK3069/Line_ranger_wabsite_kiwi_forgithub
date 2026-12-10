// metadata ของ /guild-raid (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/guild-raid', 'Guild Raid', 'กิลด์เรด (Guild Raid) ของ Line Rangers — การ์เดียนประจำสัปดาห์ เรดอีเวนต์ ศัตรู และของรางวัล')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
