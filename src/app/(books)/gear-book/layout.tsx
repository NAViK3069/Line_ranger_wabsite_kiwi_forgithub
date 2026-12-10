// metadata ของ /gear-book (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/gear-book', 'Gear Book', 'รวมเกียร์ทุกชิ้นใน Line Rangers — ค่าสถานะ ออปชันพิเศษ Spec+ และอัตราการอัปเกรด ค้นหาตามประเภทและเกรด')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
