// metadata ของ /machine-upgrade-book (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/machine-upgrade-book', 'สมุดอัปเกรดปราสาท · Upgrade Book', 'สมุดอัปเกรดปราสาทของ Line Rangers — ค่าสถานะและค่าเหรียญอัพเกรดทั้ง 17 หมวด ทุกระดับ ปกติ · M · S · U · L · SL พร้อมเครื่องคำนวณค่าอัพเกรด')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
