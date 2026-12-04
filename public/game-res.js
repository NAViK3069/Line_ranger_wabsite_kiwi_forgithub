// ====================================================
// game-res.js — เลือกที่โหลดรูป/ไฟล์เกมของ rangers.lerico.net/res/ ให้ถูกที่ (ประหยัดโควตาฟรีของ Worker)
//
// Worker (api.ranger-kiwi.com) ฟรีวันละ 100,000 ครั้ง — นับทุกครั้งที่มีคนขอ แม้ไฟล์จะอยู่ใน cache ของ Cloudflare แล้ว
// เคยส่งรูปเกมทุกรูปผ่าน Worker → โควตาหมดภายใน 4–5 ชม. (พื้นหลังทั้งเว็บ 10 ไฟล์ต่อคน + หน้าสเตจหน้าละ 30–50 ไฟล์)
// ตอนนี้แต่ละไฟล์ไปที่ที่ถูกที่สุดที่ยังใช้ได้:
//   1. ไฟล์ยอดนิยมที่ copy มาไว้บนเว็บเราเองตอน deploy (scripts/mirror-res.ts → /gameres/res/... · รายชื่อใน
//      /gameres/res/_list.js = window.__kiwiMirror) → โหลดจากเว็บเรา: ไม่ใช้โควตา · โดเมนเดียวกัน (canvas ไม่ taint)
//      ทั้ง <img> และ fetch() (anime .sam / atlas .plist+.png ที่หน้าใช้วาด canvas)
//   2. <img> ธรรมดา (ไม่ได้ตั้ง crossOrigin) → โหลดจาก lerico ตรงๆ: <img> ไม่ต้องใช้หัว CORS และ lerico ก็อยู่หลัง
//      CDN ของ Cloudflare เหมือนกัน (เร็วพอกัน) — รวมรูปที่หน้าส่ง URL ของ Worker มาเอง (lericoProxy) ด้วย
//   3. <img crossOrigin> และ fetch() ไฟล์ที่ไม่ได้ copy ไว้ → ผ่าน Worker ตามเดิม (ต้องใช้หัว CORS)
// ถอยเมื่อโหลดไม่ขึ้น: เว็บเรา → (Worker ถ้ารูปต้องใช้ CORS) → lerico · หมดทางแล้วปล่อย error ให้หน้า/warmycat-images.js
// ต้องโหลดก่อนโค้ดของหน้า (strategy="beforeInteractive") และก่อน warmycat-images.js
// ====================================================
(() => {
  const script = document.currentScript || document.querySelector('script[src="/game-res.js"]')
  const worker = (script && script.dataset.worker || '').replace(/\/+$/, '')

  const LERICO = 'https://rangers.lerico.net/res/'
  const PROXY = worker ? worker + '/lerico/res/' : null
  // เฉพาะไฟล์ชนิดที่ Worker ยอมรับ (ไม่ใช่รายการโฟลเดอร์ / ไม่ใช่ _raw/) — ตรงกับ resKey ใน Worker
  const FILE = /^(?!_raw\/)[\w][\w.@+-]*(?:\/[\w][\w.@+-]*)*\.(?:png|jpe?g|webp|gif|json|plist|m4a|ogg|mp3|sam|fnt|atlas)$/i

  /** URL ไฟล์เกม (lerico ตรง หรือผ่าน Worker) → { path ใต้ res/, query } · ไม่ใช่ = null */
  const resPath = url => {
    if (typeof url !== 'string') return null
    const base = url.startsWith(LERICO) ? LERICO : PROXY && url.startsWith(PROXY) ? PROXY : null
    if (!base) return null
    const rest = url.slice(base.length)
    const cut = rest.search(/[?#]/)
    const path = cut < 0 ? rest : rest.slice(0, cut)
    return FILE.test(path) ? { path, query: cut < 0 ? '' : rest.slice(cut), viaWorker: base === PROXY } : null
  }
  /** ไฟล์ที่ copy ไว้บนเว็บเรา → URL เต็ม · ไม่มี = null (hd/... = ไฟล์ APK ใน public/gameres/hd) */
  const mirrorUrl = (path, query) => {
    const list = window.__kiwiMirror
    if (!list || !list.has(path)) return null
    return location.origin + '/gameres/' + (path.startsWith('hd/') ? '' : 'res/') + path + query
  }

  // ── <img> ──
  // ทางถอยที่เหลือของแต่ละรูป (ตั้งใหม่ทุกครั้งที่หน้าเปลี่ยน src)
  const chains = new WeakMap()
  const srcProp = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  const setAttr = Element.prototype.setAttribute
  const onImgError = event => {
    const img = event.target
    if (!(img instanceof HTMLImageElement)) return
    const rest = chains.get(img)
    if (!rest || !rest.length) return
    // หยุดไม่ให้ onError ของหน้าเห็น error นี้ (หน้าจะคิดว่าไฟล์ไม่มีแล้วซ่อนรูป)
    event.stopImmediatePropagation()
    const failed = img.currentSrc || img.src
    if (PROXY && failed.startsWith(PROXY) && window.__kiwiWorkerSuspect) window.__kiwiWorkerSuspect()
    const next = rest.shift()
    // lerico ไม่มีหัว CORS — ถ้ารูปขอแบบ crossOrigin จะโหลดไม่ขึ้น
    if (next.startsWith(LERICO)) img.removeAttribute('crossorigin')
    srcProp.set.call(img, next)
  }
  const watch = img => {
    if (img.__gameRes) return
    img.__gameRes = true
    // capture บนตัวรูปเอง = ทำงานก่อน img.onerror / React onError (ใช้กับ new Image() ที่ไม่ได้อยู่ใน DOM ด้วย)
    img.addEventListener('error', onImgError, true)
  }
  const rewrite = (img, value) => {
    const r = resPath(value)
    if (!r) { chains.delete(img); return value }
    const lerico = LERICO + r.path + r.query
    const order = []
    const mirror = mirrorUrl(r.path, r.query)
    if (mirror) order.push(mirror)
    // React ตั้ง src ทีหลัง prop อื่น → crossOrigin มาก่อนเสมอ · new Image() ในโค้ดเราก็ตั้ง crossOrigin ก่อน src
    if (img.hasAttribute('crossorigin') && PROXY) order.push(PROXY + r.path + r.query)
    order.push(lerico)
    chains.set(img, order.slice(1))
    watch(img)
    return order[0]
  }
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    enumerable: srcProp.enumerable,
    get() { return srcProp.get.call(this) },
    set(value) { srcProp.set.call(this, rewrite(this, value)) },
  })
  Element.prototype.setAttribute = function (name, value) {
    if (this instanceof HTMLImageElement && typeof name === 'string' && name.toLowerCase() === 'src') value = rewrite(this, String(value))
    return setAttr.call(this, name, value)
  }
  // รูปที่ตั้ง src ไว้ก่อนแล้ว (ไม่ผ่าน setter) — ดัก error ที่ระดับหน้า
  document.addEventListener('error', onImgError, true)

  // ── fetch() ──
  const nativeFetch = window.fetch.bind(window)
  const urlOf = input => (typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url)
  /** fetch ไฟล์ที่ copy ไว้ → เว็บเรา (ไม่ขึ้น = ถอยไปทางเดิม) */
  const mirrored = (input, init, fallback) => {
    if (typeof input !== 'string' && !(input instanceof URL)) return null
    if (init && init.method && init.method.toUpperCase() !== 'GET') return null
    const r = resPath(urlOf(input))
    const mirror = r && mirrorUrl(r.path, r.query)
    if (!mirror) return null
    return nativeFetch(mirror, init).then(res => (res.ok ? res : fallback()), err => {
      if (err && err.name === 'AbortError') throw err
      return fallback()
    })
  }

  if (!PROXY) {
    window.fetch = function (input, init) {
      return mirrored(input, init, () => nativeFetch(input, init)) || nativeFetch(input, init)
    }
    return
  }

  // ── แจ้งคนดูเมื่อ Worker ใช้ไม่ได้ (เกินโควตาฟรีรายวัน → Cloudflare ตอบ 429 "error code: 1027") ──
  // หน้าตอบ 429 ของ Cloudflare ไม่มีหัว CORS → ในเบราว์เซอร์เห็นแค่ fetch ล้ม ("Failed to fetch") อ่าน status ไม่ได้
  // เลย: มีอะไรผ่าน Worker แล้วล้ม → ยิงไฟล์เล็กๆ ไปเช็ค 1 ครั้ง (ไม่ใช่ทุกครั้ง · พักเช็คซ้ำ 2 นาที)
  //   เช็คแล้วล้ม/429 = Worker ใช้ไม่ได้จริง → window.__kiwiWorkerDown = true + event 'kiwi:worker-down'
  //   (src/components/WorkerDownNotice.tsx แสดงแถบบอกเวลารีเซ็ต 00:00 UTC ตามเวลาในเครื่องคนดู)
  const PROBE = PROXY + 'event_stage_ticket_reward/event_stage_ticket_reward.plist'
  let probing = false, lastProbe = 0
  const markDown = () => {
    if (window.__kiwiWorkerDown) return
    window.__kiwiWorkerDown = true
    window.dispatchEvent(new Event('kiwi:worker-down'))
  }
  const suspect = () => {
    if (window.__kiwiWorkerDown || probing || navigator.onLine === false || Date.now() - lastProbe < 120000) return
    probing = true
    lastProbe = Date.now()
    nativeFetch(PROBE, { cache: 'no-store' })
      .then(r => { if (r.status === 429 || r.status >= 500) markDown() }, markDown)
      .finally(() => { probing = false })
  }
  window.__kiwiWorkerSuspect = suspect
  const viaWorker = (input, init) => {
    const p = nativeFetch(input, init)
    const u = urlOf(input)
    if (typeof u !== 'string' || !u.startsWith(worker + '/')) return p
    return p.then(r => { if (r.status === 429) suspect(); return r }, e => { suspect(); throw e })
  }
  window.fetch = function (input, init) {
    return mirrored(input, init, () => viaWorker(input, init)) || viaWorker(input, init)
  }
  // รูปที่ Worker โหลดไม่ขึ้นแล้วถอยไป lerico ก็เป็นสัญญาณเหมือนกัน (onImgError เรียก __kiwiWorkerSuspect)
})()
