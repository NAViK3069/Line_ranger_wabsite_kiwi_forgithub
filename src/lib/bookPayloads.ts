// ====================================================
// Payload ของ /api/ranger-book และ /api/gear-book (รันตอน build — scripts/emit-data.ts)
// อ่านจาก .data/db/ranger-book.json + gear-book.json ที่ scripts/sync-rangers.ts สร้างจากข้อมูลเกม
// ====================================================

import { prisma } from '@/lib/db'
import { gameTable, gameText, hasGameData } from '@/lib/gameData'
import { getGearEffectsAsync } from '@/lib/pvpScraper'

function extractGearNumber(id: string): number {
  const m = id.match(/^eq_(\d+)_/)
  return m ? parseInt(m[1], 10) : 0
}

// แยก itemCode จาก iconUrl (เช่น /gear_icon/eq_123_weapon_icon.png → eq_123_weapon)
function itemCodeFromIconUrl(iconUrl: string): string | null {
  const m = iconUrl.match(/\/gear_icon\/(.+)_icon\.png$/)
  return m ? m[1] : null
}

export async function buildRangerBookPayload() {
  const rangers = await prisma.rangerBook.findMany({ orderBy: { sortOrder: 'desc' } })
  // เรนเจอร์ชนิดพิเศษ (unit.unitSpecialAbilityType): COLOSSUS = ไซส์ยักษ์ (12.4.4) · FLIGHT = บิน — ใส่ธงเฉพาะตัวที่ใช่
  const special = new Map<string, string>()
  if (hasGameData()) for (const u of gameTable('unit')) if (u.unitSpecialAbilityType) special.set(String(u.unitCode), String(u.unitSpecialAbilityType))
  return {
    rangers: rangers.map(r => {
      const t = special.get(r.id)
      return t === 'COLOSSUS' ? { ...r, giant: true } : t === 'FLIGHT' ? { ...r, flying: true } : r
    }),
    total: rangers.length,
  }
}

/**
 * ตัวกรองของ Gear Book — โค้ดของเกมล้วน (ไม่จัดกลุ่มด้วยข้อความ lang)
 *   b  = ค่าพื้นฐาน      game_item_equip.attr1‑5 → unit_eqip_attr.reinforceType
 *   w  = ค่า Switchable  game_item_equip.switchCode → eqip_rand_opt.groupCode → unit_eqip_attr.reinforceType
 *   s  = Skill+          skillPlusAttr1/2 → กลุ่มที่ eqip_skl_plus_grp ให้ผลเหมือนกัน (skillType / buffFactorType / MAIN‑SUB)
 *                        คีย์ = SP_<attrNo ที่น้อยที่สุดของกลุ่ม>
 *   p  = Spec+           game_item_equip.specialOptionCode (eqip_spcl_opt)
 * ป้าย: fxLabels[คีย์] = [คีย์ข้อความ EQUIP ของเกม, ชื่ออังกฤษ] — client แปลตามภาษาด้วย t('equip', …)
 */
export interface GearFx { b: string[]; w: string[]; s: string[]; p?: string }
/** [คีย์ข้อความ EQUIP, ชื่ออังกฤษ, 'sec' = Skill+ ที่เพิ่มเวลาของสกิลย่อย] */
export type GearFxLabel = [string, string] | [string, string, 'sec']

function buildGearFx() {
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v))
  const en = gameText('en', 'EQUIP')
  const label = (key: string): [string, string] => [key, (en[key] ?? '').replace(/\\n|\n/g, ' ').replace(/\s+/g, ' ').trim()]
  const attrType = new Map(gameTable('unit_eqip_attr').map(a => [Number(a.attrNo), str(a.reinforceType)]))
  const switchTypes = new Map<string, string[]>()
  for (const r of gameTable('eqip_rand_opt')) {
    const t = attrType.get(Number(r.attrNo))
    if (!t) continue
    const g = str(r.groupCode)
    const list = switchTypes.get(g) ?? []
    if (!list.includes(t)) list.push(t)
    switchTypes.set(g, list)
  }
  // Skill+ ที่ให้ผลกับสกิลชนิดเดียวกันทุกแถว = ตัวเลือกเดียว (เช่น 200351 / 200353 "Stuns enemies")
  const sig = new Map<number, string[]>()
  for (const g of gameTable('eqip_skl_plus_grp')) {
    const n = Number(g.attrNo)
    const k = `${str(g.skillType)}/${str(g.buffFactorType)}/${str(g.targetFactorType)}`
    const list = sig.get(n) ?? []
    if (!list.includes(k)) list.push(k)
    sig.set(n, list)
  }
  const groupKey = new Map<string, number>()
  for (const [n, rows] of [...sig].sort((a, b) => a[0] - b[0])) {
    const k = rows.sort().join('|')
    if (!groupKey.has(k)) groupKey.set(k, n)
  }
  const skillPlusKey = (attrNo: number) => {
    const rows = sig.get(attrNo)
    const first = rows ? groupKey.get(rows.slice().sort().join('|')) : undefined
    return `SP_${first ?? attrNo}`
  }
  const secPlus = new Set(gameTable('unit_eqip_skl_plus_attr')
    .filter(a => str(a.skillFactorApplyType) === 'ADD' && str(a.targetFactor) === 'SUB').map(a => Number(a.attrNo)))
  const spec = new Map(gameTable('eqip_spcl_opt').map(o => [str(o.specialOptionCode), str(o.titleLangCode)]))

  const fxLabels: Record<string, GearFxLabel> = {}
  const byItem = new Map<string, GearFx>()
  for (const e of gameTable('game_item_equip')) {
    const id = str(e.itemCode)
    if (!id) continue
    const uniq = (a: string[]) => [...new Set(a.filter(Boolean))]
    const b = uniq([e.attr1, e.attr2, e.attr3, e.attr4, e.attr5].map(a => (a ? attrType.get(Number(a)) ?? '' : '')))
    const w = uniq(switchTypes.get(str(e.switchCode)) ?? [])
    for (const t of [...b, ...w]) fxLabels[t] ??= label(`GEAR_ATTR_${t}_nm`)
    const s = uniq([e.skillPlusAttr1, e.skillPlusAttr2].filter(a => a).map(a => {
      const k = skillPlusKey(Number(a))
      // ADD + SUB = เพิ่ม "เวลา" ของสกิลย่อย (ชื่อในเกมเหมือนกับตัว MUL + MAIN ที่เพิ่ม % เช่น "HP +N%") → ใส่ธง sec
      fxLabels[k] ??= [...label(`SKILL_PLUS_${k.slice(3)}_nm`), ...(secPlus.has(Number(k.slice(3))) ? ['sec'] : [])] as GearFxLabel
      return k
    }))
    const pCode = str(e.specialOptionCode)
    const p = pCode && spec.has(pCode) ? pCode : ''
    if (p) fxLabels[p] ??= label(spec.get(p)!)
    byItem.set(id, { b, w, s, ...(p ? { p } : {}) })
  }
  return { byItem, fxLabels }
}

export async function buildGearBookPayload() {
  const rawItems = await prisma.gearBook.findMany()
  rawItems.sort((a, b) => extractGearNumber(b.id) - extractGearNumber(a.id))

  const { byItem, fxLabels } = hasGameData() ? buildGearFx() : { byItem: new Map<string, GearFx>(), fxLabels: {} as Record<string, GearFxLabel> }

  // skillPlusNames (ใช้ใน GearPickerModal) — ทีละก้อน 30 ชิ้น
  const BATCH = 30
  const items: (typeof rawItems[number] & { skillPlusNames: string[]; fx?: GearFx })[] = []
  for (let i = 0; i < rawItems.length; i += BATCH) {
    const chunk = rawItems.slice(i, i + BATCH)
    const chunkResults = await Promise.all(
      chunk.map(async (item) => {
        const itemCode = itemCodeFromIconUrl(item.iconUrl)
        let skillPlusNames: string[] = []
        if (itemCode) {
          try {
            const effects = await getGearEffectsAsync(itemCode)
            skillPlusNames = effects?.skillPlus.map(sp => sp.name) ?? []
          } catch { /* ไม่มีข้อมูล → ปล่อยว่าง */ }
        }
        const fx = byItem.get(item.id)
        return { ...item, skillPlusNames, ...(fx ? { fx } : {}) }
      })
    )
    items.push(...chunkResults)
  }

  return { items, total: items.length, fxLabels }
}
