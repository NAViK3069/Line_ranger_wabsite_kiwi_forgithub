// ====================================================
// Root Layout - โครงสร้างหลักของทุกหน้า
// ====================================================

import GlobalLoader from '@/components/GlobalLoader'
import { GLOBAL_LOADER_ENABLED } from '@/lib/loaderFlag'
import Script from 'next/script'
import type { Metadata } from 'next'
import './globals.css'
import DevToolsEgg from '@/components/DevToolsEgg'
import { LanguageProvider } from '@/contexts/LanguageContext'
import { SoundProvider } from '@/contexts/SoundContext'
import { SITE_URL } from '@/lib/site'
import UiClickSound from '@/components/UiClickSound'
import BackgroundMusic from '@/components/BackgroundMusic'
import { WORKER_URL } from '@/lib/staticApi'
import WorkerDownNotice from '@/components/WorkerDownNotice'
import GameBackground from '@/components/GameBackground'
import { LANG_STORAGE_KEY } from '@/i18n/langs'

/**
 * Content-Security-Policy แบบ <meta> (GitHub Pages ตั้ง header เองไม่ได้)
 * - script: เฉพาะไฟล์ของเว็บ + สคริปต์นับสถิติ Cloudflare · 'unsafe-inline' จำเป็น เพราะ Next (static export)
 *   ฝังสคริปต์ข้อมูลหน้าไว้ใน HTML และ static site ใช้ nonce ไม่ได้ — แต่โหลดสคริปต์จากโดเมนอื่นไม่ได้แล้ว
 * - img/media/connect: เปิด https: ไว้ (รูปจาก lerico/Worker, ฟีเจอร์ "นำเข้าจากลิงก์" ในหน้า custom-video)
 * - object-src 'none' / base-uri / form-action: ปิดช่อง <object>, <base> ปลอม, ฟอร์มส่งออกนอกเว็บ
 * (frame-ancestors ใส่ใน <meta> ไม่ได้ — ต้องเป็น header เท่านั้น)
 */
const isDev = process.env.NODE_ENV === 'development'
// (Worker ในเครื่องเป็น http://127.0.0.1:8787 — ต้องใส่ origin ตรงๆ เพราะ https: ไม่ครอบคลุม)
const originOf = (u: string) => { try { return u ? ` ${new URL(u).origin}` : '' } catch { return '' } }
// Worker — ปกติเป็น https: อยู่แล้ว ใส่ไว้เผื่อเครื่อง dev ที่ใช้ http://127.0.0.1
const workerOrigin = originOf(WORKER_URL)
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `img-src 'self' data: blob: https:${workerOrigin}`,
  `media-src 'self' data: blob: https:${workerOrigin}`,
  `connect-src 'self' https: data: blob:${workerOrigin}${isDev ? ' ws: http://localhost:* http://127.0.0.1:*' : ''}`,
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')


/** ตั้ง <html lang / data-lang> ก่อน React (ตรรกะเดียวกับ detectLang ใน src/i18n/langs.ts) */
const LANG_BOOT = `(function(){try{var L=['en','th','id','ko','zh','ja'],l=localStorage.getItem('${LANG_STORAGE_KEY}');if(L.indexOf(l)<0){l='en';var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||''];for(var i=0;i<n.length;i++){var x=String(n[i]).toLowerCase(),p=x.slice(0,2);if(p==='th'||p==='ko'||p==='ja'||p==='zh'||p==='en'){l=p;break}if(p==='id'||p==='in'||p==='ms'){l='id';break}}}var d=document.documentElement;d.lang=l==='zh'?'zh-TW':l;d.setAttribute('data-lang',l)}catch(e){}})()`

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Line Ranger Kiwi — Gacha Simulator & PVP Meta',
    template: '%s | Line Ranger Kiwi',
  },
  description:
    'Line Ranger Kiwi เว็บแฟนสำหรับเกม Line Rangers — สุ่ม Gacha เรนเจอร์ & เกียร์ ดูอัตราสุ่ม และเช็คอันดับ Meta PVP Legend League',
  keywords: [
    'Line Ranger', 'Line Rangers', 'Kiwi', 'line ranger kiwi',
    'Gacha Simulator', 'สุ่มเรนเจอร์', 'สุ่มเกียร์', 'Meta PVP',
    'Legend League', 'PVP Tracker', 'line ranger gacha', 'line rangers meta',
  ],
  authors: [{ name: 'NAViK3069' }],
  creator: 'NAViK3069',
  openGraph: {
    type: 'website',
    locale: 'th_TH',
    url: SITE_URL,
    siteName: 'Line Ranger Kiwi',
    title: 'Line Ranger Kiwi — Gacha Simulator & PVP Meta',
    description:
      'เว็บแฟน Line Rangers — สุ่ม Gacha เรนเจอร์ & เกียร์ ดูอัตราสุ่ม และเช็คอันดับ Meta PVP Legend League',
    images: [{ url: '/gacha/images/LogoKiwi.png', width: 512, height: 512, alt: 'Line Ranger Kiwi' }],
  },
  twitter: {
    card: 'summary',
    title: 'Line Ranger Kiwi — Gacha Simulator & PVP Meta',
    description: 'เว็บแฟน Line Rangers — สุ่ม Gacha & เช็ค Meta PVP Legend League',
    images: ['/gacha/images/LogoKiwi.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  verification: {
    google: 'Ll_Mx8QLmCJgMQWviLuLJVojvZXfFrboQc22QCzKT-o',
  },
  icons: {
    icon: [
      { url: '/gacha/images/LogoKiwi.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/gacha/images/LogoKiwi.png',
    apple: '/gacha/images/LogoKiwi.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
        {/* ภาษาก่อน React: ที่จำไว้ / เดาจากเบราว์เซอร์ → <html lang> ถูกตั้งแต่แรก (ฟอนต์ CJK ไม่กระพริบ) */}
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
        {/* รูป/ไฟล์เกมของ lerico: ไฟล์ยอดนิยมที่ copy ไว้บนเว็บเรา (_list.js ← scripts/mirror-res.ts ตอน deploy · ไม่มีไฟล์ = ข้าม)
            → <img> ธรรมดาโหลดจาก lerico ตรง → ที่เหลือผ่าน Worker — game-res.js ต้องมาก่อน warmycat-images.js */}
        <Script src="/gameres/res/_list.js" strategy="beforeInteractive" />
        <Script src="/game-res.js" strategy="beforeInteractive" data-worker={WORKER_URL} />
        <Script src="/warmycat-images.js" strategy="beforeInteractive" data-worker={WORKER_URL} />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/icon?family=Material+Icons+Round"
        />
        {/* โหลดฟอนต์หัวข้อ (LineBold) ตั้งแต่ต้น — ไม่งั้นหัวข้อขึ้นเป็นฟอนต์สำรองก่อนแล้วค่อยเปลี่ยน (กระพริบตอน F5) */}
        <link rel="preload" href="/fonts/linebold.ttf?v=2" as="font" type="font/ttf" crossOrigin="anonymous" />
        <link rel="preload" href="/gacha/images/LogoKiwi-160.webp" as="image" type="image/webp" />
        {/* รูปหน้าโหลด — โหลดก่อนอย่างอื่น ตัวโหลดจะได้ขึ้นทันที (เฉพาะตอนเปิดใช้หน้าโหลด) */}
        {GLOBAL_LOADER_ENABLED && <link rel="preload" href="/loading/sally-idle.webp" as="image" type="image/webp" fetchPriority="high" />}
        {/* JSON-LD: บอก Google ชื่อเว็บที่ถูกต้อง (แทน "Vercel") */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Line Ranger Kiwi',
              alternateName: 'Line Ranger Kiwi — Gacha Simulator & PVP Meta',
              url: SITE_URL,
              description: 'เว็บแฟน Line Rangers — สุ่ม Gacha เรนเจอร์ & เกียร์ ดูอัตราสุ่ม และเช็คอันดับ Meta PVP Legend League',
            })
          }}
        />
        {/* สถิติคนเข้าเว็บ — Cloudflare Web Analytics (ไม่ใช้คุกกี้ ไม่เก็บข้อมูลส่วนตัว)
            ใส่ token ที่ GitHub Variable CF_BEACON_TOKEN · ไม่ได้ตั้ง = ไม่โหลดสคริปต์ */}
        {process.env.NEXT_PUBLIC_CF_BEACON_TOKEN && (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN })}
          />
        )}
      </head>
      <body className="min-h-screen bg-lr-dark antialiased">
        <LanguageProvider>
            <SoundProvider>
              <UiClickSound />
              {/* เพลงพื้นหลังของแต่ละโหมด (75% ของ volume หลัก · เริ่มหลังผู้ใช้แตะหน้าเว็บ) */}
              <BackgroundMusic />
              {/* พื้นหลังทั้งเว็บ = หน้าสเตจพิเศษของเกม (ภาพอวกาศ + อนิเมชัน sp_bg_1–3) */}
              <GameBackground />
              {/* หน้าโหลดกลาง (Sally) — เปิดเว็บ / เปลี่ยนหน้า / หน้าที่ยังรอข้อมูล (usePageLoading)
                  พับเก็บไว้ก่อน: เปิดที่ GLOBAL_LOADER_ENABLED ใน src/lib/loaderFlag.ts */}
              {GLOBAL_LOADER_ENABLED && <GlobalLoader />}
              {children}
              <DevToolsEgg />
              {/* แถบแจ้งเมื่อ Worker เกินโควตาฟรีรายวัน (public/game-res.js ตรวจ) */}
              <WorkerDownNotice />
            </SoundProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
