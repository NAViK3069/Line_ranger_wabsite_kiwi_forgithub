'use client'

// ====================================================
// /custom — เมนูรวมโหมด Custom ทั้งหมด (ปุ่ม Custom บนหน้าแรกพามาที่นี่)
// เพิ่มโหมดใหม่ได้ที่ CUSTOM_ITEMS ที่เดียว
// ====================================================

import Link from 'next/link'
import SiteHeader from '@/components/SiteHeader'

const CUSTOM_ITEMS = [
  { href: '/lobby', label: 'Lobby', icon: 'photo_camera', iconClass: 'text-cyan-400', borderClass: 'border-cyan-400/30' },
  { href: '/custom-gacha-ranger', label: 'Gacha Ranger', icon: 'auto_awesome', iconClass: 'text-yellow-400', borderClass: 'border-yellow-400/30' },
  // Video Studio = ANME (จัดฉาก + เล่นสกิล + ส่งออก MP4) — ดู src/anme/
  { href: '/custom-video', label: 'Video Studio', icon: 'movie', iconClass: 'text-pink-400', borderClass: 'border-pink-400/30' },
]

export default function CustomPage() {
  return (
    <div className="min-h-screen">
      {/* Top bar — โครงเดียวกับหน้า lobby/books */}
      <SiteHeader icon="/home-icons/mission-custom.webp" title="Custom" />

      <main className="max-w-6xl mx-auto px-4 py-10 flex flex-col items-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 mb-8">
          <span className="material-icons-round text-cyan-400 text-3xl">dashboard_customize</span>
          Custom
        </h1>
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-4 justify-center w-full">
          {CUSTOM_ITEMS.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={`w-full sm:w-60 px-4 py-4 card-glass text-white font-bold text-lg rounded-2xl hover:bg-white/10 transition-all hover:scale-105 active:scale-95 border ${item.borderClass} flex items-center justify-center gap-2`}
            >
              <span className={`material-icons-round text-lg ${item.iconClass}`}>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}
