import { MetadataRoute } from 'next'

export const dynamic = 'force-static'
import { SITE_URL } from '@/lib/site'


export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/', '/gacha-ranger-test', '/gacha-gear-test', '/res'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
