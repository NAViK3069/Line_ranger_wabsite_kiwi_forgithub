/** สีของระดับความยากสเตจพิเศษ (ชื่อไฟล์ภาพ specialstage_difficulty_icon/bg_<สี>) — 1 ง่าย · 2 ปกติ · 3 ยาก · 4 นรก */
export const LEVEL_COLOR: Record<number, 'gr' | 'yl' | 'or' | 'red'> = { 1: 'gr', 2: 'yl', 3: 'or', 4: 'red' }
export const LEVEL_RING: Record<string, string> = { gr: 'ring-emerald-400/70', yl: 'ring-amber-300/70', or: 'ring-orange-400/70', red: 'ring-rose-500/70' }
export const LEVEL_TEXT: Record<string, string> = { gr: 'text-emerald-300', yl: 'text-amber-200', or: 'text-orange-300', red: 'text-rose-300' }
