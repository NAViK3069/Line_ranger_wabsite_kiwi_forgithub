// metadata ของ /gacha-ranger-test (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/gacha-ranger-test', 'Gacha Ranger (Test)', 'ตู้กาชาเรนเจอร์ทดสอบ', {noindex: true})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
