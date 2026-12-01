import { writeFile } from 'node:fs/promises'
import { parseResIndex } from '../src/lib/resIndex'

async function listing(folder: string) {
  const response = await fetch('https://rangers.lerico.net/res/' + folder, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`Lerico ${folder}: HTTP ${response.status}`)
  return parseResIndex(await response.text())
}

async function main() {
  const [root, images] = await Promise.all([listing(''), listing('user_profile_img/')])
  const fortresses = root.filter(e => e.kind === 'dir' && /^twr\d+$/.test(e.name)).map(e => e.name)
  const profiles = images.filter(e => e.kind === 'file' && /^profile_[\w-]+\.png$/i.test(e.name)).map(e => e.name.slice(0, -4))
  if (!fortresses.includes('twr45') || !profiles.includes('profile_img_001')) throw new Error('Incomplete lobby catalog')
  await writeFile('src/app/lobby/catalog.json', JSON.stringify({ fortresses, profiles }, null, 2) + '\n')
  console.log(`Lobby: ${fortresses.length} fortresses, ${profiles.length} profile pictures`)
}

main().catch(error => { console.error(error); process.exitCode = 1 })
