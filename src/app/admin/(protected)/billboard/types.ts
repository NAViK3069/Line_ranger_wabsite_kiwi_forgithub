// ====================================================
// ป้ายราคาแพ็ค (Billboard) — โครงข้อมูลของ 1 ป้าย
//   รูปทุกอันเก็บเป็น data URL (อัปโหลดจากเครื่อง ไม่ผ่านเซิร์ฟเวอร์) → วาดลง canvas แล้วเซฟเป็น PNG ได้เสมอ
// ====================================================

export type CardTheme = 'blue' | 'purple' | 'red' | 'gold' | 'green' | 'violet'
export type CardBadge = 'none' | 'new' | 'hot'

/** เลื่อน/ย่อขยายรูป: x, y = พิกเซลบนป้าย 1920×1080 · scale 1 = ขนาดปกติ */
export interface ImgAdj { x: number; y: number; scale: number }
export const ADJ0 = (): ImgAdj => ({ x: 0, y: 0, scale: 1 })

export interface Product {
  id: string
  name: string
  /** ราคาตามที่พิมพ์ เช่น "179" หรือ "1290" — ตอนวาดจะเป็น ฿179.- / ฿1,290.- */
  price: string
  image: string | null
  badge: CardBadge
  theme: CardTheme
  /** ขยาย/ย่อรูปสินค้าในการ์ด (1 = พอดีกรอบ) */
  imageScale: number
  /** เลื่อนรูปขึ้น/ลง (สัดส่วนของความสูงการ์ด) */
  imageOffsetY: number
  /** เลื่อนรูปซ้าย/ขวา (สัดส่วนของความกว้างการ์ด) */
  imageOffsetX: number
  /** การ์ดแนวนอน (เช่น Ruby) — เรียงซ้อนกันในคอลัมน์ซ้ายของป้าย */
  wide?: boolean
  /** ป้าย Ruby: 0 = กลุ่มซ้าย (RUBY ธรรมดา) · 1 = กลุ่มขวา (RUBY คูณ x2) */
  section?: 0 | 1
  /** ป้าย Ruby: ตัวเลขสีทองบนรูปเพชร · ว่าง = ตั้งจากชื่ออัตโนมัติ (กลุ่มคูณ x2 = ครึ่งหนึ่ง) */
  amount?: string
  /** ป้าย Ruby: แสดงตัวเลขบนรูป (ไม่ระบุ = แสดง) */
  showAmount?: boolean
}

export interface EventCard {
  enabled: boolean
  header: string
  season: string
  price: string
  image: string | null
  imageScale: number
  imageOffsetY: number
  imageOffsetX: number
}

export interface Mascot {
  enabled: boolean
  image: string | null
  /** ความกว้างพื้นที่ที่กันไว้ให้มาสคอตทางซ้าย (สัดส่วนของความกว้างป้าย) */
  zone: number
  scale: number
  offsetX: number
  offsetY: number
}

export interface Header {
  title: string
  /** สีของแถบชื่อป้าย */
  titleTheme: CardTheme
  showUpdate: boolean
  updateText: string
  logo: string | null
  logoAdj: ImgAdj
  streamer: string | null
  streamerAdj: ImgAdj
  checks: [string, string, string]
  showChecks: boolean
  showIos: boolean
  /** ข้อความป้ายมุมขวาบนของโหมด Android */
  androidText?: string
  /** ป้าย Facebook ข้างแถบชื่อป้าย */
  showFb: boolean
  fbText: string
  iosText: string
  footer: string
}

/** ป้ายแยกกัน 2 โหมด — ตั้งค่า/บันทึกแยก เริ่มต้นต่างกัน */
export type BillboardMode = 'ios' | 'android' | 'ruby'

/** ตั้งค่าเฉพาะป้าย Ruby */
export interface RubySettings {
  /** ชื่อแถบหัวของ 2 กลุ่ม */
  sections: [string, string]
  /** ข้อความเล็กเหนือแถบกลุ่มขวา เช่น "ซื้อได้ 1 ครั้ง" (ว่าง = ไม่แสดง) */
  tag: string
  /** ข้อความเหนือการ์ดคอลัมน์ซ้าย เช่น "แพ็คแจ้งเกิด !!" */
  sideLabel: string
  /** ป้ายระบบมุมซ้ายล่าง */
  platform: 'ios' | 'android'
  /** บรรทัดเล็กใต้ชื่อเพจ Facebook */
  fbSub: string
}

export interface Billboard {
  version: 1
  /** ไม่มี = ป้าย iOS (ไฟล์เก่า) */
  mode?: BillboardMode
  /** 2 = มีโลโก้เริ่มต้นแล้ว */
  assetsV?: number
  background: string | null
  bgAdj: ImgAdj
  /** ทำพื้นหลังทั้งภาพให้มืดลง 0–0.9 */
  bgDarken: number
  /** เงาขอบด้านในของภาพพื้นหลัง 0–1 */
  bgVignette: number
  /** สีพื้นหลังเมื่อยังไม่ใส่รูป */
  backgroundColor: string
  header: Header
  event: EventCard
  mascot: Mascot
  products: Product[]
  ruby?: RubySettings
}

export const THEMES: { id: CardTheme; label: string; swatch: string }[] = [
  { id: 'blue', label: 'ฟ้า', swatch: '#2f6cf0' },
  { id: 'purple', label: 'ม่วง', swatch: '#6b2bd0' },
  { id: 'red', label: 'แดง', swatch: '#c8162b' },
  { id: 'gold', label: 'ทอง', swatch: '#e7b21f' },
  { id: 'green', label: 'เขียว', swatch: '#23a33a' },
  { id: 'violet', label: 'ม่วงชมพู', swatch: '#a52fd6' },
]

/** รูปเริ่มต้นของหัวป้าย (public/billboard) */
export const DEFAULT_LOGO = '/billboard/logo-linerangers.png'
export const DEFAULT_STREAMER = '/billboard/logo-lungyut.png'

export const newId = () => Math.random().toString(36).slice(2, 10)

export const newProduct = (p: Partial<Product> = {}): Product => ({
  id: newId(), name: 'สินค้า', price: '189', image: null, badge: 'none', theme: 'blue', imageScale: 1, imageOffsetY: 0, imageOffsetX: 0, ...p,
})

export const defaultBillboard = (): Billboard => ({
  version: 1,
  mode: 'ios',
  assetsV: 2,
  background: null,
  bgAdj: ADJ0(),
  bgDarken: 0,
  bgVignette: 0,
  backgroundColor: '#1b2a5c',
  header: {
    title: 'แพ็คประจำเดือน ธันวาคม',
    titleTheme: 'purple',
    showUpdate: true,
    updateText: 'UPDATE !!',
    logo: DEFAULT_LOGO,
    logoAdj: ADJ0(),
    streamer: DEFAULT_STREAMER,
    streamerAdj: ADJ0(),
    checks: ['เติมถูก', 'เติมไว', 'ปลอดภัย 100%'],
    showChecks: true,
    showIos: true,
    androidText: 'ราคา Android',
    showFb: true,
    fbText: 'FB : Lungyut Channel',
    iosText: 'ราคาเฉพาะระบบ iOS',
    footer: '- Lungyut Channel -',
  },
  event: { enabled: true, header: 'รางวัลเรนเจอร์พาส', season: 'ซีซั่น 65', price: '349', image: null, imageScale: 1, imageOffsetY: 0, imageOffsetX: 0 },
  mascot: { enabled: false, image: null, zone: 0.3, scale: 1, offsetX: 0, offsetY: 0 },
  products: [
    newProduct({ name: 'การ์ดพิเศษ', price: '179', badge: 'hot', theme: 'purple' }),
    newProduct({ name: 'ซุปเปอร์ 9ดาว', price: '349', badge: 'hot', theme: 'red' }),
    newProduct({ name: 'ขนนก', price: '30', badge: 'hot', theme: 'gold' }),
    newProduct({ name: 'หินปลุกพลัง', price: '890' }),
    newProduct({ name: 'กบ 9 ดาว', price: '949' }),
    newProduct({ name: 'ขนนกฟีนิก', price: '189' }),
    newProduct({ name: 'แนะนำศักยภาพ', price: '189' }),
    newProduct({ name: 'กบปกติ', price: '140', theme: 'green' }),
    newProduct({ name: 'ตั๋วพิเศษ', price: '349' }),
    newProduct({ name: 'อุลตร้า 8ดาว', price: '189', theme: 'green' }),
    newProduct({ name: 'ไฮเปอร์ 8ดาว', price: '349', theme: 'violet' }),
    newProduct({ name: 'เกียร์ 7 ดาว', price: '189' }),
    newProduct({ name: 'ขนนกวิเศษ', price: '229', theme: 'purple' }),
  ],
})

/** ค่าเริ่มต้นป้าย Android — ตามแบบป้ายราคา Android ของ Lungyut Channel:
 *  ป้าย "ราคา Android" ขอบเขียว · คอลัมน์ซ้าย = มาสคอต + การ์ด Ruby แนวนอน · ขวา = การ์ดอีเวนต์ + สินค้า 2 แถว */
export const defaultAndroidBillboard = (): Billboard => {
  const d = defaultBillboard()
  return {
    ...d,
    mode: 'android',
    backgroundColor: '#14182a',
    header: { ...d.header, showFb: false, showIos: true, androidText: 'ราคา Android' },
    event: { ...d.event, price: '379' },
    mascot: { ...d.mascot, enabled: true, zone: 0.25 },
    products: [
      newProduct({ name: 'Ruby 2,132', price: '3759', badge: 'hot', theme: 'red', wide: true }),
      newProduct({ name: 'Ruby 988', price: '1690', badge: 'hot', theme: 'red', wide: true }),
      newProduct({ name: 'การ์ดพิเศษ', price: '189', badge: 'hot', theme: 'purple' }),
      newProduct({ name: 'ซุปเปอร์ 9ดาว', price: '349', badge: 'hot', theme: 'red' }),
      newProduct({ name: 'แพ็คหินปลุกพลัง', price: '979', theme: 'blue' }),
      newProduct({ name: 'การ์ดขนนก', price: '239', theme: 'purple' }),
      newProduct({ name: 'ไฮเปอร์ 8ดาว', price: '349', theme: 'violet' }),
      newProduct({ name: 'ตั๋วพิเศษ', price: '379', theme: 'blue' }),
    ],
  }
}

export const defaultRubySettings = (): RubySettings => ({
  sections: ['แพ็ครูบี้ RUBY', 'แพ็ครูบี้ RUBY คูณ x2'],
  tag: 'ซื้อได้ 1 ครั้ง',
  sideLabel: 'แพ็คแจ้งเกิด !!',
  platform: 'ios',
  fbSub: 'FaceBook fan page',
})

/** ค่าเริ่มต้นป้าย Ruby — กลุ่มธรรมดา 2 คอลัมน์ · กลุ่มคูณ x2 2 คอลัมน์ (การ์ดกว้างกว่า) · ซ้าย = มาสคอต + แพ็คแจ้งเกิด
 *  แถวล่าง = ป้ายระบบ + เครื่องหมายถูก 3 ข้อ + Facebook */
export const defaultRubyBillboard = (): Billboard => {
  const d = defaultBillboard()
  const r = (name: string, price: string, section: 0 | 1, badge: CardBadge = 'none') => newProduct({ name, price, section, badge, theme: 'red' })
  return {
    ...d,
    mode: 'ruby',
    backgroundColor: '#2a1440',
    header: { ...d.header, showFb: true, fbText: 'Lungyut Channel', showIos: true, iosText: 'ราคาเฉพาะระบบ iOS', footer: '' },
    event: { ...d.event, enabled: false },
    mascot: { ...d.mascot, enabled: true, zone: 0.23 },
    ruby: defaultRubySettings(),
    products: [
      newProduct({ name: 'Ruby 2,132', price: '3650', badge: 'hot', theme: 'red', wide: true }),
      r('Ruby 26', '75', 0, 'hot'), r('Ruby 390', '659', 0),
      r('Ruby 85', '189', 0), r('Ruby 572', '959', 0),
      r('Ruby 156', '359', 0), r('Ruby 988', '1649', 0, 'hot'),
      r('Ruby 52', '75', 1), r('Ruby 170', '189', 1),
      r('Ruby 312', '359', 1), r('Ruby 780', '659', 1),
      r('Ruby 1,144', '959', 1), r('Ruby 1,976', '1649', 1),
    ],
  }
}

export const defaultFor = (mode: BillboardMode) =>
  mode === 'android' ? defaultAndroidBillboard() : mode === 'ruby' ? defaultRubyBillboard() : defaultBillboard()

/** ตัวเลขบนรูปเพชรของป้าย Ruby: "Ruby 1,976" กลุ่ม x2 → "988" · กลุ่มอื่น → "1,976" */
export function rubyAmount(p: Product): string {
  const own = p.amount?.trim()
  if (own) return /^[\d,]+$/.test(own) ? Number(own.replace(/,/g, '')).toLocaleString('en-US') : own
  const m = p.name.replace(/,/g, '').match(/\d+/)
  if (!m) return ''
  const n = Number(m[0])
  const v = p.section === 1 && !p.wide ? Math.round(n / 2) : n
  return v.toLocaleString('en-US')
}

/** "1290" → "฿1,290.-" · ปล่อยข้อความที่ไม่ใช่ตัวเลขไว้ตามเดิม */
export function formatPrice(raw: string): string {
  const t = raw.trim()
  if (!t) return ''
  const digits = t.replace(/[฿,.\-\s]/g, '')
  if (/^\d+$/.test(digits)) return `฿${Number(digits).toLocaleString('en-US')}.-`
  return t
}
