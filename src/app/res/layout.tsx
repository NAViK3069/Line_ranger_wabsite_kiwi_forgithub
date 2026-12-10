// metadata ของ /res (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/res', 'Game Files', 'โฟลเดอร์ไฟล์ภาพและเสียงของเกม Line Rangers', {noindex: true})

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
