// metadata ของ /materials-book (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/materials-book', 'Materials Book', 'สมุดวัตถุดิบ Line Rangers — วัตถุดิบอัพเกรดทุกชิ้น ได้จากด่านไหน แปรรูปได้คริสตัลเท่าไร ผลิตในแล็บ และใช้อัพเกรดเรนเจอร์ตัวไหน')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
