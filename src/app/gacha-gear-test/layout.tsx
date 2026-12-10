// metadata ของ /gacha-gear-test (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/gacha-gear-test', 'Gacha Gear (Test)', 'ตู้กาชาเกียร์ทดสอบ', {noindex: true})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
