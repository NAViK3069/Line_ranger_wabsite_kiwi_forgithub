// metadata ของ /rangers-pass (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/rangers-pass', 'Rangers Pass', 'เรนเจอร์พาส (Rangers Pass) ของ Line Rangers — รางวัล 30 เลเวลแถวฟรีและแถวพาส ของในกล่อง คำนวณคะแนนพาส และป้อมพาสทุกซีซั่น')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
