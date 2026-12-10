// metadata ของ /spacetrain (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/spacetrain', 'Space Train', 'สเปซเทรน (Space Train) ของ Line Rangers — เส้นทางราง บัฟธาตุ เรนเจอร์ให้ยืม และของรางวัลอันดับ')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
