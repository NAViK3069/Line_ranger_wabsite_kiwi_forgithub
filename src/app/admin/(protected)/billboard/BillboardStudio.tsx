'use client'

// ====================================================
// เครื่องมือทำป้ายราคาแพ็ค (แอดมิน) — ซ้าย: ตัวอย่างป้าย 1920×1080 (คลิกการ์ดเพื่อเลือก) · ขวา: แผงแก้ไข 3 แท็บ
//   บันทึกอัตโนมัติในเครื่อง (IndexedDB) · เซฟ/เปิดไฟล์โปรเจกต์ .json · เซฟรูป PNG 1× / 2×
// ====================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { H, W, computeLayout, ensureFonts, preloadImages, renderBillboard, setImageLoadListener, type Layout } from './render'
import { ADJ0, THEMES, defaultAndroidBillboard, defaultBillboard, defaultFor, defaultRubyBillboard, defaultRubySettings, formatPrice, newId, newProduct, rubyAmount, type Billboard, type BillboardMode, type CardBadge, type CardTheme, type ImgAdj, type Product, type RubySettings } from './types'
import { fileToDataUrl, loadBillboard, nameFromFile, normalize, saveBillboard } from './storage'

type Tab = 'products' | 'header' | 'event'
type Sel = number | 'event' | null

const PRODUCT_MAX = 700, BG_MAX = 1920, ICON_MAX = 600

export default function BillboardStudio() {
  // ป้าย iOS · Android · Ruby แยกกันทั้งหมด (ค่าเริ่มต้น · บันทึกในเครื่อง · ไฟล์โปรเจกต์)
  const [mode, setModeState] = useState<BillboardMode>('ios')
  const [boards, setBoards] = useState<Record<BillboardMode, Billboard>>(() => ({ ios: defaultBillboard(), android: defaultAndroidBillboard(), ruby: defaultRubyBillboard() }))
  const b = boards[mode]
  const setB = useCallback((v: Billboard | ((d: Billboard) => Billboard)) =>
    setBoards(all => ({ ...all, [mode]: typeof v === 'function' ? v(all[mode]) : v })), [mode])
  const [loaded, setLoaded] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)
  const [tab, setTab] = useState<Tab>('products')
  const [sel, setSel] = useState<Sel>(0)
  const [tick, setTick] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [guides, setGuides] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const layoutRef = useRef<Layout | null>(null)

  // โหลดของเดิม + ฟอนต์
  useEffect(() => {
    const last = localStorage.getItem('billboard-mode')
    if (last === 'android' || last === 'ruby') setModeState(last)
    Promise.all([loadBillboard('ios'), loadBillboard('android'), loadBillboard('ruby')]).then(([ios, android, ruby]) => {
      setBoards(all => ({ ios: ios ?? all.ios, android: android ?? all.android, ruby: ruby ?? all.ruby }))
      setLoaded(true)
    })
    ensureFonts().finally(() => setFontsReady(true))
    setImageLoadListener(() => setTick(t => t + 1))
    return () => setImageLoadListener(null)
  }, [])

  // บันทึกอัตโนมัติ (แยกคีย์ตามโหมด)
  useEffect(() => {
    if (!loaded) return
    const t = setTimeout(() => saveBillboard(boards.ios), 600)
    return () => clearTimeout(t)
  }, [boards.ios, loaded])
  useEffect(() => {
    if (!loaded) return
    const t = setTimeout(() => saveBillboard(boards.android), 600)
    return () => clearTimeout(t)
  }, [boards.android, loaded])
  useEffect(() => {
    if (!loaded) return
    const t = setTimeout(() => saveBillboard(boards.ruby), 600)
    return () => clearTimeout(t)
  }, [boards.ruby, loaded])

  const setMode = (m: BillboardMode) => { setModeState(m); setSel(0); localStorage.setItem('billboard-mode', m) }
  const isAndroid = mode === 'android'
  const isRuby = mode === 'ruby'
  const modeName = isRuby ? 'Ruby' : isAndroid ? 'Android' : 'iOS'

  // วาดตัวอย่าง
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    layoutRef.current = renderBillboard(ctx, b, { selected: sel, guides })
  }, [b, sel, tick, fontsReady, guides])

  const patch = useCallback((fn: (d: Billboard) => Billboard) => setB(fn), [setB])
  const setHeader = (p: Partial<Billboard['header']>) => patch(d => ({ ...d, header: { ...d.header, ...p } }))
  const setEvent = (p: Partial<Billboard['event']>) => patch(d => ({ ...d, event: { ...d.event, ...p } }))
  const setMascot = (p: Partial<Billboard['mascot']>) => patch(d => ({ ...d, mascot: { ...d.mascot, ...p } }))
  const setRuby = (p: Partial<RubySettings>) => patch(d => ({ ...d, ruby: { ...(d.ruby ?? defaultRubySettings()), ...p } }))
  const setProduct = (i: number, p: Partial<Product>) => patch(d => ({ ...d, products: d.products.map((x, j) => (j === i ? { ...x, ...p } : x)) }))

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy('กำลังใส่รูป…')
    const list = [...files].filter(f => f.type.startsWith('image/'))
    const items: Product[] = []
    for (const f of list) items.push(newProduct({ name: nameFromFile(f), image: await fileToDataUrl(f, PRODUCT_MAX), price: '', ...modeExtra() }))
    patch(d => ({ ...d, products: [...d.products, ...items] }))
    setSel(b.products.length)
    setBusy(null)
  }
  // ป้าย Ruby: การ์ดใหม่เป็นสีแดง อยู่กลุ่มเดียวกับการ์ดที่เลือกอยู่
  const modeExtra = (): Partial<Product> => {
    if (!isRuby) return {}
    const cur = typeof sel === 'number' ? b.products[sel] : undefined
    return { theme: 'red', section: cur?.section ?? 0, name: 'Ruby' }
  }
  const addEmpty = () => { patch(d => ({ ...d, products: [...d.products, newProduct(modeExtra())] })); setSel(b.products.length) }
  const addWide = () => { patch(d => ({ ...d, products: [...d.products, newProduct({ name: 'Ruby 988', price: '1690', theme: 'red', badge: 'hot', wide: true })] })); setSel(b.products.length) }
  const removeProduct = (i: number) => {
    patch(d => ({ ...d, products: d.products.filter((_, j) => j !== i) }))
    setSel(s => (typeof s === 'number' ? Math.min(s, b.products.length - 2) : s))
  }
  const duplicate = (i: number) => {
    patch(d => { const p = [...d.products]; p.splice(i + 1, 0, { ...d.products[i], id: newId() }); return { ...d, products: p } })
    setSel(i + 1)
  }
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= b.products.length) return
    patch(d => { const p = [...d.products]; [p[i], p[j]] = [p[j], p[i]]; return { ...d, products: p } })
    setSel(j)
  }

  // คลิกบนป้าย → เลือกการ์ด
  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H
    const lay = layoutRef.current ?? computeLayout(b)
    const hit = (q: { x: number; y: number; w: number; h: number } | null) => q && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h
    const i = lay.cards.findIndex(c => hit(c))
    if (i >= 0) { setSel(i); setTab('products'); return }
    if (hit(lay.event)) { setSel('event'); setTab('event'); return }
    if (y < 140) setTab('header')
    setSel(null)
  }

  const exportPng = async (scale: 1 | 2) => {
    setBusy('กำลังเซฟรูป…')
    await ensureFonts()
    await preloadImages(b)
    const cv = document.createElement('canvas')
    cv.width = W * scale; cv.height = H * scale
    const ctx = cv.getContext('2d')!
    ctx.scale(scale, scale)
    renderBillboard(ctx, b, {})
    const blob = await new Promise<Blob | null>(res => cv.toBlob(res, 'image/png'))
    if (blob) download(blob, `billboard-${mode}-${stamp()}${scale === 2 ? '@2x' : ''}.png`)
    setBusy(null)
  }
  const exportJson = () => download(new Blob([JSON.stringify(b)], { type: 'application/json' }), `billboard-${mode}-${stamp()}.json`)
  const importJson = async (f: File | undefined) => {
    if (!f) return
    try {
      // ไฟล์บอกโหมดของตัวเอง (ไฟล์เก่าไม่มี = เปิดในโหมดที่อยู่ตอนนี้) → สลับไปโหมดนั้น
      const nb = normalize(JSON.parse(await f.text()), mode)
      const m = nb.mode ?? 'ios'
      setBoards(all => ({ ...all, [m]: nb }))
      setMode(m)
    } catch { alert('ไฟล์ไม่ถูกต้อง') }
  }
  const reset = () => { if (confirm(`ล้างป้าย ${modeName} นี้แล้วเริ่มจากตัวอย่างใหม่? (รูปที่ใส่ไว้จะหายหมด · ป้ายอีกโหมดไม่โดนด้วย)`)) { setB(defaultFor(mode)); setSel(0) } }

  const p = typeof sel === 'number' ? b.products[sel] : undefined
  const lay = computeLayout(b)

  return (
    <div className="space-y-4">
      {/* เมนูเลือกโหมดป้าย */}
      <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
        {([['ios', 'phone_iphone', 'ป้ายราคา iOS', 'bg-white text-black'], ['android', 'android', 'ป้ายราคา Android', 'bg-lime-400 text-black'], ['ruby', 'diamond', 'ป้ายราคา Ruby', 'bg-rose-500 text-white']] as const).map(([id, icon, label, on]) => (
          <button key={id} onClick={() => setMode(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold ${mode === id ? on : 'text-gray-400 hover:text-white'}`}>
            <span className="material-icons-round text-[18px]">{icon}</span>{label}
          </button>
        ))}
      </div>

      {/* แถบบน */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-xl sm:text-2xl font-black text-white leading-tight">Billboard ป้ายราคา {modeName}</h1>
          <p className="text-xs text-gray-400">
            {b.products.length} สินค้า · การ์ดกว้าง {lay.cardW}px · บันทึกในเครื่องอัตโนมัติ{busy ? ` · ${busy}` : ''}
          </p>
        </div>
        <Btn icon="download" onClick={() => exportPng(1)} primary>เซฟรูป PNG</Btn>
        <Btn icon="hd" onClick={() => exportPng(2)}>PNG 2×</Btn>
        <Btn icon="save" onClick={exportJson}>เซฟโปรเจกต์</Btn>
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-gray-200 hover:bg-white/10 cursor-pointer">
          <span className="material-icons-round text-[18px]">folder_open</span>เปิดโปรเจกต์
          <input type="file" accept="application/json,.json" className="hidden" onChange={e => { importJson(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <Btn icon="restart_alt" onClick={reset}>เริ่มใหม่</Btn>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
        {/* ตัวอย่าง (จอใหญ่: ค้างอยู่กับที่ — เลื่อนเฉพาะแผงขวา) */}
        <div className="space-y-2 xl:sticky xl:top-4">
          <div className="rounded-xl overflow-hidden border border-white/10 bg-black shadow-2xl">
            <canvas ref={canvasRef} width={W} height={H} onClick={onCanvasClick} className="block w-full h-auto cursor-pointer" style={{ aspectRatio: '16 / 9' }} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
            <span>คลิกการ์ดบนป้ายเพื่อแก้ · กรอบฟ้าประ = ที่เลือกอยู่ (ไม่ติดในรูปที่เซฟ)</span>
            <label className="inline-flex items-center gap-1.5 ml-auto"><input type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)} />แสดงกรอบมาสคอตที่ยังว่าง</label>
          </div>
        </div>

        {/* แผงแก้ไข: สูงเท่าจอ เลื่อนในตัวเอง */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] min-w-0 xl:sticky xl:top-4 xl:flex xl:flex-col xl:h-[calc(100vh-2rem)]">
          <div className="grid grid-cols-3 border-b border-white/10 text-sm">
            {([['products', 'inventory_2', 'สินค้า'], ['header', 'title', 'หัวป้าย/พื้นหลัง'], ['event', 'star', 'อีเวนต์/มาสคอต']] as const).map(([id, icon, label]) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex items-center justify-center gap-1 py-2.5 ${tab === id ? 'text-white bg-white/10 font-bold' : 'text-gray-400 hover:text-white'}`}>
                <span className="material-icons-round text-[18px]">{icon}</span>{label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 xl:flex-1 xl:min-h-0 xl:overflow-y-auto overscroll-contain">
            {tab === 'products' && (
              <>
                <div className="flex gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-sm font-bold text-white cursor-pointer">
                    <span className="material-icons-round text-[18px]">add_photo_alternate</span>ใส่รูปสินค้า (หลายรูปได้)
                    <input type="file" accept="image/*" multiple className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
                  </label>
                  <Btn icon="add" onClick={addEmpty}>การ์ดว่าง</Btn>
                  {(isAndroid || isRuby) && <Btn icon="view_agenda" onClick={addWide}>{isRuby ? 'แพ็คแจ้งเกิด' : 'การ์ด Ruby แนวนอน'}</Btn>}
                </div>
                <p className="text-[11px] text-gray-500 -mt-2">ชื่อสินค้าตั้งจากชื่อไฟล์ให้ก่อน (ขีดล่าง = เว้นวรรค) · ลากไฟล์ PNG พื้นใสจะสวยสุด</p>

                {/* รายการ */}
                <div className="max-h-[280px] overflow-y-auto rounded-lg border border-white/10 divide-y divide-white/5">
                  {b.products.map((x, i) => (
                    <button key={x.id} onClick={() => setSel(i)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 text-left text-sm ${sel === i ? 'bg-sky-500/20' : 'hover:bg-white/5'}`}>
                      <span className="w-5 text-right text-[11px] text-gray-500">{i + 1}</span>
                      <span className="w-8 h-8 rounded flex items-center justify-center shrink-0" style={{ background: THEMES.find(t => t.id === x.theme)?.swatch }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {x.image ? <img src={x.image} alt="" className="max-w-full max-h-full object-contain" /> : <span className="material-icons-round text-[16px] text-white/60">image</span>}
                      </span>
                      <span className="flex-1 truncate text-gray-200">{x.name.replace(/\n/g, ' ') || '—'}</span>
                      <span className="text-emerald-300 text-xs tabular-nums">{formatPrice(x.price) || 'ไม่มีราคา'}</span>
                      {x.wide && <span className="text-[10px] font-bold rounded bg-amber-600 px-1 text-white">ซ้าย</span>}
                      {x.badge !== 'none' && <span className="text-[10px] font-bold rounded bg-red-600 px-1 text-white">{x.badge.toUpperCase()}</span>}
                    </button>
                  ))}
                  {!b.products.length && <p className="p-4 text-center text-sm text-gray-500">ยังไม่มีสินค้า</p>}
                </div>

                {/* แก้ชิ้นที่เลือก */}
                {p && typeof sel === 'number' && (
                  <div className="space-y-3 rounded-lg border border-sky-500/30 bg-sky-500/5 p-3">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold text-white mr-auto">ชิ้นที่ {sel + 1}</span>
                      <IconBtn icon="arrow_upward" title="เลื่อนขึ้น" onClick={() => move(sel, -1)} />
                      <IconBtn icon="arrow_downward" title="เลื่อนลง" onClick={() => move(sel, 1)} />
                      <IconBtn icon="content_copy" title="ทำซ้ำ" onClick={() => duplicate(sel)} />
                      <IconBtn icon="delete" title="ลบ" danger onClick={() => removeProduct(sel)} />
                    </div>
                    <ImagePick label="รูปสินค้า" value={p.image} maxSide={PRODUCT_MAX} onChange={image => setProduct(sel, { image })} />
                    <Field label="ชื่อ (Enter = ขึ้นบรรทัดใหม่ · สูงสุด 2 บรรทัด)">
                      <textarea rows={2} value={p.name} onChange={e => setProduct(sel, { name: e.target.value })} className={input} />
                    </Field>
                    <Field label={`ราคา → ${formatPrice(p.price) || '(ว่าง)'}`}>
                      <input value={p.price} inputMode="numeric" onChange={e => setProduct(sel, { price: e.target.value })} className={input} placeholder="179" />
                    </Field>
                    {isRuby && <Field label="อยู่กลุ่มไหน">
                      <Seg value={p.wide ? 'side' : String(p.section ?? 0)}
                        options={[['0', 'กลุ่มซ้าย'], ['1', 'กลุ่มขวา (x2)'], ['side', 'แพ็คแจ้งเกิด']]}
                        onChange={v => setProduct(sel, v === 'side' ? { wide: true } : { wide: false, section: v === '1' ? 1 : 0 })} />
                    </Field>}
                    {isRuby && (
                      <Toggle label={`ตัวเลขบนรูป → ${rubyAmount(p) || '(ไม่มีตัวเลขในชื่อ)'}`} checked={p.showAmount !== false} onChange={v => setProduct(sel, { showAmount: v })}>
                        <input value={p.amount ?? ''} placeholder="เว้นว่าง = ตั้งจากชื่อ (กลุ่ม x2 = ครึ่งหนึ่ง)" onChange={e => setProduct(sel, { amount: e.target.value })} className={input} />
                      </Toggle>
                    )}
                    {isAndroid && <Field label="รูปแบบการ์ด">
                      <Seg value={p.wide ? 'wide' : 'card'} options={[['card', 'ปกติ (ตาราง)'], ['wide', 'แนวนอน (คอลัมน์ซ้าย)']]} onChange={v => setProduct(sel, { wide: v === 'wide' })} />
                    </Field>}
                    <Field label="ป้ายมุม">
                      <Seg value={p.badge} options={[['none', 'ไม่มี'], ['hot', 'HOT'], ['new', 'NEW']]} onChange={v => setProduct(sel, { badge: v as CardBadge })} />
                    </Field>
                    <Field label="สีพื้นการ์ด">
                      <div className="flex flex-wrap gap-1.5">
                        {THEMES.map(t => (
                          <button key={t.id} title={t.label} onClick={() => setProduct(sel, { theme: t.id })}
                            className={`h-8 w-8 rounded-md border-2 ${p.theme === t.id ? 'border-white scale-110' : 'border-transparent opacity-80'}`} style={{ background: t.swatch }} />
                        ))}
                        <button onClick={() => patch(d => ({ ...d, products: d.products.map(x => ({ ...x, theme: p.theme })) }))}
                          className="ml-auto text-[11px] text-gray-400 hover:text-white underline">ใช้สีนี้ทุกชิ้น</button>
                      </div>
                    </Field>
                    <Range label="ขนาดรูป" value={p.imageScale} min={0.4} max={2} step={0.02} onChange={v => setProduct(sel, { imageScale: v })} fmt={v => `${Math.round(v * 100)}%`} />
                    <Range label="เลื่อนรูป ซ้าย/ขวา" value={p.imageOffsetX ?? 0} min={-0.5} max={0.5} step={0.005} onChange={v => setProduct(sel, { imageOffsetX: v })} fmt={v => `${Math.round(v * 100)}`} />
                    <Range label="เลื่อนรูป ขึ้น/ลง" value={p.imageOffsetY} min={-0.4} max={0.4} step={0.005} onChange={v => setProduct(sel, { imageOffsetY: v })} fmt={v => `${Math.round(v * 100)}`} />
                    <p className="text-[11px] text-gray-500">รูปจะถูกตัดให้อยู่ในกรอบการ์ดของตัวเองเสมอ (clipping mask) · ดับเบิลคลิกแถบเลื่อน = คืนค่าเดิม</p>
                  </div>
                )}
              </>
            )}

            {tab === 'header' && (
              <>
                <ImagePick label="รูปพื้นหลัง (1920×1080)" value={b.background} maxSide={BG_MAX} onChange={background => patch(d => ({ ...d, background }))} />
                {b.background && <Adj value={b.bgAdj ?? ADJ0()} onChange={bgAdj => patch(d => ({ ...d, bgAdj }))} range={600} minScale={1} />}
                <Range label="ทำพื้นหลังให้มืดลง" value={b.bgDarken ?? 0} min={0} max={0.9} step={0.01} onChange={v => patch(d => ({ ...d, bgDarken: v }))} fmt={v => `${Math.round(v * 100)}%`} />
                <Range label="เงาขอบด้านใน (inner shadow)" value={b.bgVignette ?? 0} min={0} max={1} step={0.01} onChange={v => patch(d => ({ ...d, bgVignette: v }))} fmt={v => `${Math.round(v * 100)}%`} />
                <Field label="สีพื้น (ตอนไม่มีรูป)">
                  <input type="color" value={b.backgroundColor} onChange={e => patch(d => ({ ...d, backgroundColor: e.target.value }))} className="h-9 w-16 rounded bg-transparent" />
                </Field>
                {isRuby ? (() => { const rs = b.ruby ?? defaultRubySettings(); return (
                  <>
                    <Field label="ชื่อแถบกลุ่มซ้าย"><input value={rs.sections[0]} onChange={e => setRuby({ sections: [e.target.value, rs.sections[1]] })} className={input} /></Field>
                    <Field label="ชื่อแถบกลุ่มขวา"><input value={rs.sections[1]} onChange={e => setRuby({ sections: [rs.sections[0], e.target.value] })} className={input} /></Field>
                    <Field label="ข้อความเหนือแถบกลุ่มขวา (เว้นว่าง = ไม่แสดง)"><input value={rs.tag} onChange={e => setRuby({ tag: e.target.value })} className={input} /></Field>
                    <Field label="ข้อความเหนือแพ็คแจ้งเกิด (เว้นว่าง = ไม่แสดง)"><input value={rs.sideLabel} onChange={e => setRuby({ sideLabel: e.target.value })} className={input} /></Field>
                  </>
                ) })() : (
                  <>
                    <Field label="ชื่อป้าย"><input value={b.header.title} onChange={e => setHeader({ title: e.target.value })} className={input} /></Field>
                    <Field label="สีแถบชื่อป้าย">
                      <Swatches value={b.header.titleTheme ?? 'purple'} onChange={titleTheme => setHeader({ titleTheme })} />
                    </Field>
                    <Toggle label="ข้อความ UPDATE" checked={b.header.showUpdate} onChange={showUpdate => setHeader({ showUpdate })}>
                      <input value={b.header.updateText} onChange={e => setHeader({ updateText: e.target.value })} className={input} />
                    </Toggle>
                  </>
                )}
                <ImagePick label="โลโก้ (ซ้ายบน)" value={b.header.logo} maxSide={ICON_MAX} onChange={logo => setHeader({ logo })} />
                {b.header.logo && <Adj value={b.header.logoAdj ?? ADJ0()} onChange={logoAdj => setHeader({ logoAdj })} range={300} />}
                <ImagePick label="รูปสตรีมเมอร์" value={b.header.streamer} maxSide={ICON_MAX} onChange={streamer => setHeader({ streamer })} />
                {b.header.streamer && <Adj value={b.header.streamerAdj ?? ADJ0()} onChange={streamerAdj => setHeader({ streamerAdj })} range={400} />}
                <Toggle label="เครื่องหมายถูก 3 ข้อ" checked={b.header.showChecks} onChange={showChecks => setHeader({ showChecks })}>
                  <div className="grid grid-cols-3 gap-2">
                    {b.header.checks.map((c, i) => (
                      <input key={i} value={c} className={input}
                        onChange={e => { const checks = [...b.header.checks] as Billboard['header']['checks']; checks[i] = e.target.value; setHeader({ checks }) }} />
                    ))}
                  </div>
                </Toggle>
                <Toggle label={isRuby ? 'Facebook (มุมขวาล่าง)' : 'ป้าย Facebook (ข้างชื่อป้าย)'} checked={b.header.showFb ?? true} onChange={showFb => setHeader({ showFb })}>
                  <div className="space-y-2">
                    <input value={b.header.fbText ?? 'FB : Lungyut Channel'} onChange={e => setHeader({ fbText: e.target.value })} className={input} />
                    {isRuby && <input value={b.ruby?.fbSub ?? ''} placeholder="บรรทัดเล็ก (เว้นว่างได้)" onChange={e => setRuby({ fbSub: e.target.value })} className={input} />}
                  </div>
                </Toggle>
                {isRuby ? (
                  <Toggle label="ป้ายระบบ (มุมซ้ายล่าง)" checked={b.header.showIos} onChange={showIos => setHeader({ showIos })}>
                    <div className="space-y-2">
                      <Seg value={b.ruby?.platform ?? 'ios'} options={[['ios', 'iOS'], ['android', 'Android']]} onChange={v => setRuby({ platform: v as 'ios' | 'android' })} />
                      {(b.ruby?.platform ?? 'ios') === 'android'
                        ? <input value={b.header.androidText ?? 'ราคา Android'} onChange={e => setHeader({ androidText: e.target.value })} className={input} />
                        : <input value={b.header.iosText} onChange={e => setHeader({ iosText: e.target.value })} className={input} />}
                    </div>
                  </Toggle>
                ) : (
                  <Toggle label={isAndroid ? 'ป้าย Android (มุมขวาบน)' : 'ป้าย iOS'} checked={b.header.showIos} onChange={showIos => setHeader({ showIos })}>
                    {isAndroid
                      ? <input value={b.header.androidText ?? 'ราคา Android'} onChange={e => setHeader({ androidText: e.target.value })} className={input} />
                      : <input value={b.header.iosText} onChange={e => setHeader({ iosText: e.target.value })} className={input} />}
                  </Toggle>
                )}
                {!isRuby && <Field label="ข้อความท้ายป้าย (เว้นว่าง = ไม่แสดง)"><input value={b.header.footer} onChange={e => setHeader({ footer: e.target.value })} className={input} /></Field>}
              </>
            )}

            {tab === 'event' && (
              <>
                {!isRuby && <Toggle label="การ์ดอีเวนต์ (ใหญ่ 2 แถว)" checked={b.event.enabled} onChange={enabled => setEvent({ enabled })}>
                  <div className="space-y-3">
                    <ImagePick label="รูปการ์ดเรนเจอร์พาส (เต็มการ์ด)" value={b.event.image} maxSide={1200} onChange={image => setEvent({ image })} />
                    <Field label={`ราคา → ${formatPrice(b.event.price) || '(ว่าง)'}`}><input value={b.event.price} onChange={e => setEvent({ price: e.target.value })} className={input} /></Field>
                    <Range label="ขนาดรูป" value={b.event.imageScale} min={0.4} max={2} step={0.02} onChange={v => setEvent({ imageScale: v })} fmt={v => `${Math.round(v * 100)}%`} />
                    <Range label="เลื่อนรูป ซ้าย/ขวา" value={b.event.imageOffsetX ?? 0} min={-0.5} max={0.5} step={0.005} onChange={v => setEvent({ imageOffsetX: v })} fmt={v => `${Math.round(v * 100)}`} />
                    <Range label="เลื่อนรูป ขึ้น/ลง" value={b.event.imageOffsetY} min={-0.3} max={0.3} step={0.005} onChange={v => setEvent({ imageOffsetY: v })} fmt={v => `${Math.round(v * 100)}`} />
                  </div>
                </Toggle>}
                <Toggle label="มาสคอต (กันที่ทางซ้ายของแถวบน)" checked={b.mascot.enabled} onChange={enabled => setMascot({ enabled })}>
                  <div className="space-y-3">
                    <ImagePick label="รูปมาสคอต" value={b.mascot.image} maxSide={1400} onChange={image => setMascot({ image })} />
                    <Range label="ขนาดรูป" value={b.mascot.scale} min={0.4} max={2} step={0.02} onChange={v => setMascot({ scale: v })} fmt={v => `${Math.round(v * 100)}%`} />
                    <Range label="เลื่อน ซ้าย/ขวา" value={b.mascot.offsetX} min={-0.2} max={0.2} step={0.002} onChange={v => setMascot({ offsetX: v })} fmt={v => `${Math.round(v * W)}`} />
                    <Range label="เลื่อน ขึ้น/ลง" value={b.mascot.offsetY} min={-0.3} max={0.3} step={0.002} onChange={v => setMascot({ offsetY: v })} fmt={v => `${Math.round(v * H)}`} />
                  </div>
                </Toggle>
                {(b.mascot.enabled || b.products.some(x => x.wide)) && (
                  <Range label={isAndroid ? 'ความกว้างคอลัมน์ซ้าย (มาสคอต + การ์ด Ruby)' : isRuby ? 'ความกว้างคอลัมน์ซ้าย (มาสคอต + แพ็คแจ้งเกิด)' : 'ความกว้างพื้นที่มาสคอต'} value={b.mascot.zone} min={0.1} max={0.45} step={0.01} onChange={v => setMascot({ zone: v })} fmt={v => `${Math.round(v * W)}px`} />
                )}
                <p className="text-[11px] text-gray-500">ป้ายมีสินค้าน้อย → เปิดมาสคอตเพื่อเติมที่ว่างด้านซ้าย · การ์ดจะจัดใหม่อัตโนมัติ</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── ชิ้นส่วน UI ──
/** เลื่อน X/Y + ขนาดของรูป (หน่วยพิกเซลบนป้าย 1920×1080) */
function Adj({ value, onChange, range, minScale = 0.2 }: { value: ImgAdj; onChange: (v: ImgAdj) => void; range: number; minScale?: number }) {
  return (
    <div className="space-y-1 rounded-lg border border-white/10 bg-black/20 p-2">
      <Range label="X ซ้าย/ขวา" value={value.x} min={-range} max={range} step={1} onChange={x => onChange({ ...value, x })} fmt={v => `${Math.round(v)}px`} />
      <Range label="Y ขึ้น/ลง" value={value.y} min={-range} max={range} step={1} onChange={y => onChange({ ...value, y })} fmt={v => `${Math.round(v)}px`} />
      <Range label="ขนาด" value={value.scale} min={minScale} max={3} step={0.01} onChange={scale => onChange({ ...value, scale })} fmt={v => `${Math.round(v * 100)}%`} />
    </div>
  )
}
function Swatches({ value, onChange }: { value: CardTheme; onChange: (v: CardTheme) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {THEMES.map(t => (
        <button key={t.id} title={t.label} onClick={() => onChange(t.id)}
          className={`h-8 w-8 rounded-md border-2 ${value === t.id ? 'border-white scale-110' : 'border-transparent opacity-80'}`} style={{ background: t.swatch }} />
      ))}
    </div>
  )
}

const input = 'w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-sky-400'

function stamp() {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function Btn({ icon, children, onClick, primary }: { icon: string; children: React.ReactNode; onClick: () => void; primary?: boolean }) {
  return (
    <button onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm ${primary ? 'bg-sky-600 hover:bg-sky-500 font-bold text-white' : 'border border-white/10 bg-white/5 text-gray-200 hover:bg-white/10'}`}>
      <span className="material-icons-round text-[18px]">{icon}</span>{children}
    </button>
  )
}
function IconBtn({ icon, title, onClick, danger }: { icon: string; title: string; onClick: () => void; danger?: boolean }) {
  return (
    <button title={title} onClick={onClick} className={`rounded-md p-1.5 ${danger ? 'text-red-300 hover:bg-red-500/20' : 'text-gray-300 hover:bg-white/10'}`}>
      <span className="material-icons-round text-[18px] block">{icon}</span>
    </button>
  )
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1"><span className="block text-xs text-gray-400">{label}</span>{children}</label>
}
function Toggle({ label, checked, onChange, children }: { label: string; checked: boolean; onChange: (v: boolean) => void; children?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}
      </label>
      {checked && children}
    </div>
  )
}
function Seg({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 overflow-hidden">
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} className={`px-3 py-1.5 text-sm ${value === v ? 'bg-sky-600 text-white font-bold' : 'text-gray-300 hover:bg-white/10'}`}>{l}</button>
      ))}
    </div>
  )
}
function Range({ label, value, min, max, step, onChange, fmt }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-gray-400"><span>{label}</span><span className="tabular-nums text-gray-300">{fmt(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(min < 0 ? 0 : 1)} className="w-full" />
    </label>
  )
}
function ImagePick({ label, value, onChange, maxSide }: { label: string; value: string | null; onChange: (v: string | null) => void; maxSide: number }) {
  return (
    <div className="space-y-1">
      <span className="block text-xs text-gray-400">{label}</span>
      <div className="flex items-center gap-2">
        <div className="h-14 w-14 shrink-0 rounded-lg border border-white/10 bg-[repeating-conic-gradient(#333_0_25%,#222_0_50%)] bg-[length:12px_12px] flex items-center justify-center overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="max-h-full max-w-full object-contain" /> : <span className="material-icons-round text-gray-500">image</span>}
        </div>
        <label className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-gray-200 hover:bg-white/10 cursor-pointer">
          <span className="material-icons-round text-[16px]">upload</span>{value ? 'เปลี่ยน' : 'เลือกรูป'}
          <input type="file" accept="image/*" className="hidden"
            onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onChange(await fileToDataUrl(f, maxSide)) }} />
        </label>
        {value && <button onClick={() => onChange(null)} className="text-xs text-red-300 hover:underline">เอาออก</button>}
      </div>
    </div>
  )
}
