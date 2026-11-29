'use client'

// ====================================================
// TowerGuide — ป้อมกลางสนามของสเตจพิเศษ (special_structure) 3 แบบ × 14 ระดับ
//   ภาพ: res/special_middle_tower/twm0<ชนิด>-body.sam ท่า idle (libgame 0x74bb68: ชนิด 1–3 → twm01–03)
//   ไอคอนบนมินิแมพของหน้าต่างเข้าด่าน: hd/special/special_stage_entry_ui specialstage_minimap_icon_0N (ธนู 02 · น้ำ 01 · แร่ 03)
//   ข้อความ = lang_prop (MIDDLETOWER_MESSAGE_* / SPECIAL_LOSE_POPUP_DESC)
// ด่านไหนมีป้อมอะไร ระดับไหน = เซิร์ฟเวอร์เกมส่งมาตอนเปิดด่าน (structureList) — ไม่อยู่ในไฟล์เกม จึงแสดงเป็นคู่มือรวม
// ====================================================

import { useState } from 'react'
import type { SpecialStageIndex, SpTower } from '@/lib/specialStage'
import { GameIcon } from '../infinity-tower/atlas'
import { SamLoop } from '../infinity-tower/TowerLoading'
import { fmt, tx, type L, type Tfn } from '../main-stage/StageParts'

/** ชื่อป้อม (ตารางเกมมีแต่ภาษาเกาหลี: 애로우 타워 / 워터 타워 / 미네랄 타워) */
const NAME: Record<number, [string, string]> = { 1: ['ป้อมธนู', 'Arrow Tower'], 2: ['ป้อมน้ำ', 'Water Tower'], 3: ['ป้อมแร่', 'Mineral Tower'] }
const TONE: Record<number, string> = {
  1: 'from-amber-500/20 border-amber-300/25', 2: 'from-sky-500/20 border-sky-300/25', 3: 'from-cyan-400/20 border-cyan-200/25',
}
/** ไอคอนมินิแมพของแต่ละชนิด — ไม่เรียงตามเลขชนิด: ธนู = 02 (เขียว) · น้ำ = 01 (ส้ม) · แร่ = 03 (ฟ้า) */
const MINIMAP: Record<number, number> = { 1: 2, 2: 1, 3: 3 }
/** ตัด [[ ]] ที่เกมใช้เน้นสี */
const plain = (s: string) => s.replace(/\[\[|\]\]/g, '').replace(/\s*\\n\s*/g, ' ')

export default function TowerGuide({ data, lang, T }: { data: SpecialStageIndex; lang: L; T: Tfn }) {
  const [open, setOpen] = useState(false)
  if (!data.towers?.length) return null
  const ui = data.ui
  return (
    <section className="mb-3 sm:mb-4 overflow-hidden rounded-2xl border border-white/10 bg-[#120a20]/85 backdrop-blur-[2px]">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="w-full flex items-center gap-3 px-3 py-2.5 sm:px-4 text-left hover:bg-white/[0.04]">
        <span className="flex -space-x-1">
          {data.towers.map(t => <GameIcon key={t.type} icon={{ atlas: 'specialentry', frame: `specialstage_minimap_icon_0${MINIMAP[t.type] ?? t.type}.png` }} size={18} />)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-[family-name:var(--font-line)] text-[16px] text-white">{T('ป้อมกลางสนาม', 'Middle towers')}</span>
          <span className="block truncate text-[12px] text-gray-400">{plain(tx(ui.SPECIAL_LOSE_POPUP_DESC, lang))}</span>
        </span>
        <span className={`material-icons-round text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}>expand_more</span>
      </button>

      {open && (
        <div className="border-t border-white/10 p-3 sm:p-4 space-y-3">
          <ul className="text-[12.5px] text-gray-300 space-y-1">
            <li>• {plain(tx(ui.MIDDLETOWER_MESSAGE_TUTORIAL_CONQUEST, lang))} — {T('ป้อมกลางสนามยึดได้ทั้งสองฝ่าย ทำลายแล้วจะกลายเป็นของฝ่ายที่ยึด', 'either side can take a middle tower; destroying it turns it to the taker’s side')}</li>
            <li>• {T('ด่านไหนมีป้อมแบบไหน ระดับเท่าไร เกมส่งมาจากเซิร์ฟเวอร์ตอนเปิดด่าน (ดูได้จากมินิแมพในหน้าต่างเข้าด่าน) ไม่อยู่ในไฟล์เกม', 'Which towers a stage has, and their level, come from the game server when the stage opens (shown on the stage-entry minimap) — not in the game files')}</li>
          </ul>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {data.towers.map(t => <TowerCard key={t.type} t={t} lang={lang} T={T} />)}
          </div>
        </div>
      )}
    </section>
  )
}

function TowerCard({ t, lang, T }: { t: SpTower; lang: L; T: Tfn }) {
  const [th, en] = NAME[t.type] ?? [`ป้อม ${t.type}`, `Tower ${t.type}`]
  const atk = t.atkType === 1 ? T('โจมตีกายภาพ', 'Physical attack') : t.atkType === 2 ? T('โจมตีเวท', 'Magic attack') : T('ไม่โจมตี', 'No attack')
  const first = t.levels[0]
  const ranges = [...new Set(t.levels.map(l => `${l.range[0]}–${l.range[1]}`))]
  return (
    <div className={`rounded-xl border bg-gradient-to-b to-transparent p-3 ${TONE[t.type] ?? 'border-white/10'}`}>
      <div className="flex items-center gap-3">
        <SamLoop base={`special_middle_tower/twm0${t.type}-body`} clip="idle" className="shrink-0 w-[84px] h-[84px]" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-[family-name:var(--font-line)] text-[17px] text-white">
            <GameIcon icon={{ atlas: 'specialentry', frame: `specialstage_minimap_icon_0${MINIMAP[t.type] ?? t.type}.png` }} size={16} />
            {lang === 'th' ? th : en}
          </p>
          <p className="text-[12px] text-gray-300">{atk}</p>
          {first && t.atkType > 0 && (
            <p className="text-[11.5px] text-gray-400">
              {T('ระยะ', 'Range')} {ranges.join(' / ')} pt · {T('ตีทุก', 'Every')} {Math.round((first.atkDelay / 30) * 100) / 100}{T(' วิ', 's')}
            </p>
          )}
          {first && <p className="text-[11.5px] text-gray-400">DEF {fmt(first.def)} · {T('ต้านเวท', 'M.DEF')} {fmt(first.mdef)}</p>}
        </div>
      </div>
      <div className="mt-2.5 max-h-[220px] overflow-y-auto rounded-lg ring-1 ring-white/10">
        <table className="w-full text-[12px] tabular-nums">
          <thead className="sticky top-0 bg-[#1b0f30] text-[11px] text-gray-400">
            <tr>
              <th className="px-2 py-1 text-left font-medium">{T('ระดับ', 'Lv')}</th>
              {t.atkType > 0 && <th className="px-2 py-1 text-right font-medium">ATK</th>}
              <th className="px-2 py-1 text-right font-medium">HP</th>
            </tr>
          </thead>
          <tbody>
            {t.levels.map(l => (
              <tr key={l.code} className="border-t border-white/5">
                <td className="px-2 py-0.5 text-gray-300">{l.lv}</td>
                {t.atkType > 0 && <td className="px-2 py-0.5 text-right text-gray-100">{fmt(l.atk)}</td>}
                <td className="px-2 py-0.5 text-right text-gray-100">{fmt(l.hp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
