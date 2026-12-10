// หน้า /gacha-gear/[id] — สร้างไว้ล่วงหน้าทุกตู้ตอน build (static export)
import GearRoll from '@/views/gacha/GearRoll'
import { poolIds, poolInfo } from '@/lib/contentIds'
import { pageMeta } from '@/lib/site'

export const dynamicParams = false

export function generateStaticParams() {
  return poolIds('gear')
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const pool = poolInfo('gear', id)
  const name = pool?.name || 'Gacha Gear'
  return pageMeta(`/gacha-gear/${id}`, `${name} — Gacha Gear`,
    `จำลองสุ่มตู้ "${name}" ใน Line Rangers — ดูอัตราสุ่มของทุกเกียร์ในตู้ แล้วลองสุ่มฟรี`,
    { noindex: !pool || pool.isTest, image: pool?.imageUrl?.startsWith('https://') ? pool.imageUrl : undefined })
}

export default function Page() {
  return <GearRoll />
}
