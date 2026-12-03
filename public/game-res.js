// ====================================================
// game-res.js — รูปเกมของ rangers.lerico.net โหลดผ่าน Worker ของเรา (api.ranger-kiwi.com/lerico/res/...)
//
// Worker เก็บไฟล์ไว้ใน cache ที่ edge ของ Cloudflare (ใกล้คนเปิดเว็บ) และตรวจของใหม่กับ lerico วันละครั้ง
// (worker/src/index.ts หัวข้อ 1b) — ไม่ต้องรอ lerico ทุกครั้ง · ไม่ใช้ R2 จึงไม่ต้องผูกบัตร ไม่มีทางเสียเงิน
//   1. <img> (ทั้งใน DOM และ new Image()) ที่ชี้ https://rangers.lerico.net/res/<ไฟล์> → <Worker>/lerico/res/<ไฟล์>
//      ไม่ต้องแก้โค้ดทุกหน้า และ URL ในไฟล์ข้อมูล /data ที่ยังเป็น lerico ก็ได้ด้วย
//   2. Worker ใช้ไม่ได้ (เกินโควตาฟรี 100,000 ครั้ง/วัน · ล่ม) → ถอยไปโหลดจาก lerico ตรงๆ เหมือนเดิม
//      lerico ก็ไม่มี → ปล่อย error ต่อตามเดิม (warmycat-images.js / onError ของหน้า)
// fetch() ไม่ต้องเปลี่ยน — โค้ดของหน้าที่ fetch ไฟล์เกมเรียกผ่าน Worker อยู่แล้ว (lerico ไม่มี CORS)
// ทำงานเฉพาะเมื่อตั้ง NEXT_PUBLIC_WORKER_URL (layout.tsx ส่งมาเป็น data-worker)
// ต้องโหลดก่อนโค้ดของหน้า (strategy="beforeInteractive") และก่อน warmycat-images.js
// ====================================================
(() => {
  const script = document.currentScript || document.querySelector('script[src="/game-res.js"]')
  const worker = (script && script.dataset.worker || '').replace(/\/+$/, '')
  if (!worker) return

  const LERICO = 'https://rangers.lerico.net/res/'
  const PROXY = worker + '/lerico/res/'
  // เฉพาะไฟล์ชนิดที่ Worker ยอมรับ (ไม่ใช่รายการโฟลเดอร์ / ไม่ใช่ _raw/ / ไม่มี query) — ตรงกับ resKey ใน Worker
  const FILE = /^(?!_raw\/)[\w][\w.@+-]*(?:\/[\w][\w.@+-]*)*\.(?:png|jpe?g|webp|gif|json|plist|m4a|ogg|mp3|sam|fnt|atlas)$/i

  /** URL รูปเกมของ lerico → URL ผ่าน Worker · ไม่ใช่ = เดิม */
  const toProxy = url => {
    if (typeof url !== 'string' || !url.startsWith(LERICO)) return url
    const p = url.slice(LERICO.length)
    return FILE.test(p) ? PROXY + p : url
  }
  /** URL ผ่าน Worker → URL ของ lerico (ถอยไปโหลดตรง) */
  const fallbackOf = url => (typeof url === 'string' && url.startsWith(PROXY) ? LERICO + url.slice(PROXY.length).split(/[?#]/)[0] : null)

  // รูปที่ถอยไปใช้ lerico แล้ว — ห้ามเปลี่ยนกลับเป็น Worker อีก (ไม่งั้นวนไม่จบ)
  const fellBack = new WeakMap()

  const srcProp = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  const setAttr = Element.prototype.setAttribute
  const onImgError = event => {
    const img = event.target
    if (!(img instanceof HTMLImageElement)) return
    const back = fallbackOf(img.currentSrc || img.src)
    if (!back || fellBack.get(img) === back) return
    // หยุดไม่ให้ onError ของหน้าเห็น error นี้ (หน้าจะคิดว่าไฟล์ไม่มีแล้วซ่อนรูป)
    event.stopImmediatePropagation()
    fellBack.set(img, back)
    if (window.__kiwiWorkerSuspect) window.__kiwiWorkerSuspect()
    // lerico ไม่มีหัว CORS — ถ้ารูปขอแบบ crossOrigin จะโหลดไม่ขึ้น
    img.removeAttribute('crossorigin')
    srcProp.set.call(img, back)
  }
  const watch = img => {
    if (img.__gameRes) return
    img.__gameRes = true
    // capture บนตัวรูปเอง = ทำงานก่อน img.onerror / React onError (ใช้กับ new Image() ที่ไม่ได้อยู่ใน DOM ด้วย)
    img.addEventListener('error', onImgError, true)
  }
  const rewrite = (img, value) => {
    if (fellBack.get(img) === value) return value
    const to = toProxy(value)
    if (to !== value) watch(img)
    return to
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

  // ── แจ้งคนดูเมื่อ Worker ใช้ไม่ได้ (เกินโควตาฟรีรายวัน → Cloudflare ตอบ 429 "error code: 1027") ──
  // หน้าตอบ 429 ของ Cloudflare ไม่มีหัว CORS → ในเบราว์เซอร์เห็นแค่ fetch ล้ม ("Failed to fetch") อ่าน status ไม่ได้
  // เลย: มีอะไรผ่าน Worker แล้วล้ม → ยิงไฟล์เล็กๆ ไปเช็ค 1 ครั้ง (ไม่ใช่ทุกครั้ง · พักเช็คซ้ำ 2 นาที)
  //   เช็คแล้วล้ม/429 = Worker ใช้ไม่ได้จริง → window.__kiwiWorkerDown = true + event 'kiwi:worker-down'
  //   (src/components/WorkerDownNotice.tsx แสดงแถบบอกเวลารีเซ็ต 00:00 UTC ตามเวลาในเครื่องคนดู)
  const nativeFetch = window.fetch.bind(window)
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
  const isWorker = input => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url
    return typeof u === 'string' && u.startsWith(worker + '/')
  }
  window.fetch = function (input, init) {
    const p = nativeFetch(input, init)
    if (!isWorker(input)) return p
    return p.then(r => { if (r.status === 429) suspect(); return r }, e => { suspect(); throw e })
  }
  // รูปที่ Worker โหลดไม่ขึ้นแล้วถอยไป lerico ก็เป็นสัญญาณเหมือนกัน (onImgError เรียก __kiwiWorkerSuspect)
})()
