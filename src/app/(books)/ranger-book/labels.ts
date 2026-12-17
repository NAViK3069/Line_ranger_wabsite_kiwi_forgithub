// ====================================================
// ป้ายของโค้ดเกมในตัวกรอง Ranger Book (ภาษาอื่นแปลผ่าน src/i18n/ui/*.json จากข้อความอังกฤษ)
//
// เอฟเฟกต์สกิล = skill.skillType (+ buffFactorType เมื่อเป็น BUFF / DEBUFF) — ดู src/server/api/ranger-filters
// ความหมายของแต่ละโค้ดเทียบกับคำอธิบายสกิลในเกมแล้ว (2026-12-17 · บรรทัด "* ..." ที่มาคู่กับโค้ดนั้นบ่อยสุด)
//   เช่น CLEAN_UNBEAT ↔ "Cancels enemy invincibility skills" · CLEANING_UNBEAT ↔ "Continuously cancels enemy invincibility"
//   โค้ดที่ไม่มีในตารางนี้ (เกมเพิ่มใหม่ / ไม่มีคำอธิบายให้เทียบ เช่น CHANGE_ALLY) แสดงเป็นโค้ดดิบในหมวด "อื่น ๆ"
// ====================================================

type L = { th: string; en: string }
type FxGroup = 'dmg' | 'ctrl' | 'clean' | 'buff' | 'debuff' | 'heal' | 'other'

export const RANGER_FX_GROUP: Record<FxGroup, L> = {
  dmg:    { th: 'โจมตี', en: 'Damage' },
  ctrl:   { th: 'ควบคุมศัตรู', en: 'Crowd control' },
  clean:  { th: 'ยกเลิก / ล้าง / ต้านทาน', en: 'Cancel / cleanse / resist' },
  buff:   { th: 'บัฟพันธมิตร', en: 'Ally buffs' },
  debuff: { th: 'ดีบัฟศัตรู', en: 'Enemy debuffs' },
  heal:   { th: 'ฟื้นฟู / ป้องกัน', en: 'Recovery / protection' },
  other:  { th: 'อื่น ๆ', en: 'Other' },
}

export const RANGER_FX_LABEL: Record<string, L & { g: FxGroup }> = {
  // โจมตี
  DMG:        { g: 'dmg', th: 'สร้างความเสียหาย', en: 'Damage' },
  DOT:        { g: 'dmg', th: 'ความเสียหายต่อเนื่อง (ต่อวินาที)', en: 'Damage over time' },
  AIR_ONLY:   { g: 'dmg', th: 'โจมตีเฉพาะยูนิตบิน', en: 'Hits Flyers only' },
  // ควบคุม
  STUN:          { g: 'ctrl', th: 'ทำให้ศัตรูชะงัก', en: 'Stun' },
  SILENCE:       { g: 'ctrl', th: 'ศัตรูใช้ทักษะไม่ได้', en: 'Silence (skills unusable)' },
  KNOCKBACK:     { g: 'ctrl', th: 'ผลักศัตรูกระเด็น', en: 'Knockback' },
  TEMPT:         { g: 'ctrl', th: 'ทำให้ศัตรูติดเสน่ห์', en: 'Charm' },
  FEAR:          { g: 'ctrl', th: 'ทำให้ศัตรูหวาดกลัว', en: 'Fear' },
  BUBBLE:        { g: 'ctrl', th: 'ขังศัตรูในฟองลอยขึ้น', en: 'Bubble (floats enemies)' },
  POLYMORPH:     { g: 'ctrl', th: 'เปลี่ยนร่างศัตรู', en: 'Change enemy type' },
  SCALE:         { g: 'ctrl', th: 'เปลี่ยนร่างศัตรู (ขนาด)', en: 'Change enemy type (size)' },
  MOVE_ENEMY1:   { g: 'ctrl', th: 'ดึงศัตรูมารวมกัน', en: 'Pull enemies together' },
  MOVE_ENEMY2:   { g: 'ctrl', th: 'ผลักศัตรูไปข้างหลัง', en: 'Move enemies to the back' },
  CHANGE_ENEMY:  { g: 'ctrl', th: 'สลับตำแหน่งกับศัตรู', en: 'Swap places with enemies' },
  SUMMON_ENEMY:  { g: 'ctrl', th: 'เปลี่ยนศัตรูเป็นพวก', en: 'Turn enemies into allies' },
  // ยกเลิก / ล้าง / ต้านทาน
  CLEAN_UNBEAT:     { g: 'clean', th: 'ยกเลิกทักษะอมตะของศัตรู', en: 'Cancel enemy invincibility' },
  CLEANING_UNBEAT:  { g: 'clean', th: 'ยกเลิกอมตะของศัตรูต่อเนื่อง', en: 'Keep cancelling enemy invincibility' },
  CLEAN_ENEMY:      { g: 'clean', th: 'ยกเลิกบัฟของศัตรู', en: 'Cancel enemy buffs' },
  CLEANING_ENEMY:   { g: 'clean', th: 'ยกเลิกบัฟของศัตรูต่อเนื่อง', en: 'Keep cancelling enemy buffs' },
  CLEAN_DOTHEAL:    { g: 'clean', th: 'ยกเลิกการฟื้นพลังชีวิตของศัตรู', en: 'Cancel enemy HP regen' },
  CLEANING_DOTHEAL: { g: 'clean', th: 'กันศัตรูฟื้นพลังชีวิตต่อเนื่อง', en: 'Block enemy HP regen' },
  CURSE_DEBUFF:     { g: 'clean', th: 'ทำให้ทักษะล้างดีบัฟใช้ไม่ได้', en: 'Nullify debuff-cancel skills' },
  CLEAN_ALLY:       { g: 'clean', th: 'ลบดีบัฟของพันธมิตร', en: 'Remove ally debuffs' },
  CLEANING_DEBUFF:  { g: 'clean', th: 'ลบดีบัฟของพันธมิตร (ต่อเนื่อง)', en: 'Remove ally debuffs (lasting)' },
  CLEAN_POISON:     { g: 'clean', th: 'ล้างความเสียหายต่อเนื่องของพันธมิตร', en: 'Cancel damage over time on allies' },
  CLEANING_POISON:  { g: 'clean', th: 'พันธมิตรต้านความเสียหายต่อเนื่อง', en: 'Allies resist damage over time' },
  CLEANING_SUMMON:  { g: 'clean', th: 'ต้านทักษะอัญเชิญของศัตรู', en: "Resist enemies' summoning skills" },
  // บัฟพันธมิตร (BUFF/<buffFactorType>)
  'BUFF/ATK':                { g: 'buff', th: 'เพิ่มพลังโจมตี', en: 'ATK up' },
  'BUFF/ATKSPD':             { g: 'buff', th: 'เพิ่มความเร็วโจมตี', en: 'ATK Speed up' },
  'BUFF/SPEED':              { g: 'buff', th: 'เพิ่มความเร็วเคลื่อนที่', en: 'Move Speed up' },
  'BUFF/HP':                 { g: 'buff', th: 'เพิ่มพลังชีวิต', en: 'HP up' },
  'BUFF/NORMAL_DEF':         { g: 'buff', th: 'เพิ่มพลังป้องกันกายภาพ', en: 'Physical DEF up' },
  'BUFF/SPECIAL_DEF':        { g: 'buff', th: 'เพิ่มพลังป้องกันเวท', en: 'Magical DEF up' },
  'BUFF/SKILL_RESIST':       { g: 'buff', th: 'เพิ่มต้านทานทักษะ', en: 'Skill Resistance up' },
  'BUFF/SKILL_CHANCE':       { g: 'buff', th: 'เพิ่มอัตราใช้ทักษะ', en: 'Skill Use Rate up' },
  'BUFF/SKILL_AVOID_CHANCE': { g: 'buff', th: 'เพิ่มอัตราหลบทักษะ', en: 'Skill Evade Rate up' },
  'BUFF/AVOID_CHANCE':       { g: 'buff', th: 'เพิ่มอัตราหลบ', en: 'Evade Rate up' },
  'BUFF/ANTI_AVOID_PROB':    { g: 'buff', th: 'เพิ่มอัตราความแม่นยำ', en: 'Hit Rate up' },
  'BUFF/ANTI_SK_AVOID_PROB': { g: 'buff', th: 'เพิ่มความแม่นยำทักษะ', en: 'Skill Hit Rate up' },
  'BUFF/CRITICAL_CHANCE':    { g: 'buff', th: 'เพิ่มอัตราคริติคอล', en: 'Critical Rate up' },
  'BUFF/CRITICAL_POWER':     { g: 'buff', th: 'เพิ่มความเสียหายคริติคอล', en: 'Critical Damage up' },
  'BUFF/ATKRANGE':           { g: 'buff', th: 'เพิ่มระยะโจมตี', en: 'Attack Range up' },
  'BUFF/SKILLRANGE':         { g: 'buff', th: 'เพิ่มระยะทักษะ', en: 'Skill Range up' },
  'BUFF/CHANGE_SPLASH':      { g: 'buff', th: 'โจมตีปกติเป็นแบบพื้นที่', en: 'Normal attacks become area attacks' },
  'MIRROR_PHY':              { g: 'buff', th: 'สะท้อนความเสียหายทักษะ (กายภาพ)', en: 'Reflect skill damage (physical)' },
  'MIRROR_MAG':              { g: 'buff', th: 'สะท้อนความเสียหายทักษะ (เวท)', en: 'Reflect skill damage (magic)' },
  BUFF:                      { g: 'buff', th: 'บัฟ (อื่น ๆ)', en: 'Buff (other)' },
  // ดีบัฟศัตรู (DEBUFF/<buffFactorType>)
  'DEBUFF/ATK':                { g: 'debuff', th: 'ลดพลังโจมตีศัตรู', en: 'Enemy ATK down' },
  'DEBUFF/ATKSPD':             { g: 'debuff', th: 'ลดความเร็วโจมตีศัตรู', en: 'Enemy ATK Speed down' },
  'DEBUFF/SPEED':              { g: 'debuff', th: 'ลดความเร็วเคลื่อนที่ศัตรู', en: 'Enemy Move Speed down' },
  'DEBUFF/HP':                 { g: 'debuff', th: 'ลดพลังชีวิตศัตรู', en: 'Enemy HP down' },
  'DEBUFF/NORMAL_DEF':         { g: 'debuff', th: 'ลดพลังป้องกันกายภาพศัตรู', en: 'Enemy Physical DEF down' },
  'DEBUFF/SPECIAL_DEF':        { g: 'debuff', th: 'ลดพลังป้องกันเวทศัตรู', en: 'Enemy Magical DEF down' },
  'DEBUFF/SKILL_RESIST':       { g: 'debuff', th: 'ลดต้านทานทักษะศัตรู', en: 'Enemy Skill Resistance down' },
  'DEBUFF/SKILL_CHANCE':       { g: 'debuff', th: 'ลดอัตราใช้ทักษะศัตรู', en: 'Enemy Skill Use Rate down' },
  'DEBUFF/SKILL_AVOID_CHANCE': { g: 'debuff', th: 'ลดอัตราหลบทักษะศัตรู', en: 'Enemy Skill Evade Rate down' },
  'DEBUFF/AVOID_CHANCE':       { g: 'debuff', th: 'ลดอัตราหลบศัตรู', en: 'Enemy Evade Rate down' },
  'DEBUFF/ANTI_AVOID_PROB':    { g: 'debuff', th: 'ลดความแม่นยำศัตรู', en: 'Enemy Hit Rate down' },
  'DEBUFF/ANTI_SK_AVOID_PROB': { g: 'debuff', th: 'ลดความแม่นยำทักษะศัตรู', en: 'Enemy Skill Hit Rate down' },
  'DEBUFF/CRITICAL_CHANCE':    { g: 'debuff', th: 'ลดอัตราคริติคอลศัตรู', en: 'Enemy Critical Rate down' },
  'DEBUFF/CRITICAL_POWER':     { g: 'debuff', th: 'ลดความเสียหายคริติคอลศัตรู', en: 'Enemy Critical Damage down' },
  'DEBUFF/ATKRANGE':           { g: 'debuff', th: 'ลดระยะโจมตีศัตรู', en: 'Enemy Attack Range down' },
  'DEBUFF/SKILLRANGE':         { g: 'debuff', th: 'ลดระยะทักษะศัตรู', en: 'Enemy Skill Range down' },
  // ฟื้นฟู / ป้องกัน
  HEAL:           { g: 'heal', th: 'ฟื้นพลังชีวิตทันที', en: 'Instant HP recovery' },
  DOTHEAL:        { g: 'heal', th: 'ฟื้นพลังชีวิตต่อเนื่อง (ต่อวินาที)', en: 'HP recovery over time' },
  'BUFF/VAMPIRE': { g: 'heal', th: 'ฟื้นพลังชีวิตตามพลังโจมตี', en: 'Recover HP from ATK' },
  UNBEAT:         { g: 'heal', th: 'สร้างโล่ป้องกันพื้นที่ (อมตะ)', en: 'Area shield (invincible)' },
  // อื่น ๆ
  SUMMON:       { g: 'other', th: 'อัญเชิญ', en: 'Summon' },
  SKILL_RESET:  { g: 'other', th: 'รีเซ็ตคูลดาวน์ทักษะพันธมิตร', en: 'Reset ally skill cooldown' },
  THROW_ALLY:   { g: 'other', th: 'ส่งพันธมิตรไปข้างหน้า', en: 'Send an ally forward' },
  MOVE_ATTACK:  { g: 'other', th: 'พุ่งไปข้างหน้า', en: 'Dash forward' },
}

/** CHANGE_<ธาตุเดิม>_<ธาตุใหม่> = เปลี่ยนธาตุศัตรู (เช่น CHANGE_FIRE_NONE "Changes Fire elemental enemies to None") */
export const ELEMENT_SWAP = /^CHANGE_(FIRE|WATER|TREE|LIGHT|DARK|NONE)_(FIRE|WATER|TREE|LIGHT|DARK|NONE)$/

/** unit.unitIdentityType */
export const RANGER_KIND_LABEL: Record<string, L> = {
  RANGERS:   { th: 'เรนเจอร์', en: 'Rangers' },
  GUARDIAN:  { th: 'ผู้พิทักษ์', en: 'Guardians' },
  ENEMY:     { th: 'ศัตรู', en: 'Enemies' },
  SUMN_UNIT: { th: 'ยูนิตอัญเชิญ', en: 'Summoned units' },
  LBRT_BOSS: { th: 'บอสเขาวงกต', en: 'Labyrinth bosses' },
}
