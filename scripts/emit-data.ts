/**
 * emit-data.ts — เขียนข้อมูลทั้งหมดของเว็บเป็นไฟล์ JSON static ใน public/data/
 *
 * หลักการ: เรียก route handler เดิม (src/server/api/**) ด้วย request ปลอม แล้วเซฟ response ลงไฟล์
 * ตามกฎใน src/lib/staticApi.ts → dataFile() ฝั่ง browser จะอ่านไฟล์เดียวกันนี้ผ่าน apiFetch()
 *
 * Run locally :
 *   npx tsx scripts/emit-data.ts                 ← ทั้งหมด (ต้องมี .data/db จาก sync/refresh ก่อน)
 *   npx tsx scripts/emit-data.ts --content-only  ← เฉพาะข้อมูลที่แอดมินแก้ (gacha, top40, about) — เร็ว ไม่ต่อเน็ต
 *
 * ที่มาของข้อมูล:
 *   • ข้อมูลเกม (เรนเจอร์ / สกิล / เกียร์ / ข้อความ) → .gamedata (ข้อมูลที่ถอดเอง — src/lib/gameData.ts)
 *   • Ranger/Gear Book + อันดับ PvP → .data/db/*.json (scripts/sync-rangers.ts + scripts/refresh-pvp.ts)
 *   • ดึงสดจากเว็บอื่นระหว่าง emit: อัตราใช้ตื่นพลัง/ทาเลนต์ PvP (warmycat) + รายชื่อโฟลเดอร์ /res (lerico)
 */

process.env.EMIT_NO_SCRAPE = '1'

import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
import { NextRequest } from 'next/server'
import { TRANSLATION_NAMESPACES, dataFile, emptyFallback, gearEffectsFile, gearUsersFile, itemCodeFromIconUrl, resRootFile, resRootUnitsFile } from '../src/lib/staticApi'
import { towerFloorCodes } from '../src/lib/infinityTower'
import { mainStageCodes } from '../src/lib/mainStage'
import { specialStageCodes } from '../src/lib/specialStage'
import { adventStageCodes } from '../src/lib/adventStage'
import { eventSeasonNos, eventStageCodes } from '../src/lib/eventStage'
import { labyrinthStageCodes } from '../src/lib/labyrinth'
import { spaceTrainStageKeys } from '../src/lib/spaceTrain'
import { guildRaidStageCodes } from '../src/lib/guildRaid'
import { isHiddenRanger } from '../src/lib/hiddenRangers'

const ROOT = process.cwd()
const OUT = path.join(ROOT, 'public', 'data')
const CONTENT_ONLY = process.argv.includes('--content-only')
// --only=leagues,gear (คั่นด้วย ,) → เขียนเฉพาะส่วนนั้น: global | leagues | gear | rangers | evolve | res | cast | calendar | history
const ONLY = new Set((process.argv.find(a => a.startsWith('--only='))?.slice(7) ?? '').split(',').filter(Boolean))
const want = (section: string) => ONLY.size === 0 || ONLY.has(section)
const CONCURRENCY = 16

/* eslint-disable @typescript-eslint/no-explicit-any */
type Handler = (req: any, ctx?: any) => Promise<Response> | Response

let written = 0
let skipped = 0
let failed = 0

function writeFile(rel: string, body: unknown) {
  const f = path.join(OUT, rel)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, typeof body === 'string' ? body : JSON.stringify(body))
  written++
}

const route = async (rel: string): Promise<Handler> =>
  (await import(pathToFileURL(path.join(ROOT, 'src', 'server', 'api', rel, 'route.ts')).href)).GET

/** เรียก handler ด้วย URL แบบเดียวกับที่ browser เคยเรียก แล้วเขียนไฟล์ตาม dataFile() */
async function emit(handler: Handler, apiUrl: string, params?: Record<string, string>, opts: { allowEmpty?: boolean } = {}) {
  const url = new URL(apiUrl, 'http://localhost')
  const file = dataFile(url.pathname, url.searchParams)
  if (!file) throw new Error(`no dataFile mapping for ${apiUrl}`)
  try {
    const res = await handler(new NextRequest(url), { params: Promise.resolve(params ?? {}) })
    if (res.status !== 200) {
      if (res.status !== 404) { failed++; console.warn(`  ✗ ${res.status} ${apiUrl}`) } else skipped++
      return
    }
    const text = await res.text()
    // ไม่เขียนไฟล์ที่เป็นแค่ "ค่าว่าง" — browser ใช้ emptyFallback() แทนเมื่อเจอ 404 (ลดจำนวนไฟล์ได้หลายพัน)
    const fb = emptyFallback(url.pathname, url.searchParams)
    if (!opts.allowEmpty && fb !== undefined && isEmptyLike(JSON.parse(text), fb)) { skipped++; return }
    writeFile(file, text)
  } catch (err) {
    failed++
    console.warn(`  ✗ ${apiUrl}:`, err instanceof Error ? err.message : err)
  }
}

function isEmptyLike(v: any, fb: any): boolean {
  if (!v || typeof v !== 'object') return true
  // ค่าว่าง = {} (ไม่มีคีย์ให้เทียบ) → ว่างก็ต่อเมื่อผลลัพธ์ไม่มีคีย์เลย
  if (Object.keys(fb).length === 0) return Object.keys(v).length === 0
  for (const [k, def] of Object.entries(fb)) {
    const x = v[k]
    if (Array.isArray(def) ? (Array.isArray(x) && x.length > 0) : (x !== undefined && x !== def)) return false
  }
  return true
}

async function pool<T>(items: T[], fn: (item: T) => Promise<void>, label: string) {
  let i = 0
  let done = 0
  const t0 = Date.now()
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) {
      const item = items[i++]
      await fn(item)
      if (++done % 500 === 0) console.log(`  … ${label} ${done}/${items.length}`)
    }
  }))
  console.log(`  ✓ ${label}: ${items.length} (${((Date.now() - t0) / 1000).toFixed(1)}s)`)
}

const readDb = (name: string): any[] => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, '.data', 'db', `${name}.json`), 'utf8')) ?? [] } catch { return [] }
}

// ── ส่วนที่แอดมินแก้ (gacha / top40 / about) ─────────────────────
async function emitContent() {
  console.log('[emit] content')
  const content = (n: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${n}.json`), 'utf8'))

  for (const kind of ['pools', 'gear-pools'] as const) {
    const list = await route(`gacha/${kind}`)
    await emit(list, `/api/gacha/${kind}`)
    await emit(list, `/api/gacha/${kind}?test=true`)
    const one = await route(`gacha/${kind}/[id]`)
    const rows = content(kind === 'pools' ? 'gacha-pools' : 'gacha-gear-pools') as { id: string; isActive: boolean }[]
    for (const r of rows.filter(r => r.isActive)) await emit(one, `/api/gacha/${kind}/${r.id}`, { id: r.id })
  }
  await emit(await route('top40'), '/api/top40')
  await emit(await route('custom-assets'), '/api/custom-assets')

  const profile = content('site-profile')
  writeFile(dataFile('/api/site-profile', new URLSearchParams())!, profile)
  // เทียร์ลิสต์ที่แอดมินจัด = ค่าเริ่มต้นของหน้า /custom-tierlist
  writeFile(dataFile('/api/tierlist', new URLSearchParams())!, content('tierlist'))
}

// ── ข้อมูลเกม (scrape อัตโนมัติ) ─────────────────────────────────
async function emitGameData() {
  const { LEAGUES, getGearEffectsAsync, awaitCacheReady } = await import('../src/lib/pvpScraper')
  const { gearDetailRangers } = await import('../src/lib/gearAggregate')
  await awaitCacheReady()

  const rangerIds: string[] = readDb('ranger-book').map((r: any) => r.id)
  const gearRows: any[] = readDb('gear-book')
  console.log(`[emit] game data — ${rangerIds.length} rangers, ${gearRows.length} gears, ${LEAGUES.length} leagues`)

  // ── ไฟล์รวม (ไม่มีพารามิเตอร์) ──
  if (want('global')) {
  console.log('[emit] global files')
  await emit(await route('ranger-book'), '/api/ranger-book')
  await emit(await route('gear-book'), '/api/gear-book')
  await emit(await route('ranger-abilities'), '/api/ranger-abilities')
  await emit(await route('ranger-faces'), '/api/ranger-faces')
  // Infinity Tower: ทุกชั้น + ศัตรูรายชั้น (ข้อมูลเกม endless_*)
  await emit(await route('infinity-tower'), '/api/infinity-tower')
  const towerFloor = await route('infinity-tower/[floor]')
  for (const floor of towerFloorCodes()) await emit(towerFloor, `/api/infinity-tower/${floor}`, { floor })
  // Main Stage: พื้นที่/ด่านทั้งหมด + ศัตรูรายด่าน (ข้อมูลเกม area / stage / stage_ai / stage_productline)
  await emit(await route('main-stage'), '/api/main-stage')
  const mainStage = await route('main-stage/[stage]')
  // ตาราง stage_* ยังไม่อยู่ใน branch gamedata (ก่อนส่งข้อมูลรอบแรก) → ข้ามไป ไม่ให้ทั้ง emit ล้ม
  let stageCodes: string[] = []
  try { stageCodes = mainStageCodes() } catch (e) { console.warn('  ! main-stage: ไม่มีตารางด่าน —', e instanceof Error ? e.message : e) }
  for (const stage of stageCodes) await emit(mainStage, `/api/main-stage/${stage}`, { stage })
  // Special Stage: ดาว/ด่านทั้งหมด + ศัตรูรายด่าน (ข้อมูลเกม special_*) — ยังไม่มีตาราง = ข้าม
  await emit(await route('special-stage'), '/api/special-stage')
  const specialStage = await route('special-stage/[stage]')
  let spCodes: string[] = []
  try { spCodes = specialStageCodes() } catch (e) { console.warn('  ! special-stage: ไม่มีตารางด่าน —', e instanceof Error ? e.message : e) }
  for (const stage of spCodes) await emit(specialStage, `/api/special-stage/${stage}`, { stage })
  // Advent Stage (สเตจจุติ): พื้นที่/ด่านทั้งหมด + รายชื่อเรนเจอร์ต้านทาน/ไฮเปอร์ + ศัตรูรายด่าน (ข้อมูลเกม advent_*) — ยังไม่มีตาราง = ข้าม
  await emit(await route('advent-stage'), '/api/advent-stage')
  await emit(await route('advent-stage/rangers'), '/api/advent-stage/rangers')
  const adventStage = await route('advent-stage/[stage]')
  let advCodes: string[] = []
  try { advCodes = adventStageCodes() } catch (e) { console.warn('  ! advent-stage: ไม่มีตารางด่าน —', e instanceof Error ? e.message : e) }
  for (const stage of advCodes) await emit(adventStage, `/api/advent-stage/${stage}`, { stage })
  // Event Stage (สเตจอีเว้นท์): อีเว้นท์ทุกครั้ง + ศัตรูรายด่าน (ev…) + รางวัลรายครั้ง (s…) — ยังไม่มีตาราง = ข้าม
  await emit(await route('event-stage'), '/api/event-stage')
  const eventKey = await route('event-stage/[key]')
  let evKeys: string[] = []
  try { evKeys = [...eventStageCodes(), ...eventSeasonNos().map(n => `s${n}`)] } catch (e) { console.warn('  ! event-stage: ไม่มีตารางด่าน —', e instanceof Error ? e.message : e) }
  for (const key of evKeys) await emit(eventKey, `/api/event-stage/${key}`, { key })
  // Labyrinth (เขาวงกต): แผนที่ + ด่าน + โบราณวัตถุ + โทษปรับ + รางวัล · ศัตรูรายด่าน (ข้อมูลเกม labyrinth_*) — ยังไม่มีตาราง = ข้าม
  await emit(await route('labyrinth'), '/api/labyrinth')
  const labyStage = await route('labyrinth/[stage]')
  let labyCodes: string[] = []
  try { labyCodes = labyrinthStageCodes() } catch (e) { console.warn('  ! labyrinth: ไม่มีตารางด่าน —', e instanceof Error ? e.message : e) }
  for (const stage of labyCodes) await emit(labyStage, `/api/labyrinth/${stage}`, { stage })
  // Space Train (รถไฟอวกาศ): ซีซั่น/แผนที่/สเตจ/รางวัล/กติกา + รางรายสเตจ (ข้อมูลเกม space_train_*) — ยังไม่มีตาราง = ข้าม
  await emit(await route('space-train'), '/api/space-train')
  const stLines = await route('space-train/[key]')
  let stKeys: string[] = []
  try { stKeys = spaceTrainStageKeys() } catch (e) { console.warn('  ! space-train: ไม่มีตารางราง —', e instanceof Error ? e.message : e) }
  for (const key of stKeys) await emit(stLines, `/api/space-train/${key}`, { key })
  // Guild Raid (กิลด์เรด + อีเวนต์เรด): พื้นที่/ผู้พิทักษ์/สกิล/รางวัล/กติกา + ลูกน้องรายด่าน (ข้อมูลเกม guild_raid_*) — ยังไม่มีตาราง = ข้าม
  await emit(await route('guild-raid'), '/api/guild-raid')
  const grStage = await route('guild-raid/[stage]')
  let grCodes: string[] = []
  try { grCodes = guildRaidStageCodes() } catch (e) { console.warn('  ! guild-raid: ไม่มีตารางด่าน —', e instanceof Error ? e.message : e) }
  for (const stage of grCodes) await emit(grStage, `/api/guild-raid/${stage}`, { stage })
  // EXP Calculator: EXP ต่อเลเวลผู้เล่น + ขนนก/EXP ของด่านหลัก (ข้อมูลเกม level_figure_info / stage) — ยังไม่มีตาราง = ข้าม
  await emit(await route('exp-calculator'), '/api/exp-calculator')
  // Materials Book (สมุดวัตถุดิบ): รายการวัตถุดิบ EV_MTRL + รายละเอียดทีละชิ้น (แปรรูป/แล็บ/แหล่งที่มา/สูตรที่ใช้) — ยังไม่มีตาราง = ข้าม
  await emit(await route('materials-book'), '/api/materials-book')
  const matDetail = await route('materials-book/[code]')
  let matCodes: string[] = []
  try { matCodes = (await import('../src/lib/materialsBook')).materialCodes() } catch (e) { console.warn('  ! materials-book: ไม่มีตาราง —', e instanceof Error ? e.message : e) }
  for (const code of matCodes) await emit(matDetail, `/api/materials-book/${code}`, { code })
  // Rangers Pass (เรนเจอร์พาส): รางวัลรายเลเวล FREE/PAID ทุกซีซั่น + ของในกล่อง + ป้อมพาส (ข้อมูลเกม rangers_pass_*) — ยังไม่มีตาราง = ข้าม
  await emit(await route('rangers-pass'), '/api/rangers-pass')
  // อัพเกรดปราสาท: ค่าสถานะ + ค่าใช้จ่ายรายเลเวล 17 หมวด (machine_upgrade + player_unit_reinforce_detail) — ยังไม่มีตาราง = ข้าม
  await emit(await route('machine-upgrade'), '/api/machine-upgrade')
  await emit(await route('lerico/ranger-names'), '/api/lerico/ranger-names')
  await emit(await route('lerico/equip-names'), '/api/lerico/equip-names')
  const tr = await route('translations/[lang]')
  const GAME_LANGS = ['en', 'th', 'ko', 'zh', 'ja']
  for (const lang of GAME_LANGS) {
    // bundle เต็ม (~3MB) เก็บแค่ en/th ไว้เป็นทางสำรองแบบเดิม · ko/zh/ja ใช้ไฟล์แยกหมวดอย่างเดียว
    if (lang === 'en' || lang === 'th') await emit(tr, `/api/translations/${lang}`, { lang })
    await emit(tr, `/api/translations/${lang}?only=names`, { lang })
  }
  // แยกหมวด (th เท่านั้น — โหมด en ไม่โหลดคำแปล) · LanguageContext โหลดทีละหมวดตามที่หน้าใช้ · th.json เต็มเก็บไว้เป็นทางสำรอง
  for (const lang of GAME_LANGS.filter(l => l !== 'en')) for (const ns of TRANSLATION_NAMESPACES) await emit(tr, `/api/translations/${lang}?ns=${ns}`, { lang })
  // ดัชนีค้นหาหลายภาษา (ชื่อเรนเจอร์/เกียร์/ไอเทม ทุกภาษาของเกม) — ช่องค้นหาโหลดตอนเริ่มพิมพ์
  const searchRoute = await route('search/[kind]')
  for (const kind of ['rangers', 'gears', 'items']) await emit(searchRoute, `/api/search/${kind}`, { kind })
  const sfx = await route('ranger-skill-effects')
  for (const lang of GAME_LANGS) await emit(sfx, `/api/ranger-skill-effects?lang=${lang}`)

  }

  // ── ต่อลีค ──
  if (want('leagues')) {
  console.log('[emit] leagues')
  const rangersRoute = await route('meta/rangers')
  const gearRanking = await route('meta/gear-ranking')
  const rangerDetail = await route('meta/ranger-detail')
  const rangerGear = readDb('ranger-gear')
  const leagueRows = readDb('league-rankings')
  for (const lg of LEAGUES) {
    await emit(rangersRoute, `/api/meta/rangers?league=${lg.value}`)
    await emit(gearRanking, `/api/meta/gear-ranking?league=${lg.value}`)
    const lgRow = leagueRows.find((r: any) => r.id === lg.value)
    const ranked: string[] = (lgRow?.data ?? []).map((r: any) => r.id)
    await pool(ranked, id => emit(rangerDetail, `/api/meta/ranger-detail?id=${encodeURIComponent(id)}&league=${lg.value}`, undefined, { allowEmpty: true }), `ranger-detail L${lg.value}`)

    // เรนเจอร์ที่ใช้เกียร์แต่ละชิ้น (gear-detail แบบไม่ใช่ effectsOnly)
    const rows = rangerGear.filter((r: any) => r.league === lg.value)
      .map((r: any) => ({ rangerId: r.rangerId, gearData: r.gearData, sampled: r.sampled }))
    const names = new Map<string, string>((lgRow?.data ?? []).map((r: any) => [r.id, r.name]))
    const used = new Set<string>()
    for (const r of rows) for (const slot of ['WPN', 'AMR', 'ACC']) for (const g of r.gearData?.[slot] ?? []) used.add(g.iconUrl)
    for (const iconUrl of used) {
      const code = itemCodeFromIconUrl(iconUrl)
      if (!code) continue
      const list = gearDetailRangers(rows, iconUrl, id => names.get(id) ?? id)
      if (list.length) writeFile(gearUsersFile(lg.value, code), list)
    }
  }

  }

  // ── ต่อเกียร์: effects ทุกระดับ 0–5 ──
  if (want('gear')) {
  console.log('[emit] gear effects')
  const codes = [...new Set(gearRows.map((g: any) => itemCodeFromIconUrl(g.iconUrl)).filter(Boolean) as string[])]
  await pool(codes, async (code) => {
    const byLevel: Record<string, unknown> = {}
    for (let lv = 0; lv <= 5; lv++) byLevel[lv] = await getGearEffectsAsync(code, lv)
    if (byLevel['5']) writeFile(gearEffectsFile(code), byLevel)
  }, 'gear effects')
  const spec = await route('gear/spec-plus/[id]')
  await pool(codes, code => emit(spec, `/api/gear/spec-plus/${code}`, { id: code }), 'spec-plus')

  }

  // ── ต่อเรนเจอร์ ──
  if (want('rangers')) {
  console.log('[emit] per-ranger files')
  const stats = await route('meta/ranger-stats')
  const talents = await route('ranger/talents/[id]')
  const awakening = await route('ranger/awakening/[id]')
  const projectile = await route('ranger/projectile/[id]')
  const usage = await route('ranger/usage-ranking/[id]')
  await pool(rangerIds, async (id) => {
    const e = encodeURIComponent(id)
    await emit(stats, `/api/meta/ranger-stats?id=${e}`)
    await emit(stats, `/api/meta/ranger-stats?id=${e}&level=1`)
    await emit(talents, `/api/ranger/talents/${e}`, { id })
    await emit(awakening, `/api/ranger/awakening/${e}`, { id })
    await emit(projectile, `/api/ranger/projectile/${e}`, { id })
    for (const lg of LEAGUES) await emit(usage, `/api/ranger/usage-ranking/${e}?league=${lg.value}`, { id })
  }, 'rangers')
  }

  if (want('evolve')) await emitEvolve(rangerIds)
  if (want('res')) await emitResRoot()
  if (want('cast')) await emitCastTimes(rangerIds)
  // ปฏิทินอีเว้นท์: ต้องมาหลัง /res (ใช้วันที่โฟลเดอร์ของเรนเจอร์ใน res/root-units.json เป็นเดือนที่ออก)
  if (want('calendar') || want('res')) await emit(await route('calendar'), '/api/calendar')
  // ประวัติอัปเดต (/update-history): .gamedata/history → /data/update-history (+ การแก้ด้วยมือใน content/update-history)
  if (want('history')) {
    const { emitUpdateHistory } = await import('./update-history')
    emitUpdateHistory()
  }
}

// ── เวลาร่ายสกิล (cast time) ของเรนเจอร์ทุกร่าง → /data/ranger-cast-time/<id>.json ──
//    เดิมป๊อปอัปเรนเจอร์ทุกหน้าดึง <id>-body.sam ผ่าน Worker แล้วคำนวณในเครื่อง (กินโควต้า Worker ทุกครั้งที่เปิด/ชี้)
//    ตอนนี้คำนวณที่นี่ (Node ไม่ติด CORS → ดึงจาก lerico ตรง) · แคชใน .data/db/cast-times.json (branch `data` เก็บต่อทุกรอบ)
//    ดึงใหม่เฉพาะตัวที่ยังไม่มีในแคช หรือวันที่โฟลเดอร์บน lerico เปลี่ยน (res/root-units.json) — รอบปกติแทบไม่ต้องดึง
const CAST_CACHE = path.join(ROOT, '.data', 'db', 'cast-times.json')
type CastCache = Record<string, { d: string; v: Record<string, unknown> | null }>
async function emitCastTimes(rangerIds: string[]) {
  const { parseSAMFrameCounts, extractCastTimes } = await import('../src/lib/samParser')
  const LERICO = 'https://rangers.lerico.net'
  const WARMYCAT_RAW = 'https://raw.githubusercontent.com/mti0224/rangerbook_res/main/'
  let cache: CastCache = {}
  try { cache = JSON.parse(fs.readFileSync(CAST_CACHE, 'utf8')) } catch { /* เริ่มใหม่ */ }
  let dirDate = new Map<string, string>()
  try {
    const units = JSON.parse(fs.readFileSync(path.join(OUT, resRootUnitsFile), 'utf8')) as { entries: { name: string; date: string }[] }
    dirDate = new Map(units.entries.map(e => [e.name, e.date]))
  } catch { /* ไม่มีสารบัญ → ใช้แคชเดิมทั้งหมด ดึงเฉพาะตัวที่ยังไม่เคยมี */ }

  // CAST_ONLY=u1657e-sh,u1459e-elle → ทดสอบเฉพาะบางตัว (ไม่เขียนแคช)
  const only = process.env.CAST_ONLY ? new Set(process.env.CAST_ONLY.split(',')) : null
  const ids = [...new Set(rangerIds)].filter(id => /^[ug][0-9][a-z0-9_-]*$/.test(id) && !isHiddenRanger(id) && (!only || only.has(id)))
  const need = ids.filter(id => !cache[id] || (dirDate.has(id) && cache[id].d !== dirDate.get(id)))
  const get = async (url: string) => { try { const r = await fetch(url); return r.ok ? r : null } catch { return null } }
  let fetched = 0, missing = 0, bad = 0
  if (need.length) await pool(need, async (id) => {
    const rel = `${id}/${id}-body.sam`
    const res = (await get(`${LERICO}/res/${rel}`)) ?? (await get(WARMYCAT_RAW + rel))
    let v: Record<string, unknown> | null = null
    if (res) {
      try { v = { ...extractCastTimes(parseSAMFrameCounts(await res.arrayBuffer())) }; fetched++ } catch { bad++ }
    } else missing++
    // ดึงไม่ได้ชั่วคราว (เน็ต) ไม่จำ — รอบหน้าลองใหม่ · ไม่มีไฟล์/แปลงไม่ได้ จำเป็น null (ไม่ต้องดึงซ้ำจนกว่าโฟลเดอร์เปลี่ยน)
    cache[id] = { d: dirDate.get(id) ?? cache[id]?.d ?? '', v }
  }, 'cast-times (fetch)')
  if (!only) {
    fs.mkdirSync(path.dirname(CAST_CACHE), { recursive: true })
    fs.writeFileSync(CAST_CACHE, JSON.stringify(cache))
  }

  // รูปแบบเดียวกับ castTime() ใน staticApi.ts เดิม · ไม่มีข้อมูล = ทุกช่อง null (ป๊อปอัปแสดง "—" เหมือนเดิม ไม่ต้องถาม Worker)
  for (const id of ids) {
    const v = cache[id]?.v
    writeFile(`ranger-cast-time/${id}.json`, { unitCode: id, ...(v ?? { skill1: null, skill2: null, recovery1: null, recovery2: null }) })
  }
  console.log(`  ✓ cast-times: ${ids.length} files · fetched ${fetched} · no .sam ${missing} · unreadable ${bad} · from cache ${ids.length - need.length}`)
}

// ── สายวิวัฒนาการ: จากข้อมูลเกม (ลิงก์ร่างถัดไปในตาราง unit — src/lib/gameData.ts) ──
//    เดิมถาม getRanger ของ lerico ทีละตัวแล้วแคชไว้ — ตรวจแล้วได้สายเดียวกันทุกตัว
async function emitEvolve(rangerIds: string[]) {
  console.log('[emit] evolve chains')
  const { getRawRanger, getTierInfo } = await import('../src/lib/rangerData')
  const { gameEvolveChain, gameText } = await import('../src/lib/gameData')
  const { cleanUnitName } = await import('../src/lib/unitName')
  const nameData = gameText('en', 'UNIT')
  const nameOf = (id: string) => cleanUnitName(nameData[`${id}_nm`] ?? id)

  const done = new Set<string>()
  for (const id of rangerIds) {
    const ids = gameEvolveChain(id)
    if (ids.length < 2 || done.has(id)) continue
    const chain = await Promise.all(ids.map(async cid => {
      const raw = await getRawRanger(cid)
      const tier = raw ? getTierInfo(raw) : null
      return { id: cid, name: nameOf(cid), grade: typeof raw?.grade === 'number' ? raw.grade : null, tierIconKey: tier?.tierIconKey ?? '', tierLabel: tier?.tierLabel ?? '' }
    }))
    for (const cid of new Set([id, ...ids])) {
      writeFile(dataFile(`/api/ranger/evolve/${encodeURIComponent(cid)}`, new URLSearchParams())!, { chain })
      done.add(cid)
    }
  }
  console.log(`  ✓ evolve: ${done.size} rangers in chains`)
}

// ── หน้า /res: รายการโฟลเดอร์ชั้นบนสุด (ตัดโฟลเดอร์ว่างออก — ต้องเปิดดูทีละโฟลเดอร์ ~950 ครั้ง) ──
async function emitResRoot() {
  console.log('[emit] /res root listing')
  const { parseResIndex, isUnitDir } = await import('../src/lib/resIndex')
  const ORIGIN = 'https://rangers.lerico.net/res/'
  const get = async (p: string, showUnits = false) => {
    const r = await fetch(ORIGIN + p, { headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0' } })
    if (!r.ok) throw new Error(String(r.status))
    return parseResIndex(await r.text(), showUnits)
  }
  try {
    const allEntries = await get('', true)
    if (!allEntries.length) throw new Error('Empty Lerico resource index')
    const entries = allEntries.filter(e => e.kind !== 'dir' || !isUnitDir(e.name))
    const dirs = entries.filter(e => e.kind === 'dir')
    const keep = new Set<string>()
    await pool(dirs, async (d) => {
      try { if ((await get(`${d.name}/`)).length > 0) keep.add(d.name) } catch { keep.add(d.name) }
    }, 'res dirs')

    // โหมดขั้นสูงของหน้า /res: โฟลเดอร์เรนเจอร์ (u…/g…) ที่มีไฟล์ให้ดูจริง — ตัดโฟลเดอร์ว่าง / มีแต่ .db ทิ้งเหมือนกัน
    const units = allEntries.filter(e => e.kind === 'dir' && isUnitDir(e.name))
    const keepUnits = new Set<string>()
    await pool(units, async (d) => {
      try { if ((await get(`${d.name}/`)).length > 0) keepUnits.add(d.name) } catch { keepUnits.add(d.name) }
    }, 'res unit dirs')
    // เรนเจอร์ที่เจ้าของเว็บซ่อนไว้ (src/lib/hiddenRangers.ts) ไม่ใส่ในรายการ
    writeFile(resRootFile, { path: '', entries: entries.filter(e => (e.kind !== 'dir' || keep.has(e.name)) && !isHiddenRanger(e.name)) })
    writeFile(resRootUnitsFile, { path: '', entries: units.filter(e => keepUnits.has(e.name) && !isHiddenRanger(e.name)) })
  } catch (err) {
    failed++
    console.warn('  ✗ res root:', err)
  }
}

async function main() {
  const t0 = Date.now()
  fs.mkdirSync(OUT, { recursive: true })
  if (!CONTENT_ONLY && ONLY.size === 1 && ONLY.has('res')) {
    await emitResRoot()
    if (failed) throw new Error('Could not refresh /res')
    return
  }
  if (ONLY.size === 0 || ONLY.has('content')) await emitContent()
  if (!CONTENT_ONLY && !(ONLY.size === 1 && ONLY.has('content'))) await emitGameData()
  console.log(`\n[emit] เสร็จ ${((Date.now() - t0) / 1000).toFixed(0)}s — เขียน ${written} ไฟล์, ข้าม ${skipped}, ล้มเหลว ${failed}`)
  const { flushDb } = await import('../src/lib/db')
  flushDb()
  process.exit(0)
}

main().catch((err) => {
  console.error('[emit] Fatal:', err)
  process.exit(1)
})
