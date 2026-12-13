import { MetadataRoute } from 'next'
import fs from 'fs'
import path from 'path'

export const dynamic = 'force-static'
import { SITE_URL } from '@/lib/site'

// หน้าสาธารณะทั้งหมดที่อยากให้ Google เจอ (ไม่รวม /admin, หน้าทดสอบ, /res)
// เพิ่มหน้าใหม่ = เพิ่มบรรทัดที่นี่ (+ layout.tsx ที่มี pageMeta ของหน้านั้น)
type Freq = MetadataRoute.Sitemap[number]['changeFrequency']
const PAGES: [path: string, freq: Freq, priority: number][] = [
  ['',                    'weekly',  1],
  ['/gacha-ranger',       'weekly',  0.9],
  ['/gacha-gear',         'weekly',  0.9],
  ['/meta',               'daily',   0.8],
  ['/ranger-book',        'daily',   0.8],
  ['/gear-book',          'daily',   0.8],
  ['/rangers-pass',       'weekly',  0.7],
  ['/machine-upgrade-book', 'weekly', 0.7],
  ['/calendar',           'daily',   0.8],
  ['/update-history',     'daily',   0.8],
  ['/materials-book',     'weekly',  0.7],
  ['/main-stage',         'weekly',  0.7],
  ['/special-stage',      'daily',   0.7],
  ['/advent-stage',       'weekly',  0.7],
  ['/event-stage',        'weekly',  0.7],
  ['/labyrinth',          'weekly',  0.7],
  ['/spacetrain',         'weekly',  0.7],
  ['/guild-raid',         'weekly',  0.7],
  ['/infinity-tower',     'weekly',  0.7],
  ['/exp-calculator',     'monthly', 0.7],
  ['/gear-options',       'monthly', 0.6],
  ['/custom-tierlist',    'weekly',  0.7],
  ['/custom',             'monthly', 0.6],
  ['/lobby',              'monthly', 0.6],
  ['/custom-gacha-ranger','monthly', 0.6],
  ['/custom-video',       'monthly', 0.6],
  ['/about',              'monthly', 0.5],
]

/** ตู้กาชาที่เปิดอยู่ (ไม่ใช่ตู้ทดสอบ) — หน้า /gacha-*\/[id] */
function activePools(kind: 'ranger' | 'gear'): string[] {
  const file = kind === 'ranger' ? 'gacha-pools.json' : 'gacha-gear-pools.json'
  try {
    const rows = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content', file), 'utf8')) as { id: string; isActive?: boolean; isTest?: boolean }[]
    return rows.filter(r => r.isActive && !r.isTest).map(r => `/gacha-${kind}/${r.id}`)
  } catch { return [] }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    ...PAGES.map(([p, changeFrequency, priority]) => ({ url: `${SITE_URL}${p}`, lastModified, changeFrequency, priority })),
    ...[...activePools('ranger'), ...activePools('gear')].map(p => ({ url: `${SITE_URL}${p}`, lastModified, changeFrequency: 'weekly' as Freq, priority: 0.6 })),
  ]
}
