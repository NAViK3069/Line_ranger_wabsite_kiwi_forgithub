'use client'

// ====================================================
// ResFolderLink — ปุ่ม Folder บนหัวหน้าแรก พาไปหน้า /res
// ====================================================

import Link from 'next/link'

export default function ResFolderLink() {
  return (
    <Link
      href="/res"
      className="h-9 sm:h-auto px-1.5 sm:px-4 sm:py-2 card-glass justify-center sm:justify-start whitespace-nowrap min-w-0 text-gray-400 hover:text-white text-xs sm:text-sm rounded-xl flex items-center gap-1 sm:gap-1.5 transition-all hover:bg-white/10 border border-white/5"
    >
      <span className="material-icons-round text-sm sm:text-base">folder</span>
      Folder
    </Link>
  )
}
