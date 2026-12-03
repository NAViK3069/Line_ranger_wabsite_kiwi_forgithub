// ====================================================
// game-res.js — โหลดไฟล์เกมจากที่เก็บของเราเอง (Cloudflare R2: res.ranger-kiwi.com) แทน rangers.lerico.net
//
// ทำงานเฉพาะเมื่อตั้ง NEXT_PUBLIC_RES_ORIGIN (layout.tsx ส่งมาเป็น data-res) — ไม่ตั้ง = ไม่ทำอะไร เว็บโหลดจาก lerico เหมือนเดิม
//   1. เปลี่ยนที่อยู่: รูป <img> (ทั้งใน DOM และ new Image()) กับ fetch() ที่ชี้ไฟล์เกมของ lerico
//      (https://rangers.lerico.net/res/<ไฟล์> หรือ <Worker>/lerico/res/<ไฟล์>) → <R2>/<ไฟล์>
//      ไม่ต้องแก้โค้ดทุกหน้า และ URL ในไฟล์ข้อมูล /data ที่ยังเป็น lerico ก็ได้ด้วย
//   2. ไฟล์ที่ R2 ยังไม่มี (404) → ถอยไปขอที่ Worker /lerico/res/<ไฟล์> ซึ่งดึงจาก lerico แล้วเก็บลง R2 ให้
//      (worker/src/index.ts หัวข้อ 1b) · Worker ก็ไม่มี → ปล่อย error ต่อตามเดิม (warmycat-images.js / onError ของหน้า)
// ต้องโหลดก่อนโค้ดของหน้า (strategy="beforeInteractive") และก่อน warmycat-images.js
// ====================================================
(() => {
  const script = document.currentScript || document.querySelector('script[src="/game-res.js"]')
  const res = (script && script.dataset.res || '').replace(/\/+$/, '')
  const worker = (script && script.dataset.worker || '').replace(/\/+$/, '')
  if (!res || !worker) return

  const LERICO = 'https://rangers.lerico.net/res/'
  const PROXY = worker + '/lerico/res/'
  const RES = res + '/'
  // เฉพาะไฟล์ชนิดที่ Worker ยอมเก็บ (ไม่ใช่รายการโฟลเดอร์ / ไม่ใช่ _raw/ / ไม่มี query)
  const FILE = /^(?!_raw\/)[\w][\w.@+-]*(?:\/[\w][\w.@+-]*)*\.(?:png|jpe?g|webp|gif|json|plist|m4a|ogg|mp3|sam|fnt|atlas)$/i

  /** URL ไฟล์เกมของ lerico / Worker → พาธใต้ res/ · ไม่ใช่ = null */
  const pathOf = url => {
    if (typeof url !== 'string') return null
    const base = url.startsWith(LERICO) ? LERICO : url.startsWith(PROXY) ? PROXY : null
    if (!base) return null
    const p = url.slice(base.length)
    return FILE.test(p) ? p : null
  }
  const toRes = url => { const p = pathOf(url); return p ? RES + p : url }
  /** URL บน R2 → URL ของ Worker (ถอยไปให้ Worker ดึงจาก lerico + เก็บลง R2) */
  const fallbackOf = url => (typeof url === 'string' && url.startsWith(RES) ? PROXY + url.slice(RES.length).split(/[?#]/)[0] : null)

  // รูปที่ถอยไปใช้ Worker แล้ว — ห้ามเปลี่ยนกลับเป็น R2 อีก (ไม่งั้นวนไม่จบ)
  const fellBack = new WeakMap()

  // ── 1. เปลี่ยนที่อยู่รูป ──
  const srcProp = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  const setAttr = Element.prototype.setAttribute
  const onImgError = event => {
    const img = event.target
    if (!(img instanceof HTMLImageElement)) return
    const src = img.currentSrc || img.src
    const back = fallbackOf(src)
    if (!back || fellBack.get(img) === back) return
    // หยุดไม่ให้ onError ของหน้าเห็น error นี้ (หน้าจะคิดว่าไฟล์ไม่มีแล้วซ่อนรูป)
    event.stopImmediatePropagation()
    fellBack.set(img, back)
    srcProp.set.call(img, back)
  }
  const watch = img => {
    if (img.__gameRes) return
    img.__gameRes = true
    // capture บนตัวรูปเอง = ทำงานก่อน img.onerror / React onError (ใช้กับ new Image() ที่ไม่ได้อยู่ใน DOM ด้วย)
    img.addEventListener('error', onImgError, true)
  }
  const rewrite = (img, value) => {
    const to = toRes(value)
    if (to === value || fellBack.get(img) === value) return value
    watch(img)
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
  // รูปใน HTML ที่โหลดมาก่อน (ไม่ผ่าน setter) — ดัก error ที่ระดับหน้า
  document.addEventListener('error', onImgError, true)

  // ── 2. fetch ──
  const nativeFetch = window.fetch.bind(window)
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url
    const p = pathOf(url)
    if (!p || (init && init.method && init.method.toUpperCase() !== 'GET')) return nativeFetch(input, init)
    const back = PROXY + p
    return nativeFetch(RES + p, init).then(
      r => (r.status === 404 || r.status === 403 ? nativeFetch(back, init) : r),
      () => nativeFetch(back, init),
    )
  }
})()
