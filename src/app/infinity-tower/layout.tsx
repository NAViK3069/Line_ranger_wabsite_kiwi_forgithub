// metadata ของ /infinity-tower (หน้าเป็น client component → ตั้ง title / description / canonical ที่ layout นี้แทน)
import { pageMeta } from '@/lib/site'

export const metadata = pageMeta('/infinity-tower', 'Infinity Tower', 'หอคอยไร้ขีดจำกัด (Infinity Tower) ของ Line Rangers — ศัตรูและภารกิจในทุกชั้น')

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
