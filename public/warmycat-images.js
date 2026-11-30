// Retry missing Ranger Book assets before the component displays its placeholder.
(() => {
  const script = document.querySelector('script[src="/warmycat-images.js"]')
  const worker = script?.dataset.worker || location.origin
  const mirror = 'https://raw.githubusercontent.com/mti0224/rangerbook_res/main/'
  const attempts = new WeakMap()
  document.addEventListener('load', event => {
    if (event.target instanceof HTMLImageElement) attempts.delete(event.target)
  }, true)
  document.addEventListener('error', event => {
    const img = event.target
    if (!(img instanceof HTMLImageElement)) return
    const src = img.currentSrc || img.src
    const bases = ['https://rangers.lerico.net/res/', worker + '/lerico/res/']
    const base = bases.find(prefix => src.startsWith(prefix))
    if (!base) return
    const path = src.slice(base.length).split(/[?#]/)[0]
    if (!/^(?:[ug][0-9][a-z0-9_-]*|skill_icon|ability_icon|gear_icon)\/[a-z0-9_.-]+\.png$/i.test(path)) return
    if (attempts.get(img) === src) return
    attempts.set(img, src)
    event.stopImmediatePropagation()
    img.removeAttribute('srcset')
    img.crossOrigin = 'anonymous'
    img.src = mirror + path
  }, true)
})()
