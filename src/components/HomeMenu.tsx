'use client'

// ====================================================
// HomeMenu — ปุ่มเมนูหน้าแรก (ช่องขนาดเท่ากัน)
// มือถือ: 2 คอลัมน์ ไอคอนบน-ชื่อล่าง (เลื่อนลงยาวได้สบาย)
// แท็บเล็ต/คอม: ไทล์แนวนอน (ไอคอนซ้าย + ชื่อ/คำอธิบาย + ลูกศร) สูงเท่ากันทุกช่อง
//   768px 2 คอลัมน์ · ≥1024px 4 คอลัมน์ → เมนูเพิ่มเมื่อไหร่ก็ต่อแถวใหม่ทีละ 4 เรียบร้อย
// ทุกช่องหน้าตาเดียวกัน: ไอคอนในกรอบสีประจำเมนู + ชื่อ + คำอธิบายสั้น
// สีของแต่ละเมนูเขียนเป็นคลาสเต็มๆ (Tailwind ต้องเห็นชื่อคลาสตรงๆ ตอน build)
// เพิ่ม/สลับเมนูได้ที่ ITEMS ที่เดียว — จำนวนช่องควรเป็นเลขคู่ที่หาร 4 ลงตัว (8 / 12) ให้ตารางเต็มพอดี
// ====================================================

import Link from 'next/link'
import { useLanguage } from '@/contexts/LanguageContext'
import { NAV_SFX, SFX } from '@/contexts/SoundContext'
import { tr, trT } from '@/i18n/ui'

interface Item {
  href: string
  icon: string
  /** รูปไอคอน (public/home-icons/*.webp — ตัดจาก atlas ของเกม event_mission_icon) — มี = ใช้รูปแทนไอคอน Material */
  img?: string
  /** ขยายรูปเพิ่ม (รูปที่มีขอบใสเยอะ/รูปกว้าง จะดูเล็กกว่าตัวอื่น) */
  imgScale?: string
  title: string
  th: string
  en: string
  /** กรอบไอคอน (ไล่สี) */
  iconBg: string
  /** ขอบ + เงาตอนชี้ */
  hover: string
  /** แสงจางมุมขวาบนตอนชี้ */
  glow: string
}

const ITEMS: Item[] = [
  // ลำดับ: กาชา → เมต้า → เรนเจอร์ → เกียร์ → เทียร์ลิสต์ → ด่านปกติ → ด่านพิเศษ → หอคอย → ปฏิทินอีเว้นท์ → (ด่าน/โหมดใหม่ใส่ตรงนี้)
  //       → เมนูเสริม (Gear Options, Custom) ไว้ท้ายสุดเสมอ
  {
    href: '/gacha-ranger', img: '/home-icons/mission-gacha.webp', icon: 'auto_awesome', title: 'Gacha Simulator',
    th: 'สุ่มตู้เรนเจอร์และเกียร์', en: 'Ranger & gear banners',
    iconBg: 'from-amber-300 to-orange-500', hover: 'hover:border-amber-400/60 hover:shadow-[0_10px_30px_-12px_rgba(251,191,36,0.55)]', glow: 'bg-amber-400',
  },
  {
    href: '/meta', img: '/home-icons/mission-meta.webp', icon: 'military_tech', title: 'Meta Ranger',
    th: 'อันดับ PVP ลีค Legend', en: 'Top PVP Legend picks',
    iconBg: 'from-rose-400 to-red-600', hover: 'hover:border-rose-400/60 hover:shadow-[0_10px_30px_-12px_rgba(251,113,133,0.55)]', glow: 'bg-rose-400',
  },
  {
    href: '/ranger-book', img: '/home-icons/mission-ranger-book.webp', icon: 'menu_book', title: 'Ranger Book',
    th: 'ข้อมูลเรนเจอร์ทุกตัว', en: 'Every ranger & stats',
    iconBg: 'from-emerald-400 to-teal-600', hover: 'hover:border-emerald-400/60 hover:shadow-[0_10px_30px_-12px_rgba(52,211,153,0.55)]', glow: 'bg-emerald-400',
  },
  {
    href: '/gear-book', img: '/home-icons/mission-gear-book.webp', icon: 'inventory_2', title: 'Gear Book',
    th: 'ข้อมูลเกียร์ทุกชิ้น', en: 'Every gear piece',
    iconBg: 'from-violet-400 to-purple-600', hover: 'hover:border-violet-400/60 hover:shadow-[0_10px_30px_-12px_rgba(167,139,250,0.55)]', glow: 'bg-violet-400',
  },
  {
    href: '/custom-tierlist', img: '/home-icons/mission-tierlist.webp', icon: 'leaderboard', title: 'Tier List',
    th: 'จัดอันดับเรนเจอร์ของคุณ', en: 'Rank your rangers',
    iconBg: 'from-sky-400 to-blue-600', hover: 'hover:border-sky-400/60 hover:shadow-[0_10px_30px_-12px_rgba(56,189,248,0.55)]', glow: 'bg-sky-400',
  },
  {
    href: '/main-stage', img: '/home-icons/mission-main-stage.webp', icon: 'map', title: 'Main Stage',
    th: 'ด่านหลัก Normal · Hard · Extreme', en: 'Normal, Hard & Extreme stages',
    iconBg: 'from-amber-400 to-red-600', hover: 'hover:border-amber-400/60 hover:shadow-[0_10px_30px_-12px_rgba(251,191,36,0.55)]', glow: 'bg-amber-400',
  },
  {
    href: '/special-stage', img: '/home-icons/mission-special-stage.webp', icon: 'public', title: 'Special Stage',
    th: 'สเตจพิเศษทุกดาว', en: 'Every special planet',
    iconBg: 'from-sky-400 to-indigo-600', hover: 'hover:border-sky-400/60 hover:shadow-[0_10px_30px_-12px_rgba(56,189,248,0.55)]', glow: 'bg-sky-400',
  },
  {
    href: '/advent-stage', img: '/home-icons/mission-advent-stage.webp', icon: 'temple_buddhist', title: 'Advent Stage',
    th: 'สเตจจุติ · เรนเจอร์จุติทุกตัว', en: 'Every advent ranger area',
    iconBg: 'from-amber-300 to-orange-600', hover: 'hover:border-amber-300/60 hover:shadow-[0_10px_30px_-12px_rgba(252,211,77,0.55)]', glow: 'bg-amber-300',
  },
  {
    href: '/event-stage', img: '/home-icons/mission-event-stage.webp', icon: 'sports_score', title: 'Event Stage',
    th: 'สเตจอีเว้นท์ · วิ่งให้ไกล เก็บคะแนน', en: 'Run far, score points',
    iconBg: 'from-pink-400 to-fuchsia-600', hover: 'hover:border-pink-300/60 hover:shadow-[0_10px_30px_-12px_rgba(244,114,182,0.55)]', glow: 'bg-pink-400',
  },
  {
    href: '/labyrinth', img: '/home-icons/mission-labyrinth.webp', icon: 'explore', title: 'Labyrinth',
    th: 'เขาวงกต · เดินแผนที่ สะสมโบราณวัตถุ', en: 'Explore maps, collect Artifacts',
    iconBg: 'from-indigo-400 to-violet-700', hover: 'hover:border-indigo-300/60 hover:shadow-[0_10px_30px_-12px_rgba(129,140,248,0.55)]', glow: 'bg-indigo-400',
  },
  {
    href: '/spacetrain', img: '/home-icons/mission-spacetrain.webp', icon: 'train', title: 'Space Train',
    th: 'รถไฟอวกาศ · ราง บัฟธาตุ รางวัล', en: 'Tracks, element buffs, rewards',
    iconBg: 'from-violet-400 to-purple-700', hover: 'hover:border-violet-300/60 hover:shadow-[0_10px_30px_-12px_rgba(167,139,250,0.55)]', glow: 'bg-violet-400',
  },
  {
    href: '/guild-raid', img: '/home-icons/mission-guildraid.webp', icon: 'shield', title: 'Guild Raid',
    th: 'กิลด์เหรด · ผู้พิทักษ์ประจำสัปดาห์ · อีเว้นท์เหรด', en: 'Weekly guardians & event raids',
    iconBg: 'from-orange-400 to-red-700', hover: 'hover:border-orange-300/60 hover:shadow-[0_10px_30px_-12px_rgba(251,146,60,0.55)]', glow: 'bg-orange-400',
  },
  {
    href: '/infinity-tower', img: '/home-icons/mission-infinity-tower.webp', icon: 'castle', title: 'Infinity Tower',
    th: 'หอคอยอนันต์ทุกชั้น', en: 'Every tower floor',
    iconBg: 'from-purple-400 to-indigo-600', hover: 'hover:border-purple-400/60 hover:shadow-[0_10px_30px_-12px_rgba(192,132,252,0.55)]', glow: 'bg-purple-400',
  },
  {
    href: '/rangers-pass', img: '/home-icons/mission-rangerspass.webp', icon: 'confirmation_number', title: 'Rangers Pass',
    th: 'เรนเจอร์พาส · รางวัล 30 เลเวล ฟรี/พาส', en: '30-level rewards, Free & Pass',
    iconBg: 'from-yellow-300 to-purple-600', hover: 'hover:border-yellow-300/60 hover:shadow-[0_10px_30px_-12px_rgba(253,224,71,0.55)]', glow: 'bg-yellow-300',
  },
  {
    href: '/calendar', img: '/home-icons/mission-calendar.webp', icon: 'calendar_month', title: 'Event Calendar',
    th: 'ปฏิทินอีเว้นท์ · เรนเจอร์/เกียร์ใหม่รายเดือน', en: 'Monthly events, new rangers & gears',
    iconBg: 'from-violet-400 to-fuchsia-600', hover: 'hover:border-fuchsia-400/60 hover:shadow-[0_10px_30px_-12px_rgba(217,70,239,0.55)]', glow: 'bg-fuchsia-400',
  },
  {
    href: '/materials-book', img: '/home-icons/mission-materials-book.webp', icon: 'science', title: 'Materials Book',
    th: 'สมุดวัตถุดิบ · ได้จากไหน ใช้กับใคร', en: 'Every material: sources & uses',
    iconBg: 'from-cyan-400 to-sky-600', hover: 'hover:border-cyan-400/60 hover:shadow-[0_10px_30px_-12px_rgba(34,211,238,0.55)]', glow: 'bg-cyan-400',
  },
  {
    href: '/machine-upgrade-book', img: '/home-icons/mission-machine-upgrade.webp', icon: 'upgrade', title: 'Upgrade Book',
    th: 'สมุดอัปเกรดปราสาท · คำนวณค่าอัพเกรด', en: 'Castle upgrades & cost calculator',
    iconBg: 'from-amber-500 to-orange-800', hover: 'hover:border-amber-500/60 hover:shadow-[0_10px_30px_-12px_rgba(245,158,11,0.55)]', glow: 'bg-amber-500',
  },
  {
    href: '/exp-calculator', img: '/home-icons/mission-exp-calculator.webp', icon: 'calculate', title: 'EXP Calculator',
    th: 'คำนวณ EXP และเลเวลผู้เล่น', en: 'Player EXP & level planner',
    iconBg: 'from-sky-300 to-blue-600', hover: 'hover:border-sky-300/60 hover:shadow-[0_10px_30px_-12px_rgba(125,211,252,0.55)]', glow: 'bg-sky-300',
  },
  {
    href: '/gear-options', img: '/home-icons/mission-gear-options.webp', icon: 'smart_display', title: 'Gear Options',
    th: 'วิดีโอสอนออพชั่นเกียร์', en: 'Gear option videos',
    iconBg: 'from-orange-400 to-amber-600', hover: 'hover:border-orange-400/60 hover:shadow-[0_10px_30px_-12px_rgba(251,146,60,0.55)]', glow: 'bg-orange-400',
  },
  {
    href: '/custom', img: '/home-icons/mission-custom.webp', icon: 'dashboard_customize', title: 'Custom',
    th: 'Lobby · วิดีโอ · กาชาเอง', en: 'Lobby, video & more',
    iconBg: 'from-fuchsia-400 to-pink-600', hover: 'hover:border-fuchsia-400/60 hover:shadow-[0_10px_30px_-12px_rgba(232,121,249,0.55)]', glow: 'bg-fuchsia-400',
  },
]

export default function HomeMenu() {
  const { lang } = useLanguage()
  return (
    <>
    {/* flex-wrap + กึ่งกลาง: แถวสุดท้ายที่ไม่เต็ม (เช่น เมนูที่ 9) อยู่ตรงกลาง ไม่ชิดซ้าย · ความกว้าง = 2 / 4 คอลัมน์ลบช่องว่าง */}
    <nav aria-label="Main menu" className="w-full max-w-3xl lg:max-w-6xl text-left flex flex-wrap justify-center gap-3 sm:gap-3.5">
      {ITEMS.map(it => (
        <Link
          key={it.href}
          href={it.href}
          // เสียงเข้าโหมดของเกมจริง (ด่านหลัก/สเตจพิเศษ/หอคอย/กาชา ...) · เมนูอื่น = เสียง "ไป" สั้นๆ
          data-sound={NAV_SFX[it.href] ?? SFX.select}
          className={`w-[calc(50%-6px)] sm:w-[calc(50%-7px)] lg:w-[calc(25%-10.5px)] group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm
            p-3.5 sm:px-4 sm:py-3.5 lg:px-3.5 xl:px-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-3.5 lg:gap-3 xl:gap-3.5
            transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/[0.07] active:scale-[0.98] ${it.hover}`}
        >
          {/* แสงจางมุมขวาบน (ตอนชี้) */}
          <span aria-hidden className={`pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-0 group-hover:opacity-25 transition-opacity ${it.glow}`} />
          {it.img ? (
            // รูปไอคอนภารกิจของเกม (กรอบสี่เหลี่ยมในตัว) — มุมมนนิดๆ · ขยายนิดตอนชี้
            <span className="relative shrink-0 w-12 h-12 sm:w-14 sm:h-14 lg:w-12 lg:h-12 xl:w-14 xl:h-14 flex items-center justify-center">
              {/* แสงสีประจำเมนูหลังไอคอน (แท็บเล็ต/คอม) — ให้ไทล์ไม่โล่ง */}
              <span aria-hidden className={`hidden sm:block absolute inset-1 rounded-2xl blur-xl opacity-25 group-hover:opacity-45 transition-opacity ${it.glow}`} />
              <span className={`relative flex items-center justify-center w-full h-full ${it.imgScale ?? ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.img} alt="" width={56} height={56} decoding="async"
                  className="max-w-full max-h-full object-contain rounded-xl ring-1 ring-white/15 shadow-[0_4px_12px_rgba(0,0,0,0.5)] transition-transform duration-200 group-hover:scale-110" />
              </span>
            </span>
          ) : (
            <span className={`relative shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br ${it.iconBg} flex items-center justify-center shadow-lg shadow-black/30 ring-1 ring-white/20`}>
              <span className="material-icons-round text-white text-[26px] sm:text-[28px] drop-shadow">{it.icon}</span>
            </span>
          )}
          <span className="relative min-w-0 flex-1">
            <span className="block font-bold text-white text-[15px] sm:text-base lg:text-[15px] xl:text-base leading-tight whitespace-nowrap truncate">{it.title}</span>
            <span className="block text-xs text-gray-400 mt-1 leading-snug line-clamp-2 sm:line-clamp-1">{trT(it)}</span>
          </span>
          {/* ลูกศร (จอ ≥1280px — จอแคบกว่านั้นที่ให้ชื่อแทน) — ขยับตอนชี้ */}
          <span aria-hidden className="hidden xl:flex shrink-0">{/* ซ่อน/แสดงที่กล่องนอก — ฟอนต์ Material ตั้ง display ทับคลาส hidden ของไอคอนเอง */}<span className="material-icons-round text-[20px] text-white/25 transition-all duration-200 group-hover:text-white/70 group-hover:translate-x-0.5">chevron_right</span></span>
        </Link>
      ))}
    </nav>
    </>
  )
}
