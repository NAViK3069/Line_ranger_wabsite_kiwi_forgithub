// metadata ของ /custom-video (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/custom-video', 'Ranger Video Studio', 'สร้างวิดีโอแอนิเมชันเรนเจอร์ Line Rangers จากไฟล์ของเกม')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
