// URL จริงของเว็บ — ตั้งใน GitHub Actions variable NEXT_PUBLIC_SITE_URL (เช่น https://kiwi.example.com)
// ใช้ใน metadata / sitemap / robots / JSON-LD
import type { Metadata } from 'next'

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://navik3069.github.io').replace(/\/+$/, '')

const OG_IMAGE = { url: '/gacha/images/LogoKiwi.png', width: 512, height: 512, alt: 'Line Ranger Kiwi' }

/**
 * metadata ของแต่ละหน้า (title / description / canonical / OG / Twitter)
 * - หน้าส่วนใหญ่เป็น 'use client' → export metadata ไม่ได้ ให้วางใน layout.tsx (server) ของ route นั้นแทน
 * - Next รวม metadata แบบตื้น: openGraph / twitter ของหน้าแทนที่ของ root ทั้งก้อน → ใส่ siteName / รูป ซ้ำที่นี่
 * - title ผ่าน template ของ root ('%s | Line Ranger Kiwi')
 */
export function pageMeta(
  path: string,
  title: string,
  description: string,
  opts: { noindex?: boolean; image?: string } = {},
): Metadata {
  const images = opts.image ? [{ url: opts.image, alt: title }] : [OG_IMAGE]
  const fullTitle = `${title} | Line Ranger Kiwi`
  return {
    title,
    description,
    alternates: { canonical: path || '/' },
    openGraph: {
      type: 'website',
      locale: 'th_TH',
      siteName: 'Line Ranger Kiwi',
      url: path || '/',
      title: fullTitle,
      description,
      images,
    },
    twitter: {
      card: 'summary',
      title: fullTitle,
      description,
      images: images.map(i => i.url),
    },
    ...(opts.noindex ? { robots: { index: false, follow: true } } : {}),
  }
}
