// metadata ของ /custom-tierlist (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/custom-tierlist', 'Tier List Maker', 'สร้าง Tier List เรนเจอร์ Line Rangers ของคุณเอง ลากวางได้ แล้วเซฟเป็นรูป')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
