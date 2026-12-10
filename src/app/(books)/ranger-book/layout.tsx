// metadata ของ /ranger-book (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/ranger-book', 'Ranger Book', 'รวมเรนเจอร์ทุกตัวใน Line Rangers — ค่าสถานะ สกิล ความสามารถ ทาเลนต์ ปลุกพลัง และเกียร์แนะนำ ค้นหาและกรองตามธาตุ ระดับดาว และความสามารถ')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
