// ====================================================
// mirror-res.ts — copy the hot rangers.lerico.net/res/ files onto GitHub Pages at deploy time
//
// Why: every file loaded through the Worker (api.ranger-kiwi.com/lerico/res/...) counts against the free
// 100,000 requests/day quota, even when it is served from the edge cache. The animations and atlases that every
// visitor loads (site background, stage pages, lobby) used up the quota within a few hours. Files served from our
// own site cost nothing and come from the same origin (no CORS, canvas never tainted).
//
//   scripts/res-mirror.json  "files": paths under res/ ({a,b} expands)
//                            "dirs":  whole folders (every file in the lerico directory index + the index itself)
//                            "fromData": public/data/*.json files (loaded from branch `data` before this step) → every
//                                     rangers.lerico.net/res/ image URL inside + <twrNN>/<twrNN>-thum.png for each "twrNN" id
//                                     (pages with long, monthly-growing icon lists, e.g. /rangers-pass: no hand-kept list)
//   → public/gameres/res/<path>              the downloaded file (gitignored; rebuilt by every deploy, so it stays fresh)
//   → public/gameres/res/<dir>/_index.txt    a rebuilt directory index (same row format as lerico's nginx autoindex,
//                                            names/dates/sizes only: never lerico's HTML, so nothing runs on our origin)
//   → public/gameres/res/_list.js            self.__kiwiMirror = new Set([...paths that succeeded, "<dir>/" per folder])
// The site reads a folder's listing from _index.txt when "<dir>/" is in the set (src/lib/resMirror.ts) and treats a
// file missing from a mirrored folder as missing (no Worker request).
// public/game-res.js reads __kiwiMirror and sends <img> and fetch() of those paths to /gameres/... instead of the
// Worker. A file that fails to download is left out of the list, so it keeps loading through the Worker as before.
// hd/... paths are not downloaded: they must already be committed in public/gameres/hd (the APK copy).
//
//   npx tsx scripts/mirror-res.ts          (Deploy workflow, step "Mirror hot game files from Lerico")
// Never fails the build: lerico down = an empty list = the site behaves exactly as before.
// ====================================================

import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const ROOT = join(__dirname, '..')
const DATA = join(ROOT, 'public/data')
const OUT = join(ROOT, 'public/gameres/res')
const HD = join(ROOT, 'public/gameres')
const LERICO = 'https://rangers.lerico.net/res/'
// Same rule as FILE in public/game-res.js and resKey() in the Worker
// plus the game sounds under _raw/sounds/ (the only _raw/ files the site uses: ANME demo scenes)
const SAFE = /^(?:(?!_raw\/)[\w][\w.@+-]*(?:\/[\w][\w.@+-]*)*\.(?:png|jpe?g|webp|gif|json|plist|sam|fnt|atlas)|_raw\/sounds\/[\w][\w.@+-]*\.ogg)$/i
/** A folder that may be mirrored whole (no _raw/, no ..) */
const SAFE_DIR = /^(?!_raw\/)[\w][\w.@+-]*(?:\/[\w][\w.@+-]*)*$/
/** One row of lerico's nginx autoindex: name, date, size */
const ROW = /<a href="([\w][\w.@+-]*)">[^<]*<\/a>\s*(\d{2}-[A-Za-z]{3}-\d{4} \d{2}:\d{2})\s+(\d+)/g

/** "a/{x,y}.{p,q}" → a/x.p a/x.q a/y.p a/y.q */
function expand(pattern: string): string[] {
  const m = pattern.match(/\{([^{}]*)\}/)
  if (!m) return [pattern]
  return m[1].split(',').flatMap(alt => expand(pattern.slice(0, m.index) + alt + pattern.slice(m.index! + m[0].length)))
}

/** Reject error pages that come back as 200 (HTML, empty bodies) */
function looksValid(path: string, buf: Buffer): boolean {
  if (buf.length === 0) return false
  const ext = path.split('.').pop()!.toLowerCase()
  if (ext === 'png') return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (ext === 'ogg') return buf.subarray(0, 4).toString('latin1') === 'OggS'
  if (ext === 'sam') return buf.subarray(0, 4).toString('latin1') === 'MAS.'
  if (ext === 'plist') {
    const head = buf.subarray(0, 64).toString('latin1').trimStart()
    return head.startsWith('<?xml') || head.startsWith('<plist') || head.startsWith('bplist')
  }
  return !/^\s*<(!doctype|html)/i.test(buf.subarray(0, 64).toString('latin1'))
}

async function download(path: string): Promise<Buffer> {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(LERICO + path, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30_000) })
      if (res.status === 404) throw new Error('404')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      if (new URL(res.url).hostname !== 'rangers.lerico.net') throw new Error('redirected off lerico')
      const buf = Buffer.from(await res.arrayBuffer())
      if (!looksValid(path, buf)) throw new Error('not a valid file')
      return buf
    } catch (err) {
      last = err
      if (err instanceof Error && err.message === '404') break
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1)))
    }
  }
  throw last
}

/** Read a lerico folder index → rows we can trust (names limited to SAFE characters, numeric sizes) */
async function listDir(dir: string): Promise<{ name: string; date: string; size: string }[]> {
  const res = await fetch(`${LERICO}${dir}/`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (new URL(res.url).hostname !== 'rangers.lerico.net') throw new Error('redirected off lerico')
  const rows = [...(await res.text()).matchAll(ROW)].map(m => ({ name: m[1], date: m[2], size: m[3] }))
  if (!rows.length) throw new Error('empty or unreadable index')
  return rows
}

/** Image paths used by generated data files: lerico res/ URLs + tower thumbnails of every "twrNN" id */
async function imagesInData(files: string[]): Promise<string[]> {
  const out: string[] = []
  for (const f of files) {
    if (!/^[\w-]+\.json$/.test(f)) throw new Error(`Unsafe fromData file: ${f}`)
    let text: string
    try { text = await readFile(join(DATA, f), 'utf8') } catch { console.log(`fromData: ${f} not found, skipped`); continue }
    const before = out.length
    for (const m of text.matchAll(/https:\/\/rangers\.lerico\.net\/res\/([\w][\w.@+\/-]*\.(?:png|jpe?g|webp))/g)) out.push(m[1])
    for (const m of text.matchAll(/"(twr\d+)"/g)) out.push(`${m[1]}/${m[1]}-thum.png`)
    console.log(`fromData: ${f} → ${new Set(out.slice(before)).size} images`)
  }
  return out
}

async function main() {
  const conf = JSON.parse(await readFile(join(ROOT, 'scripts/res-mirror.json'), 'utf8')) as { files: string[]; dirs?: string[]; fromData?: string[] }
  const dirs = [...new Set((conf.dirs ?? []).flatMap(expand))].sort()
  const badDirs = dirs.filter(d => !SAFE_DIR.test(d))
  if (badDirs.length) throw new Error(`Unsafe dirs in res-mirror.json: ${badDirs.join(', ')}`)
  const fromFiles = [...conf.files.flatMap(expand), ...await imagesInData(conf.fromData ?? [])]
  const bad = fromFiles.filter(p => !SAFE.test(p))
  if (bad.length) throw new Error(`Unsafe paths in res-mirror.json: ${bad.join(', ')}`)

  await rm(OUT, { recursive: true, force: true })
  await mkdir(OUT, { recursive: true })

  const ok: string[] = []
  const failed: string[] = []

  // Whole folders: write our own index, then queue every file it lists. A folder only counts as mirrored ("<dir>/" in
  // the list) when every file in it downloaded, because the site then stops asking the Worker for anything in it.
  const dirFiles = new Map<string, string[]>()
  for (const dir of dirs) {
    try {
      const rows = (await listDir(dir)).filter(r => SAFE.test(`${dir}/${r.name}`))
      await mkdir(join(OUT, dir), { recursive: true })
      await writeFile(join(OUT, dir, '_index.txt'),
        rows.map(r => `<a href="${r.name}">${r.name}</a> ${r.date} ${r.size}`).join('\n') + '\n')
      dirFiles.set(dir, rows.map(r => `${dir}/${r.name}`))
    } catch (err) {
      failed.push(`${dir}/ (${err instanceof Error ? err.message : err})`)
    }
  }

  const paths = [...new Set([...fromFiles, ...[...dirFiles.values()].flat()])].sort()
  let bytes = 0
  const queue = [...paths]
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      try {
        if (path.startsWith('hd/')) {
          await stat(join(HD, path))
        } else {
          const buf = await download(path)
          await mkdir(dirname(join(OUT, path)), { recursive: true })
          await writeFile(join(OUT, path), buf)
          bytes += buf.length
        }
        ok.push(path)
      } catch (err) {
        failed.push(`${path} (${err instanceof Error ? err.message : err})`)
      }
    }
  }))
  const done = new Set(ok)
  for (const [dir, list] of dirFiles) if (list.every(p => done.has(p))) ok.push(`${dir}/`)
  ok.sort()

  await writeFile(join(OUT, '_list.js'),
    '// Generated by scripts/mirror-res.ts: lerico res/ paths served from /gameres (see public/game-res.js)\n' +
    `self.__kiwiMirror = new Set(${JSON.stringify(ok)})\n`)

  console.log(`Mirrored ${done.size}/${paths.length} files + ${ok.length - done.size}/${dirs.length} folders (${(bytes / 1048576).toFixed(1)} MB) into public/gameres/res`)
  if (failed.length) console.log(`Not mirrored (still served through the Worker):\n  ${failed.join('\n  ')}`)
}

main().catch(err => {
  // Never block a deploy over this: without a list the site loads everything the old way
  console.error('mirror-res failed:', err)
  process.exitCode = 0
})
