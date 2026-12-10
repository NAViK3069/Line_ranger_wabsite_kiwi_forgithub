// metadata ของ /meta (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/meta', 'Meta Ranger — PVP Legend League', 'อันดับเรนเจอร์ที่ผู้เล่น PVP Legend League ใช้มากที่สุดใน Line Rangers พร้อมอัตราใช้ ทาเลนต์ ปลุกพลัง และเกียร์ที่นิยม อัปเดตทุกวัน')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
