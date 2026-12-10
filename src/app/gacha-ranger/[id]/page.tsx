// หน้า /gacha-ranger/[id] — สร้างไว้ล่วงหน้าทุกตู้ตอน build (static export)
import RangerRoll from '@/views/gacha/RangerRoll'
import { poolIds, poolInfo } from '@/lib/contentIds'
import { pageMeta } from '@/lib/site'

export const dynamicParams = false

export function generateStaticParams() {
  return poolIds('ranger')
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const pool = poolInfo('ranger', id)
  const name = pool?.name || 'Gacha Ranger'
  return pageMeta(`/gacha-ranger/${id}`, `${name} — Gacha Ranger`,
    `จำลองสุ่มตู้ "${name}" ใน Line Rangers — ดูอัตราสุ่มของทุกเรนเจอร์ในตู้ แล้วลองสุ่มฟรี`,
    { noindex: !pool || pool.isTest, image: pool?.imageUrl?.startsWith('https://') ? pool.imageUrl : undefined })
}

export default function Page() {
  return <RangerRoll />
}
