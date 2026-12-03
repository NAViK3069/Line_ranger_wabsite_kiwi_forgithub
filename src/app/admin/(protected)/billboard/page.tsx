'use client'

// ====================================================
// /admin/billboard — เครื่องมือทำป้ายราคาแพ็คประจำเดือน (แอดมินเท่านั้น — layout ของ /admin เช็คล็อกอินให้)
//   ทำงานในเครื่องทั้งหมด ไม่ส่งรูปขึ้นเว็บ
// ====================================================

import BillboardStudio from './BillboardStudio'

export default function AdminBillboardPage() {
  return <BillboardStudio />
}
