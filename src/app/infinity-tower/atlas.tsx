'use client'

// ====================================================
// รูปจาก atlas ของเกม (plist + png) สำหรับหน้า Infinity Tower
//   โหลดแต่ละ atlas ครั้งเดียว → ตัดชิ้นตาม plist (piecesFromPlist / drawPiece ชุดเดียวกับหน้า /res)
//   → เก็บเป็น blob URL ต่อชิ้น (ชิ้นเดียวกันใช้ซ้ำได้ทั้งหน้า ไม่ตัดใหม่)
// atlas ของ lerico ไม่มีหัว CORS → โหลดผ่าน Worker (lericoProxy) แล้วทำเป็น blob ในเครื่อง (canvas ไม่ถูก taint)
// ====================================================

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { lericoProxy, LERICO_ORIGIN } from '@/lib/staticApi'
import { localResUrl } from '@/lib/gameRes'
import { parsePlist } from '@/lib/animation/plistParser'
import { drawPiece, piecesFromPlist, type Piece } from '../res/PlistPieces'
import type { AtlasKey, TIcon } from '@/lib/infinityTower'
import { IMG_LANG, type Lang } from '@/i18n/langs'

/** ไฟล์ของแต่ละ atlas (ไม่ใส่นามสกุล) */
const ATLAS: Record<AtlasKey, string> = {
  main: lericoProxy(`${LERICO_ORIGIN}/res/endless_main/endless_main`),
  // ตัวเลขชั้น endless_main_tower_num_00–09 + โลโก้ชื่อโหมด ml_endless_main_title_<ภาษา>
  main16: lericoProxy(`${LERICO_ORIGIN}/res/endless_main/endless_main.16`),
  mission: lericoProxy(`${LERICO_ORIGIN}/res/endless_battle_mission_icon/endless_battle_mission_icon`),
  ui: lericoProxy(`${LERICO_ORIGIN}/res/endless_battle_ui/endless_battle_ui`),
  minigacha: lericoProxy(`${LERICO_ORIGIN}/res/mini_gacha/mini_gacha_icon`),
  endlesspopup: lericoProxy(`${LERICO_ORIGIN}/res/endless_popup/endless_popup`),
  popup: localResUrl('hd/common/popup/common_popup_ui'),
  // Main Stage: ปุ่มด่าน/เลขด่านโหมดปกติ (area3-btn-*, area3-num-0N) · Hard/Extreme + ไอคอนโหมด (area-btn-hard-*, intro_mode_*)
  //   ปุ่ม/เลขด่านตามซีซั่นของพื้นที่: 1 = area-btn/area-num (hd/area/area) · 2 = area2-btn (area2_common) + area2-num (hd/area/area)
  //   · 3 = area3-btn/area3-num (area3_common)
  area: localResUrl('hd/area/area'),
  area2: lericoProxy(`${LERICO_ORIGIN}/res/area2_common/area2_common`),
  area3: lericoProxy(`${LERICO_ORIGIN}/res/area3_common/area3_common`),
  areahard: lericoProxy(`${LERICO_ORIGIN}/res/area_hard_mode/area_hard_mode`),
  // หน้าต่างเข้าด่านของเกม (entry_tip_icon, entry_icon_hard01 / extreme01) · ไอคอนไอเทม/กลไกในฉากต่อสู้ · กรอบช่องกลไก
  entry: localResUrl('hd/area/entry'),
  entryico: localResUrl('hd/area/entry_ico'),
  battleicon: localResUrl('hd/battle/battle_icon'),
  commonui: localResUrl('hd/common/common_ui'),
  // สมบัติของพื้นที่: กรอบไม้ treasure_detail_item_bg + ป้าย ml_treasure_stage_<ภาษา> · ดาว/เลขด่าน/ลูกศร (.16)
  treasure: localResUrl('hd/area/area_treasure'),
  treasure16: localResUrl('hd/area/area_treasure.16'),
  // Special Stage: ปุ่มด่าน (specialstage_btn_normal / final / lock) · เลขกด (press_num_0N) · ธงอีเวนต์ · ระดับความยาก
  //   .16 = เลขด่านสีม่วง/เทา (specialstage_btn_normal_num_0N / normal01_num_0N)
  specialui: lericoProxy(`${LERICO_ORIGIN}/res/special_area_ui/special_stage_area_ui`),
  specialui16: lericoProxy(`${LERICO_ORIGIN}/res/special_area_ui/special_stage_area_ui.16`),
  // หน้าต่างเข้าด่านพิเศษ (hd/special): ไอคอนป้อมบนมินิแมพ specialstage_minimap_icon_01–03 · กรอบรางวัล
  specialentry: localResUrl('hd/special/special_stage_entry_ui'),
  // ดาวเกรดใต้ไอคอนของ: com_level01 ทอง · 02 ฟ้า · 04 ชมพู (star01 = ดวงเดียว · star06–09 = มีปีก)
  starlayer: localResUrl('hd/common/star_layer'),
  // Advent Stage: วิหาร advent_main_temple · ปุ่มระดับความยาก advent_popup_level_<ระดับ> · พื้นหลังหน้าหลัก
  advent: lericoProxy(`${LERICO_ORIGIN}/res/advent_select/advent`),
  // หน้าต่างเข้าด่านจุติ: ภาพผลลัพธ์ขัดขวาง advent_gimmick_img_<x> · กรอบไอคอนความสามารถ
  adventui: lericoProxy(`${LERICO_ORIGIN}/res/advent_entry/advent_entry`),
  // ภาพตัวหนังสือของหน้าหลักสเตจจุติตามภาษา: ปุ่มระดับ ml_advent_popup_level_<ระดับ>_<ภาษา>
  advml_th: lericoProxy(`${LERICO_ORIGIN}/res/advent_select/ml_advent_th`),
  advml_en: lericoProxy(`${LERICO_ORIGIN}/res/advent_select/ml_advent_en`),
  advml_ja: lericoProxy(`${LERICO_ORIGIN}/res/advent_select/ml_advent_ja`),
  advml_tw: lericoProxy(`${LERICO_ORIGIN}/res/advent_select/ml_advent_tw`),
  advml_ko: lericoProxy(`${LERICO_ORIGIN}/res/advent_select/ml_advent_ko`),
  // Event Stage (res/event_stage_img): หน้าหลัก (ฉากลูกอม eventstage_main_bg · ชื่อโหมด ml_eventstage_title_<ภาษา> · ปุ่ม)
  evmain: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_img/event_stage_main`),
  //   ปุ่มระดับ: ง่าย advent_popup_level_very_easy · ปกติ/ยาก eventstage_popup_level_<ระดับ> · ตัวหนังสือ ml_advent_popup_level_<ระดับ>_<ภาษา>
  evlevel: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_img/event_stage_level`),
  //   ภาพประจำธาตุของอีเว้นท์ event_stage_main_info_img_<ธาตุ> (libgame: event_stage_main_info_img_%s.png)
  evinfo: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_main_info_img/event_stage_main_info_img`),
  //   หน้าต่างรางวัล: แท็บ ml_popup_eventstage_<point|rank>_<on|off>_<ภาษา> · หัว ml_eventstage_reward_title_<ภาษา>
  evreward: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_img/event_stage_main_reward_popup`),
  //   ฉากต่อสู้/ผล: ป้ายระดับ eventbattle_result_level_img_<ระดับ> · ทวีคูณ eventstage_number_info_<1|5|10>
  evbattle: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_img/event_stage_battle`),
  //   ตั๋วเข้าสเตจ Event (ไอเทม ni-17 · E_TICKET) pop_bonus_icon_eventstage_ticket — libgame: event_stage_ticket_reward.plist
  //   ไอเทมจากป้อม (res/event_stage_motion/getitem_<ชนิด>) — ใช้ภาพนิ่ง getitem_<ชนิด>_74x76.png (ไอคอนสี · 74x78 = ตอนยังล็อก สีเทา)
  evit_heal: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_motion/getitem_heal`),
  evit_shield: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_motion/getitem_shield`),
  evit_speedup: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_motion/getitem_speedup`),
  evit_shelling: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_motion/getitem_shelling`),
  evticket: lericoProxy(`${LERICO_ORIGIN}/res/event_stage_ticket_reward/event_stage_ticket_reward`),
  // Labyrinth (res/labyrinth): ช่องแผนที่ labyrinth_area_block (ลูกบาศก์ 248×312 · หน้าบน 248×122) · ภาพประจำช่อง labyrinth_landmark_*
  //   · ภาพหัวหน้าต่างเข้าช่อง labyrinth_landmark_*_img · ฉากอวกาศ labyrinth_map_space_bg · ไอคอนห้ามธาตุ labyrinth_icon_no_<ธาตุ>
  laby: lericoProxy(`${LERICO_ORIGIN}/res/labyrinth/labyrinth`),
  //   .16 = ตัวเลข / ปุ่มตามภาษา (ml_labyrinth_*_<ภาษา>) / ไอคอนหน้าหลัก
  laby16: lericoProxy(`${LERICO_ORIGIN}/res/labyrinth/labyrinth.16`),
  //   ไอคอนโบราณวัตถุ a_<bf|df>_<ชนิด>_icon + กรอบบัฟ/ดีบัฟ
  labyicon: lericoProxy(`${LERICO_ORIGIN}/res/labyrinth_artifact_icon/labyrinth_artifact_icon`),
  labyicon16: lericoProxy(`${LERICO_ORIGIN}/res/labyrinth_artifact_icon/labyrinth_artifact_icon.16`),
  //   แถบ/ป้อมในฉากต่อสู้ (labyrinth_battle_tower_img · labyrinth_battle_focus_a/b)
  labybattle: lericoProxy(`${LERICO_ORIGIN}/res/labyrinth_battle_ui/labyrinth_battle_ui`),
  // Space Train (res/space_train_ui): หน้าหลัก (ชานชาลา spacetrain_result_bg · รถไฟ spacetrain_main_list_train · ปุ่มระดับ spacetrain_popup_level_<ระดับ>)
  //   · ไอคอนกล่องดาว spacetrain_reward_icon_<normal|rare> · เหรียญอันดับ spacetrain_top10_rank0N · ตัวหนังสือตามภาษา ml_space_train_ui_<ภาษา>
  stui: lericoProxy(`${LERICO_ORIGIN}/res/space_train_ui/space_train_ui`),
  stml_th: lericoProxy(`${LERICO_ORIGIN}/res/space_train_ui/ml_space_train_ui_th`),
  stml_en: lericoProxy(`${LERICO_ORIGIN}/res/space_train_ui/ml_space_train_ui_en`),
  stml_ja: lericoProxy(`${LERICO_ORIGIN}/res/space_train_ui/ml_space_train_ui_ja`),
  stml_tw: lericoProxy(`${LERICO_ORIGIN}/res/space_train_ui/ml_space_train_ui_tw`),
  //   ฉากต่อสู้ (res/space_train_battle): ห้องโดยสาร · แผ่นพื้นธาตุ spacetrain_battle_element_floor_<ธาตุ> · START/FINISH
  stbattle: lericoProxy(`${LERICO_ORIGIN}/res/space_train_battle/space_train_battle`),
  //   กรวยกีดขวาง (res/space_train_motion/spacetrain_battle_pylon): เล็ก 57x70 · กลาง 68x83 · ใหญ่ 76x122
  stpylon: lericoProxy(`${LERICO_ORIGIN}/res/space_train_motion/spacetrain_battle_pylon`),
  // Rangers Pass (res/rangerspass): ป้าย FREE PASS / RANGERS PASS (ml_rangerspass_pass_<free|rangers>_<ภาษา>) · ตั๋ว · ช่องรางวัล · หกเหลี่ยมเลเวล · หีบโบนัส
  //   .16 = โลโก้ ml_rangerspass_title_<ภาษา> · เครื่องหมายถูก/กุญแจ
  rpass: lericoProxy(`${LERICO_ORIGIN}/res/rangerspass/rangerspass`),
  rpass16: lericoProxy(`${LERICO_ORIGIN}/res/rangerspass/rangerspass.16`),
  // อัพเกรดปราสาท (hd/laboratory — ไฟล์ของเราเอง): ไอคอนหมวด upgrade_item_01–13 · ป้ายระดับ upgrade_level_<ระดับ>_bg · แสง upgrade_light_<ระดับ>
  //   · ห้องแล็บ upgrade_main_bg · แผ่นไม้ upgrade_unit_pattern_<up|mid|bottom>
  //   .16 = ขีปนาวุธ upgrade_missile_01–09 · ฐาน upgrade_tower_01–09 · แร่ upgrade_main_img_05/07 · เหรียญ upgrade_main_coin
  //   ml_..._<ภาษา>.16 = ชื่อหมวด ml_upgrade_main_* · ปุ่มระดับ ml_upgrade_btn_<ระดับ>_<ภาษา>
  // upg / mucom = ชุดย่อเฉพาะชิ้นที่หน้าสมุดอัปเกรดใช้ (WebP · scripts/build-mu-pack.py) — เดิม upgrade_main_ui.png 1.4 MB + common_ui 0.7 MB
  upg: '/mu-pack/upgrade_main_ui',
  mucom: '/mu-pack/common_ui_mu',
  upg16: localResUrl('hd/laboratory/upgrade_main_ui.16'),
  upgml_th: localResUrl('hd/laboratory/ml_upgrade_main_ui_th.16'),
  upgml_en: localResUrl('hd/laboratory/ml_upgrade_main_ui_en.16'),
  upgml_ja: localResUrl('hd/laboratory/ml_upgrade_main_ui_ja.16'),
  upgml_tw: localResUrl('hd/laboratory/ml_upgrade_main_ui_tw.16'),
  //   ml_upgrade_main_ui_<ภาษา> (ไม่ใช่ .16) = ป้ายริบบิ้น "ระดับสูงสุด เสร็จ" ml_upgrade_unit_maxlevel_<ภาษา> (302×142)
  upgmax_th: localResUrl('hd/laboratory/ml_upgrade_main_ui_th'),
  upgmax_en: localResUrl('hd/laboratory/ml_upgrade_main_ui_en'),
  upgmax_ja: localResUrl('hd/laboratory/ml_upgrade_main_ui_ja'),
  upgmax_tw: localResUrl('hd/laboratory/ml_upgrade_main_ui_tw'),
  // Guild Raid (res/guild_raid): พอร์ทัล guild_raid_main_portal_<normal|event> · แท่นบันได guild_raid_main_portal · หลอด HP · นาฬิกา
  //   · ป้ายล็อก guild_raid_map_randmark_lock · โลโก้ ml_guild_raid_main_title_<ภาษา> · ป้าย ml_guild_raid_main_event_<ภาษา>
  grmain: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid/guild_raid`),
  //   หน้าต่างเข้าเรด (res/guild_raid_enter): ไอคอนตีแรก/ตีปิด guild_raid_start_<first|last>_attack_icon · ถ้วย · ดาว guild_guardians_star
  grenter: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_enter/guild_raid_enter`),
  //   ฉากหน้าหลักกิลด์เรด (ทะเลทรายซากเมือง) guild_raid_main_bg 1040×480
  grbg: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_bg/guild_raid_bg`),
  //   รูปบอสอีเวนต์เรด battle_img_guardian101–129 (72×74)
  grcollabo: lericoProxy(`${LERICO_ORIGIN}/res/event_guild_raid_collabo/event_guild_raid_collabo`),
  gbuff: lericoProxy(`${LERICO_ORIGIN}/res/guild_buff/guild_buff`),   // ไอคอนบูสเตอร์/บัฟกิลด์ (เฟรม = รหัสไอเทม bst-N / gbf-N)
  //   แบนเนอร์ทีมคอลแลบ ab701_team_<YYMM|ชื่อย่อ> (304×140 สี่เหลี่ยมด้านขนาน) — /calendar
  gbpvp: lericoProxy(`${LERICO_ORIGIN}/res/group_buff_pvp_pannel/group_buff_pvp_pannel`),
  //   แลนด์มาร์กของแต่ละพื้นที่ guild_raid_map_randmark0N (+_dim) · ชื่อพื้นที่ ml_gr0N-text_<ภาษา>
  gra01: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar01/guild_raid_ar01`),
  gra02: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar02/guild_raid_ar02`),
  gra03: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar03/guild_raid_ar03`),
  gra04: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar04/guild_raid_ar04`),
  gra05: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar05/guild_raid_ar05`),
  gra06: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar06/guild_raid_ar06`),
  gra07: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar07/guild_raid_ar07`),
  gra08: lericoProxy(`${LERICO_ORIGIN}/res/guild_raid_ar08/guild_raid_ar08`),
}

interface Loaded { img: HTMLImageElement; pieces: Map<string, Piece> }
/** atlas ที่รูปเป็น .webp (plist คู่กันอ้างพิกัดในไฟล์ webp) */
const WEBP = new Set<AtlasKey>(['upg', 'mucom'])
const atlasCache = new Map<AtlasKey, Promise<Loaded | null>>()
const frameCache = new Map<string, Promise<string | null>>()

function loadAtlas(key: AtlasKey): Promise<Loaded | null> {
  let p = atlasCache.get(key)
  if (!p) {
    const base = ATLAS[key]
    p = (async () => {
      const [plist, png] = await Promise.all([
        fetch(`${base}.plist`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))),
        fetch(`${base}.${WEBP.has(key) ? 'webp' : 'png'}`).then(r => (r.ok ? r.blob() : Promise.reject(r.status))),
      ])
      const img = new Image()
      img.src = URL.createObjectURL(png)
      await img.decode()
      return { img, pieces: new Map(piecesFromPlist(parsePlist(plist)).map(pc => [pc.name, pc])) }
    })().catch(() => null)
    atlasCache.set(key, p)
  }
  return p
}

/**
 * ป้ายตามภาษา (ml_*_<ภาษา>.png) ที่ภาษานั้นไม่มี → ใช้ภาษาอังกฤษ
 * เกมมีแค่บางภาษาในบางไฟล์ (เช่น _ko มีน้อยมาก) — atlas แยกภาษา (advml_ja) ก็สลับไปไฟล์ _en ด้วย
 */
const LANG_FRAME = /_(th|ja|tw|ko|vn)(\.png)$/
function enFallback(atlas: AtlasKey, frame: string): [AtlasKey, string] | null {
  if (!LANG_FRAME.test(frame)) return null
  const a = atlas.replace(/_(th|ja|tw|ko)$/, '_en') as AtlasKey
  return [a in ATLAS ? a : atlas, frame.replace(LANG_FRAME, '_en$2')]
}

function frameUrl(atlas: AtlasKey, frame: string): Promise<string | null> {
  const k = `${atlas}/${frame}`
  let p = frameCache.get(k)
  if (!p) {
    p = loadAtlas(atlas).then(a => {
      const piece = a?.pieces.get(frame)
      if (!a || !piece) {
        const fb = enFallback(atlas, frame)
        return fb ? frameUrl(fb[0], fb[1]) : null
      }
      return new Promise<string | null>(res => drawPiece(a.img, piece).toBlob(b => res(b ? URL.createObjectURL(b) : null)))
    })
    frameCache.set(k, p)
  }
  return p
}

/** URL ของรูป (ชิ้นใน atlas หรือไฟล์เดี่ยว) — null ระหว่างโหลด / หาไม่เจอ */
export function useIconUrl(icon: TIcon | null | undefined): string | null {
  const direct = icon && 'url' in icon ? icon.url : null
  const atlas = icon && 'atlas' in icon ? icon.atlas : null
  const frame = icon && 'atlas' in icon ? icon.frame : null
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!atlas || !frame) return
    let live = true
    frameUrl(atlas, frame).then(u => { if (live) setUrl(u) })
    return () => { live = false }
  }, [atlas, frame])
  return direct ?? (atlas ? url : null)
}

/** รูปเกม — กล่องขนาดคงที่ (ไม่กระตุกตอนโหลด) · รูปถูกย่อ/ขยายให้พอดีกล่อง */
export function GameIcon({ icon, size, className = '', alt = '', fit = 'contain' }: {
  icon: TIcon | null | undefined; size?: number; className?: string; alt?: string; fit?: 'contain' | 'cover'
}) {
  const url = useIconUrl(icon)
  // โครงรอรูป (.it-skel ใน globals.css) จนกว่ารูปจะโหลดเสร็จ — แล้วรูปค่อยๆ โผล่ (ไม่เด้งขึ้นมา)
  // สลับด้วย DOM ตรงๆ ไม่ใช้ state: ไอคอนหลายพันตัวโหลดเสร็จพร้อมกัน → setState หลายพันครั้ง = React ฟ้อง
  // "Maximum update depth exceeded" · React ไม่แตะ opacity/คลาสนี้เพราะไม่อยู่ใน props ที่มันจัดการ
  const boxRef = useRef<HTMLSpanElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const reveal = () => {
    if (imgRef.current) imgRef.current.style.opacity = '1'
    boxRef.current?.classList.remove('it-skel')
  }
  useLayoutEffect(() => {
    const box = boxRef.current, img = imgRef.current
    if (!box || !icon) return
    if (img?.complete && img.naturalWidth) { reveal(); return }   // แคชไว้แล้ว — onLoad ไม่มา
    box.classList.add('it-skel')
    if (img) img.style.opacity = '0'
  }, [url, icon])
  return (
    <span ref={boxRef} className={`inline-flex items-center justify-center shrink-0 ${className}`} style={size ? { width: size, height: size } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img ref={imgRef} src={url} alt={alt} draggable={false} decoding="async"
        // ชิ้นจาก atlas = blob ในเครื่อง (รูปซ้ำกันไม่กี่สิบรูป) → โหลดเลย · รูปจากเว็บอื่น (ภาพเรนเจอร์) ค่อยโหลดเมื่อใกล้จอ
        loading={url.startsWith("blob:") ? "eager" : "lazy"}
        onLoad={reveal}
        onError={reveal}
        style={{ transition: 'opacity .25s ease-out' }}
        className={`max-w-full max-h-full ${fit === 'cover' ? 'w-full h-full object-cover' : 'object-contain'}`} />}
    </span>
  )
}

/** atlas ป้ายตามภาษาที่แยกไฟล์ต่อภาษา (advml_ja …) — ภาษาที่ไม่มีไฟล์ = _en */
export function langAtlas(prefix: 'advml' | 'stml' | 'upgml' | 'upgmax', lang: Lang): AtlasKey {
  const k = `${prefix}_${IMG_LANG[lang]}`
  return (k in ATLAS ? k : `${prefix}_en`) as AtlasKey
}
