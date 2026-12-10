// metadata ของ /labyrinth (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/labyrinth', 'Labyrinth', 'เขาวงกต (Labyrinth) ของ Line Rangers — แผนที่ ด่านต่อสู้ ดีบัฟตามเลเวล และอาร์ติแฟกต์ทั้งหมด')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
