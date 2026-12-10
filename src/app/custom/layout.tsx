// metadata ของ /custom (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/custom', 'Custom Studio', 'เครื่องมือสร้างคอนเทนต์ Line Rangers — ฉากล็อบบี้ ตู้กาชาจำลอง และวิดีโอแอนิเมชันเรนเจอร์')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
