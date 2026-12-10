// metadata ของ /about (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/about', 'About', 'เกี่ยวกับผู้ทำเว็บ Line Ranger Kiwi และช่องทางติดต่อ')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
