// metadata ของ /update-history (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/update-history', 'Update History', 'ประวัติอัปเดต LINE Rangers — ติดตามทุกการเปลี่ยนแปลง เรนเจอร์ใหม่ บัฟ เนิร์ฟ สกิล เกียร์ และไฟล์ทรัพยากร จากไฟล์ข้อมูลเกมทุกรุ่นที่ตรวจได้ พร้อมแหล่งที่มาตรวจสอบย้อนหลังได้')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
