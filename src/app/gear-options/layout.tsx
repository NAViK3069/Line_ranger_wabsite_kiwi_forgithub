// metadata ของ /gear-options (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/gear-options', 'Gear Options', 'วิดีโออธิบายออปชันเกียร์ของ Line Rangers แต่ละแบบ — ทำงานอย่างไรในการต่อสู้จริง')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
