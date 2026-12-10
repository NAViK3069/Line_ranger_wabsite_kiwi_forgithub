// metadata ของ /exp-calculator (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/exp-calculator', 'EXP Calculator', 'คำนวณ EXP ผู้เล่น Line Rangers — ต้องเล่นด่านไหนกี่รอบถึงจะถึงเลเวลเป้าหมาย')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
