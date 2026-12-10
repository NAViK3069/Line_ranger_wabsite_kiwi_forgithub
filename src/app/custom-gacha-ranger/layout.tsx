// metadata ของ /custom-gacha-ranger (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/custom-gacha-ranger', 'Custom Gacha Studio', 'ทำฉากสุ่มกาชาเรนเจอร์ Line Rangers ในแบบของคุณ แล้วอัดเป็นวิดีโอหรือ GIF')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
