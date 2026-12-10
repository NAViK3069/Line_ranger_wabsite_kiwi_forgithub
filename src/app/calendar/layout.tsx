// metadata ของ /calendar (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/calendar', 'Event Calendar', 'ปฏิทินอีเว้นท์ Line Rangers รายเดือน — เรนเจอร์และเกียร์ใหม่ คอลแลบ สเตจอีเว้นท์ อีเว้นท์กิลด์เหรด รถไฟอวกาศ พร้อมบอกว่าข้อมูลมาจากประกาศ ไฟล์เกม หรือคาดจากรอบเดิม')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
