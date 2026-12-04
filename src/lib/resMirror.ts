// ====================================================
// resMirror — ไฟล์/โฟลเดอร์ของ lerico res/ ที่ copy มาไว้บนเว็บเราตอน deploy (scripts/mirror-res.ts)
//   window.__kiwiMirror (จาก /gameres/res/_list.js) = Set ของ path ใต้ res/ ที่โหลดจากเว็บเราได้
//     "dir/file.png"  ไฟล์เดียว
//     "dir/"          ทั้งโฟลเดอร์ + รายชื่อไฟล์ (dir/_index.txt — แถวแบบเดียวกับ nginx autoindex ของ lerico)
// ใช้ที่นี่ก่อนยิง Worker เสมอ: เว็บเราไม่กินโควตาฟรี 100,000 ครั้ง/วันของ Worker
// (<img> กับ fetch() ไฟล์เดี่ยวมี public/game-res.js เปลี่ยนให้อยู่แล้ว — ไฟล์นี้สำหรับรายชื่อโฟลเดอร์ / เสียง _raw)
// ====================================================

const MIRROR_BASE = '/gameres/res/'

function mirrorSet(): Set<string> | undefined {
  return (globalThis as { __kiwiMirror?: Set<string> }).__kiwiMirror
}

/** path ใต้ res/ (ไม่มี query) ที่โหลดจากเว็บเราได้ → URL บนเว็บเรา · ไม่มี = null */
export function mirrorFileUrl(path: string): string | null {
  const cut = path.search(/[?#]/)
  const clean = cut < 0 ? path : path.slice(0, cut)
  return mirrorSet()?.has(clean) ? MIRROR_BASE + path : null
}

/** รายชื่อไฟล์ของโฟลเดอร์ที่ copy ไว้ทั้งโฟลเดอร์ → URL ของ _index.txt · ไม่มี = null */
export function mirrorDirIndexUrl(dir: string): string | null {
  const d = dir.replace(/^\/+|\/+$/g, '')
  return d && mirrorSet()?.has(`${d}/`) ? `${MIRROR_BASE}${d}/_index.txt` : null
}
