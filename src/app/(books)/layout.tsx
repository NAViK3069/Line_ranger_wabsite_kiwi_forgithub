'use client'
// ====================================================
// Books Layout — layout สำหรับ /ranger-book และ /gear-book (public)
// ====================================================

import SiteHeader from '@/components/SiteHeader'
import { usePathname } from 'next/navigation'

export default function BooksLayout({ children }: { children: React.ReactNode }) {
  // หน้าใน layout นี้: /ranger-book · /gear-book · /materials-book — ชื่อ/ไอคอนแถบบนตามหน้า
  const path = usePathname() ?? ''
  const book = path.startsWith('/gear-book') ? { icon: '/home-icons/mission-gear-book.webp', title: 'Gear Book' }
    : path.startsWith('/materials-book') ? { icon: '/home-icons/mission-materials-book.webp', title: 'Materials Book' }
      : { icon: '/home-icons/mission-ranger-book.webp', title: 'Ranger Book' }
  return (
    <div className="min-h-screen">
      {/* Top nav bar */}
      <SiteHeader icon={book.icon} title={book.title} heading={false} />

      <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
    </div>
  )
}
