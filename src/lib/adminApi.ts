// ====================================================
// Admin API (ฝั่ง browser) — แทน /api/admin/* เดิมที่เคยรันบนเซิร์ฟเวอร์ Next.js
//
// เว็บเป็น static site จึงไม่มีฐานข้อมูล ข้อมูลที่แอดมินแก้อยู่ใน content/*.json ใน repo
//   อ่าน  → Worker /api/admin/file   (อ่านไฟล์ล่าสุดจาก GitHub — ไม่ใช่ของที่ deploy ไว้ ซึ่งอาจยังเก่า)
//   เขียน → Worker /api/admin/commit (commit ขึ้น GitHub → Actions build เว็บใหม่ภายใน ~2–5 นาที)
//
// adminFetch('/api/admin/...') คืน Response หน้าตาเดียวกับ route เดิม หน้าแอดมินจึงแทบไม่ต้องแก้
//
// ทางสำรองไม่ผ่าน Worker (Worker หมดโควต้าฟรีรายวัน = ล็อกอินไม่ได้ทั้งระบบ):
//   ล็อกอินด้วย GitHub token ของแอดมินเอง (fine-grained · repo นี้ · Contents + Actions อ่าน/เขียน)
//   → อ่าน/commit/ดู run/สั่ง workflow คุยกับ api.github.com ตรงจากเบราว์เซอร์ (GitHub API เปิด CORS)
//   token อยู่ใน localStorage ของเครื่องนั้นเท่านั้น · ตรวจไฟล์ที่เขียนได้ด้วยกฎเดียวกับ Worker
//   ใช้ไม่ได้: หน้าสถิติ (ต้องใช้ Cloudflare token ที่อยู่ใน Worker)
// ====================================================

import { WORKER_URL, apiFetch, lericoProxy } from './staticApi'
import { cleanUnitName } from './unitName'

const TOKEN_KEY = 'lr:admin_token'

interface Session { token: string; exp: number; username: string; kind?: 'worker' | 'github' }

/** ล็อกอินแบบ GitHub token (ไม่ผ่าน Worker) อยู่ไหม */
export const isGithubSession = () => getSession()?.kind === 'github'

export function getSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as Session | null
    return s && s.exp * 1000 > Date.now() ? s : null
  } catch {
    return null
  }
}

export function logout() {
  try { localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ }
}

export async function login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
  if (!WORKER_URL) return { ok: false, error: 'ยังไม่ได้ตั้งค่า NEXT_PUBLIC_WORKER_URL' }
  try {
    const res = await fetch(`${WORKER_URL}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    const data = await res.json() as Partial<Session> & { error?: string }
    if (!res.ok || !data.token) return { ok: false, error: data.error ?? `เข้าสู่ระบบไม่สำเร็จ (${res.status})` }
    localStorage.setItem(TOKEN_KEY, JSON.stringify({ token: data.token, exp: data.exp, username: data.username, kind: 'worker' }))
    return { ok: true }
  } catch {
    return { ok: false, error: 'เชื่อมต่อ Worker ไม่ได้' }
  }
}

// ── GitHub ตรง (ไม่ผ่าน Worker) ──────────────────────────
const GH_API = 'https://api.github.com'
const GH_REPO = 'NAViK3069/Line_ranger_wabsite_kiwi_forgithub'
const GH_BRANCH = 'main'
const GH_TTL_SEC = 30 * 86400
// กฎเดียวกับ Worker (isWritable / READABLE)
const JSON_PATH = /^content\/[\w-][\w.-]*\.json$/
const IMAGE_PATH = /^public\/content-images\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(png|jpe?g|webp|gif)$/
const isWritable = (p: unknown): p is string =>
  typeof p === 'string' && p.length <= 200 && !p.includes('..') && (JSON_PATH.test(p) || IMAGE_PATH.test(p))

function gh(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${GH_API}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  })
}
async function ghJson<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await gh(token, path, init)
  if (!res.ok) {
    const msg = ((await res.json().catch(() => ({}))) as { message?: string }).message
    throw Object.assign(new Error(`GitHub ${res.status}${msg ? `: ${msg}` : ''}`), { status: res.status })
  }
  return res.json() as Promise<T>
}

/** ล็อกอินด้วย GitHub token — ต้องมีสิทธิ์เขียน repo นี้ */
export async function loginWithGithubToken(token: string): Promise<{ ok: boolean; error?: string }> {
  token = token.trim()
  if (!/^(github_pat_|ghp_)[\w]{20,}$/.test(token)) return { ok: false, error: 'รูปแบบ token ไม่ถูกต้อง (ขึ้นต้นด้วย github_pat_ หรือ ghp_)' }
  try {
    const repo = await gh(token, `/repos/${GH_REPO}`)
    if (repo.status === 401) return { ok: false, error: 'token ไม่ถูกต้องหรือหมดอายุแล้ว' }
    if (!repo.ok) return { ok: false, error: `token นี้เข้า repo ไม่ได้ (${repo.status})` }
    const r = (await repo.json()) as { permissions?: { push?: boolean } }
    if (!r.permissions?.push) return { ok: false, error: 'token นี้ไม่มีสิทธิ์เขียน repo (ต้องให้ Contents: Read and write)' }
    // fine-grained token อ่าน /user ไม่ได้เสมอไป — ไม่ได้ก็ใช้ชื่อกลางๆ
    const user = await gh(token, '/user').then(x => (x.ok ? x.json() as Promise<{ login?: string }> : {})).catch(() => ({})) as { login?: string }
    const s: Session = { token, exp: Math.floor(Date.now() / 1000) + GH_TTL_SEC, username: user.login ?? 'GitHub', kind: 'github' }
    localStorage.setItem(TOKEN_KEY, JSON.stringify(s))
    return { ok: true }
  } catch {
    return { ok: false, error: 'เชื่อมต่อ GitHub ไม่ได้' }
  }
}

const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** endpoint เดียวกับ Worker (/api/admin/*) แต่ทำด้วย GitHub API ตรง — รูปแบบผลลัพธ์เหมือนกันทุกอย่าง */
async function githubAdmin(s: Session, path: string, init: RequestInit): Promise<Response> {
  const url = new URL(path, 'http://x')
  const route = url.pathname.slice('/api/admin'.length)
  const method = (init.method ?? 'GET').toUpperCase()
  const body = typeof init.body === 'string' && init.body ? JSON.parse(init.body) as Record<string, unknown> : {}
  const t = s.token
  try {
    if (route === '/me') {
      const res = await gh(t, `/repos/${GH_REPO}`)
      return res.ok ? out({ username: s.username }) : out({ error: 'Unauthorized' }, 401)
    }
    if (route === '/file' && method === 'GET') {
      const p = url.searchParams.get('path') ?? ''
      if (!JSON_PATH.test(p)) return out({ error: 'Path not allowed' }, 403)
      const res = await gh(t, `/repos/${GH_REPO}/contents/${p}?ref=${GH_BRANCH}`, { headers: { Accept: 'application/vnd.github.raw+json' } })
      if (res.status === 404) return out({ error: 'Not found' }, 404)
      if (!res.ok) return out({ error: `GitHub ${res.status}` }, res.status === 401 ? 401 : 502)
      return new Response(await res.text(), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    if (route === '/commit' && method === 'POST') {
      const files = body.files as { path?: unknown; content?: unknown; delete?: unknown }[] | undefined
      if (!Array.isArray(files) || files.length === 0 || files.length > 30) return out({ error: 'files: 1–30 ไฟล์' }, 400)
      for (const f of files) {
        if (!isWritable(f?.path)) return out({ error: `แก้ไฟล์นี้ไม่ได้: ${String(f?.path ?? '').slice(0, 100)}` }, 403)
        if (f.delete !== true && typeof f.content !== 'string') return out({ error: `${f.path}: ไม่มีเนื้อหา` }, 400)
      }
      const msg = (typeof body.message === 'string' && body.message.trim() ? body.message : 'admin: update content').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').slice(0, 300)
      // commit หลายไฟล์ในครั้งเดียว: blob → tree → commit → เลื่อน branch (เหมือน commitFiles ใน Worker)
      const ref = await ghJson<{ object: { sha: string } }>(t, `/repos/${GH_REPO}/git/ref/heads/${GH_BRANCH}`)
      const head = await ghJson<{ tree: { sha: string } }>(t, `/repos/${GH_REPO}/git/commits/${ref.object.sha}`)
      const tree = await Promise.all(files.map(async f => {
        const path = f.path as string
        if (f.delete === true) return { path, mode: '100644', type: 'blob', sha: null }
        const blob = await ghJson<{ sha: string }>(t, `/repos/${GH_REPO}/git/blobs`, {
          method: 'POST', body: JSON.stringify({ content: f.content, encoding: JSON_PATH.test(path) ? 'utf-8' : 'base64' }),
        })
        return { path, mode: '100644', type: 'blob', sha: blob.sha }
      }))
      const newTree = await ghJson<{ sha: string }>(t, `/repos/${GH_REPO}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) })
      const commit = await ghJson<{ sha: string; html_url: string }>(t, `/repos/${GH_REPO}/git/commits`, {
        method: 'POST', body: JSON.stringify({ message: `${msg}\n\nvia admin panel (${s.username}, GitHub token)`, tree: newTree.sha, parents: [ref.object.sha] }),
      })
      await ghJson(t, `/repos/${GH_REPO}/git/refs/heads/${GH_BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) })
      return out({ ok: true, sha: commit.sha, url: commit.html_url })
    }
    if (route === '/dispatch' && method === 'POST') {
      if (body.workflow !== 'data.yml' && body.workflow !== 'deploy.yml') return out({ error: 'Unknown workflow' }, 400)
      const res = await gh(t, `/repos/${GH_REPO}/actions/workflows/${body.workflow}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: GH_BRANCH }) })
      return res.ok ? out({ ok: true }) : out({ error: `GitHub ${res.status}` }, res.status === 401 ? 401 : 502)
    }
    if (route === '/runs' && method === 'GET') {
      const int = (v: string | null, d: number, lo: number, hi: number) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : d }
      const page = int(url.searchParams.get('page'), 1, 1, 100)
      const perPage = int(url.searchParams.get('per_page'), 6, 1, 50)
      const wf = url.searchParams.get('workflow') ?? ''
      const base = ['data.yml', 'deploy.yml'].includes(wf) ? `/actions/workflows/${wf}/runs` : '/actions/runs'
      const d = await ghJson<{ total_count: number; workflow_runs: Record<string, unknown>[] }>(t, `/repos/${GH_REPO}${base}?per_page=${perPage}&page=${page}`)
      const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '')
      return out({
        total: d.total_count, page, perPage,
        runs: d.workflow_runs.map(r => ({
          id: r.id, name: r.name, status: r.status, conclusion: r.conclusion, event: r.event,
          createdAt: r.created_at, updatedAt: r.updated_at, startedAt: r.run_started_at, url: r.html_url,
          workflow: str(r.path).split('/').pop() ?? '', title: str(r.display_title),
          runNumber: r.run_number, attempt: r.run_attempt, sha: str(r.head_sha).slice(0, 7),
          actor: str((r.actor as { login?: unknown } | null)?.login, 60),
        })),
      })
    }
    if (route === '/run-jobs' && method === 'GET') {
      const id = url.searchParams.get('id') ?? ''
      if (!/^\d{1,20}$/.test(id)) return out({ error: 'Invalid run id' }, 400)
      const d = await ghJson<{ jobs: Record<string, unknown>[] }>(t, `/repos/${GH_REPO}/actions/runs/${id}/jobs?per_page=20`)
      return out({
        jobs: d.jobs.map(j => ({
          name: j.name, status: j.status, conclusion: j.conclusion, startedAt: j.started_at, completedAt: j.completed_at, url: j.html_url,
          steps: ((j.steps as Record<string, unknown>[] | undefined) ?? []).map(x => ({
            name: x.name, status: x.status, conclusion: x.conclusion, number: x.number, startedAt: x.started_at, completedAt: x.completed_at,
          })),
        })),
      })
    }
    if (route === '/analytics') return out({ error: 'หน้าสถิติต้องล็อกอินผ่าน Worker (ใช้ Cloudflare token ใน Worker)' }, 503)
    return out({ error: 'Not found' }, 404)
  } catch (e) {
    const status = (e as { status?: number }).status
    return out({ error: e instanceof Error ? e.message : 'GitHub error' }, status === 401 ? 401 : 502)
  }
}

async function worker(path: string, init: RequestInit = {}): Promise<Response> {
  const s = getSession()
  if (s?.kind === 'github') {
    const res = await githubAdmin(s, path, init)
    if (res.status === 401) {
      logout()
      if (typeof window !== 'undefined' && !location.pathname.startsWith('/admin/login')) location.href = '/admin/login'
    }
    return res
  }
  const res = await fetch(`${WORKER_URL}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(s ? { Authorization: `Bearer ${s.token}` } : {}),
    },
  })
  if (res.status === 401) {
    logout()
    if (typeof window !== 'undefined' && !location.pathname.startsWith('/admin/login')) location.href = '/admin/login'
  }
  return res
}

/** เช็ค token กับ Worker จริง (ใช้ตอนเปิดหน้าแอดมิน) */
export async function verifySession(): Promise<boolean> {
  if (!getSession()) return false
  try { return (await worker('/api/admin/me')).ok } catch { return false }
}

export interface WorkflowRun {
  name: string; status: string; conclusion: string | null; event: string; createdAt: string; updatedAt: string; url: string
  // ↓ มีเมื่อ Worker เป็นเวอร์ชันใหม่ (deploy หลัง 2026-11-21) — เวอร์ชันเก่าไม่มี หน้าแอดมินต้องรับได้ทั้งสองแบบ
  id?: number; startedAt?: string; workflow?: string; title?: string; runNumber?: number; attempt?: number; sha?: string; actor?: string
}
export async function getRuns(): Promise<WorkflowRun[]> {
  const res = await worker('/api/admin/runs')
  if (!res.ok) return []
  return ((await res.json()) as { runs: WorkflowRun[] }).runs
}

/** ประวัติ workflow ทีละหน้า (workflow = กรองเฉพาะไฟล์นั้น เช่น data.yml) */
export async function getRunsPage(opts: { page?: number; perPage?: number; workflow?: string } = {}): Promise<{ runs: WorkflowRun[]; total: number | null }> {
  const q = new URLSearchParams({ page: String(opts.page ?? 1), per_page: String(opts.perPage ?? 30) })
  if (opts.workflow) q.set('workflow', opts.workflow)
  const res = await worker(`/api/admin/runs?${q}`)
  if (!res.ok) throw new Error(`โหลดประวัติไม่สำเร็จ (${res.status})`)
  const d = (await res.json()) as { runs: WorkflowRun[]; total?: number }
  return { runs: d.runs, total: typeof d.total === 'number' ? d.total : null }
}

export interface RunStep { name: string; status: string; conclusion: string | null; number: number; startedAt: string | null; completedAt: string | null }
export interface RunJob { name: string; status: string; conclusion: string | null; startedAt: string | null; completedAt: string | null; url: string; steps: RunStep[] }
/** ขั้นตอนของรอบนั้น — null = Worker เวอร์ชันเก่ายังไม่มี endpoint นี้ / อ่านไม่ได้ */
export async function getRunJobs(id: number): Promise<RunJob[] | null> {
  const res = await worker(`/api/admin/run-jobs?id=${encodeURIComponent(String(id))}`)
  if (!res.ok) return null
  return ((await res.json()) as { jobs: RunJob[] }).jobs
}

export async function dispatchWorkflow(workflow: 'data.yml' | 'deploy.yml'): Promise<{ ok: boolean; error?: string }> {
  const res = await worker('/api/admin/dispatch', { method: 'POST', body: JSON.stringify({ workflow }) })
  return res.ok ? { ok: true } : { ok: false, error: ((await res.json()) as { error?: string }).error }
}

// ── content store ────────────────────────────────────

type Row = Record<string, unknown> & { id: string }

async function readContent<T>(name: string): Promise<T> {
  const res = await worker(`/api/admin/file?path=${encodeURIComponent(`content/${name}.json`)}`)
  if (!res.ok) throw new Error(`อ่าน content/${name}.json ไม่ได้ (${res.status})`)
  return res.json() as Promise<T>
}

interface PendingFile { path: string; content: string; encoding?: 'utf-8' | 'base64' }

async function commit(message: string, files: PendingFile[]): Promise<void> {
  const res = await worker('/api/admin/commit', { method: 'POST', body: JSON.stringify({ message, files }) })
  if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error ?? `บันทึกไม่สำเร็จ (${res.status})`)
  try { window.dispatchEvent(new CustomEvent('lr:admin-committed')) } catch { /* SSR */ }
}

const contentFile = (name: string, data: unknown): PendingFile =>
  ({ path: `content/${name}.json`, content: JSON.stringify(data, null, 2) + '\n' })

/** รูป base64 → ไฟล์ใน public/content-images/<dir>/<id>.<ext> (แทนการอัปขึ้น Cloudinary) */
function imageFile(dataUri: string | null | undefined, dir: string, id: string): { url: string; file: PendingFile } | null {
  const m = typeof dataUri === 'string' ? dataUri.match(/^data:image\/(png|jpe?g|webp|gif);base64,([\s\S]+)$/) : null
  if (!m) return null
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1]
  // ใส่เวลาในชื่อไฟล์ — รูปเก่าถูก cache ไว้ 1 ปี ถ้าชื่อซ้ำเบราว์เซอร์จะโชว์รูปเดิม
  const name = `${id}-${Date.now().toString(36)}.${ext}`
  return { url: `/content-images/${dir}/${name}`, file: { path: `public/content-images/${dir}/${name}`, content: m[2], encoding: 'base64' } }
}

function cuid(): string {
  const rnd = crypto.getRandomValues(new Uint8Array(8))
  return 'c' + Date.now().toString(36) + Array.from(rnd, b => b.toString(36).padStart(2, '0')).join('').slice(0, 12)
}

const now = () => new Date().toISOString()
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// ── gacha pools (ranger + gear ใช้ตรรกะเดียวกัน) ────────────

interface PoolKind {
  file: 'gacha-pools' | 'gacha-gear-pools'
  imgDir: string
  label: string
  items: string
  guaranteed: string
  extraFlags: string[]
  extraFields: string[]
  countKey: string
}
const RANGER: PoolKind = {
  file: 'gacha-pools', imgDir: 'pools', label: 'ตู้กาชา', items: 'rangers', guaranteed: 'guaranteedRangers',
  extraFlags: ['isFrog'], extraFields: [], countKey: 'rangersCount',
}
const GEAR: PoolKind = {
  file: 'gacha-gear-pools', imgDir: 'gear-pools', label: 'ตู้กาชาเกียร์', items: 'gears', guaranteed: 'guaranteedGears',
  extraFlags: ['isChristmas'], extraFields: ['christmasTierRates'], countKey: 'gearsCount',
}

const sortPools = (rows: Row[]) =>
  [...rows].sort((a, b) => (Number(a.sortOrder) - Number(b.sortOrder)) || String(b.createdAt).localeCompare(String(a.createdAt)))

function poolFields(k: PoolKind, body: Record<string, unknown>) {
  const out: Record<string, unknown> = {
    name: String(body.name ?? '').trim(),
    [k.items]: body[k.items] ?? [],
    [k.guaranteed]: body[k.guaranteed] ?? [],
    isActive: body.isActive ?? true,
    isNew: body.isNew ?? false,
    isEvent: body.isEvent ?? false,
    isTest: body.isTest ?? false,
  }
  for (const f of k.extraFlags) out[f] = body[f] ?? false
  for (const f of k.extraFields) out[f] = body[f] ?? {}
  return out
}

async function poolsApi(k: PoolKind, rest: string[], method: string, body: Record<string, unknown>): Promise<Response> {
  const rows = await readContent<Row[]>(k.file)

  if (rest[0] === 'reorder' && method === 'POST') {
    const ids = body.ids as string[]
    if (!Array.isArray(ids)) return json({ error: 'ids must be array' }, 400)
    ids.forEach((id, i) => { const r = rows.find(x => x.id === id); if (r) r.sortOrder = i })
    await commit(`admin: reorder ${k.file}`, [contentFile(k.file, sortPools(rows))])
    return json({ ok: true })
  }

  const id = rest[0]
  if (!id) {
    if (method === 'GET') {
      return json({
        pools: sortPools(rows).map(p => ({
          id: p.id, name: p.name, isActive: p.isActive, isNew: p.isNew, isEvent: p.isEvent, isTest: p.isTest,
          ...Object.fromEntries(k.extraFlags.map(f => [f, p[f]])),
          [k.countKey]: Array.isArray(p[k.items]) ? (p[k.items] as unknown[]).length : 0,
          imageUrl: p.imageUrl ?? null, createdAt: p.createdAt, updatedAt: p.updatedAt,
        })),
      })
    }
    if (method === 'POST') {
      if (!String(body.name ?? '').trim()) return json({ error: `กรุณาใส่ชื่อ${k.label}` }, 400)
      const newId = cuid()
      const img = imageFile(body.imageUrl as string, k.imgDir, newId)
      for (const r of rows) r.sortOrder = Number(r.sortOrder ?? 0) + 1
      const row: Row = {
        id: newId, ...poolFields(k, body), imageUrl: img?.url ?? (body.imageUrl as string) ?? null,
        sortOrder: 0, createdAt: now(), updatedAt: now(),
        ...(k === RANGER ? { description: null, startDate: null, endDate: null } : {}),
      }
      rows.unshift(row)
      await commit(`admin: add ${k.label} "${row.name}"`, [contentFile(k.file, sortPools(rows)), ...(img ? [img.file] : [])])
      return json({ pool: { id: row.id, name: row.name, isActive: row.isActive } }, 201)
    }
    return json({ error: 'Method not allowed' }, 405)
  }

  const row = rows.find(r => r.id === id)
  if (!row) return json({ error: `ไม่พบ${k.label}` }, 404)

  if (method === 'GET') return json(row)

  // สำเนาตู้ — ข้อมูลเหมือนเดิมทุกอย่าง แต่ได้ id ใหม่ ชื่อต่อท้าย "(สำเนา)" และเริ่มแบบปิดไว้ (แอดมินกดเปิดเอง)
  // วางต่อจากตู้ต้นฉบับในลำดับ · รูป banner ใช้ไฟล์เดิมร่วมกัน (อัปรูปใหม่ให้ตู้สำเนาเมื่อไหร่ จะได้ไฟล์ชื่อ id ใหม่ของมันเอง)
  if (rest[1] === 'duplicate' && method === 'POST') {
    const copy: Row = {
      ...structuredClone(row),
      id: cuid(), name: `${String(row.name ?? '').trim()} (สำเนา)`, isActive: false,
      createdAt: now(), updatedAt: now(),
    }
    const ordered = sortPools(rows)
    ordered.splice(ordered.findIndex(r => r.id === id) + 1, 0, copy)
    ordered.forEach((r, i) => { r.sortOrder = i })
    await commit(`admin: duplicate ${k.label} "${row.name}"`, [contentFile(k.file, ordered)])
    return json({ pool: { id: copy.id, name: copy.name, isActive: false } }, 201)
  }

  if (method === 'PUT') {
    if (!String(body.name ?? '').trim()) return json({ error: `กรุณาใส่ชื่อ${k.label}` }, 400)
    const img = imageFile(body.imageUrl as string, k.imgDir, id)
    Object.assign(row, poolFields(k, body), {
      // ไม่ส่ง isActive มา = คงสถานะเปิด/ปิดเดิม (แก้ไขตู้ที่ปิดอยู่แล้วกดบันทึก ตู้ต้องยังปิดอยู่)
      isActive: typeof body.isActive === 'boolean' ? body.isActive : row.isActive,
      imageUrl: img?.url ?? (body.imageUrl as string) ?? null, updatedAt: now(),
    })
    await commit(`admin: update ${k.label} "${row.name}"`, [contentFile(k.file, rows), ...(img ? [img.file] : [])])
    return json({ pool: { id: row.id, name: row.name, isActive: row.isActive } })
  }

  if (method === 'PATCH') {
    const changed: Record<string, boolean> = {}
    for (const key of ['isActive', 'isNew', 'isEvent', 'isTest']) if (typeof body[key] === 'boolean') changed[key] = body[key] as boolean
    if (!Object.keys(changed).length) return json({ error: 'ไม่มีฟิลด์ที่อัปเดตได้' }, 400)
    Object.assign(row, changed, { updatedAt: now() })
    // ใส่ชื่อชนิดตู้ (k.label) ไว้ด้วย — หน้าแรกแอดมินใช้แยกว่าเป็น Gacha เรนเจอร์หรือเกียร์
    await commit(`admin: toggle ${k.label} ${Object.keys(changed).join(',')} on "${row.name}"`, [contentFile(k.file, rows)])
    return json({ pool: { id: row.id, isActive: row.isActive, isNew: row.isNew, isEvent: row.isEvent, isTest: row.isTest } })
  }

  if (method === 'DELETE') {
    await commit(`admin: delete ${k.label} "${row.name}"`, [contentFile(k.file, rows.filter(r => r.id !== id))])
    return json({ ok: true })
  }

  return json({ error: 'Method not allowed' }, 405)
}

// ── site profile / top40 ──────────────────────────────

async function siteProfileApi(method: string, body: Record<string, unknown>): Promise<Response> {
  const cur = (await readContent<Record<string, unknown> | null>('site-profile')) ?? { id: 'main' }
  if (method === 'GET') return json(cur)
  if (method === 'PUT') {
    const img = imageFile(body.profileImage as string, '', 'profile')
    const next = {
      ...cur, id: 'main',
      displayName: body.displayName ?? '', email: body.email ?? '', facebookName: body.facebookName ?? '',
      facebookUrl: body.facebookUrl ?? '', description: body.description ?? '', announcement: body.announcement ?? '',
      profileImage: img ? img.url.replace('/content-images//', '/content-images/') : (body.profileImage ?? null),
      links: body.links ?? [], updatedAt: now(),
    }
    const files = [contentFile('site-profile', next)]
    if (img) files.push({ ...img.file, path: img.file.path.replace('content-images//', 'content-images/') })
    await commit('admin: update About page', files)
    return json(next)
  }
  return json({ error: 'Method not allowed' }, 405)
}

async function top40Api(method: string, body: Record<string, unknown>): Promise<Response> {
  const cur = (await readContent<Record<string, unknown> | null>('top40-legend')) ?? { id: 'main', entries: [] }
  if (method === 'GET') return json(cur)
  if (method === 'PUT') {
    const next = { ...cur, id: 'main', entries: body.entries ?? [], updatedAt: now() }
    await commit('admin: update Top 40 Legend', [contentFile('top40-legend', next)])
    return json(next)
  }
  return json({ error: 'Method not allowed' }, 405)
}

// ── Tier List ค่าเริ่มต้น (หน้า /custom-tierlist) ──────────
// เก็บแค่แถว (ชื่อ/สี/เรนเจอร์ในแถว) + ชื่อตาราง — คลังด้านล่างของผู้ใช้มาจาก Meta PVP เสมอ

async function tierlistApi(method: string, body: Record<string, unknown>): Promise<Response> {
  const empty = { id: 'main', title: 'Line Rangers Tier List', tiers: [], updatedAt: null }
  const cur = await readContent<Record<string, unknown>>('tierlist').catch(() => empty)
  if (method === 'GET') return json(cur)
  if (method === 'PUT') {
    const tiers = (Array.isArray(body.tiers) ? body.tiers : []).map(t => {
      const r = (t ?? {}) as Record<string, unknown>
      return {
        label: String(r.label ?? '').slice(0, 40),
        bg: String(r.bg ?? '#ff7f7f'),
        fg: String(r.fg ?? '#1a1a1a'),
        items: (Array.isArray(r.items) ? r.items : []).filter((x): x is string => typeof x === 'string' && /^[\w-]{1,80}$/.test(x)),
      }
    })
    const next = { id: 'main', title: String(body.title ?? '').slice(0, 60) || empty.title, tiers, updatedAt: now() }
    await commit('admin: update default Tier List', [contentFile('tierlist', next)])
    return json(next)
  }
  return json({ error: 'Method not allowed' }, 405)
}

// ── Top 40 Legend จาก lerico สดๆ (ย้ายมาจาก /api/admin/top40-legend/fresh) ──

async function top40Fresh(): Promise<Response> {
  const [rankRes, namesRes] = await Promise.all([
    fetch(lericoProxy('https://rangers.lerico.net/api/v2/pvp/league/rank/LEGEND'), { cache: 'no-store' }),
    // ชื่อเรนเจอร์จากข้อมูลเกมของเรา (ไฟล์ static รูปแบบ { "en:UNIT": {...} }) — อันดับ PvP ยังดึงจาก lerico
    apiFetch('/api/lerico/ranger-names'),
  ])
  if (!rankRes.ok) return json({ error: `lerico league rank failed: ${rankRes.status}` }, 502)
  type Resp = {
    top100?: { rank: number; mid: string }[]
    playerInfo?: { mid: string; playerUnitTeamGroupMap?: { pvpteam?: Record<string, { unitCode: string }[]> } }[]
  }
  const rank = await rankRes.json() as Resp
  if (!rank.top100?.length || !rank.playerInfo?.length) return json({ error: 'lerico returned empty data' }, 502)

  const names = new Map<string, string>()
  if (namesRes.ok) {
    const raw = await namesRes.json() as Record<string, unknown>
    for (const [k, v] of Object.entries((raw['en:UNIT'] ?? raw) as Record<string, string>)) if (typeof v === 'string') names.set(k, cleanUnitName(v))
  }
  const info = new Map(rank.playerInfo.map(p => [p.mid, p]))
  const agg = new Map<string, { players: Set<string>; total: number; minRank: number }>()
  for (const e of rank.top100) {
    for (const units of Object.values(info.get(e.mid)?.playerUnitTeamGroupMap?.pvpteam ?? {})) {
      for (const u of units) {
        if (!u.unitCode) continue
        const c = agg.get(u.unitCode) ?? { players: new Set<string>(), total: 0, minRank: e.rank }
        c.players.add(e.mid); c.total++; c.minRank = Math.min(c.minRank, e.rank)
        agg.set(u.unitCode, c)
      }
    }
  }
  const rangers = [...agg.entries()].map(([id, v]) => ({
    id, name: names.get(`${id}_nm`) ?? names.get(id) ?? id,
    imageUrl: `https://rangers.lerico.net/res/${id}/${id}-thum.png`,
    count: v.players.size, totalCount: v.total, minRank: v.minRank,
  })).sort((a, b) => b.totalCount - a.totalCount || b.count - a.count || a.minRank - b.minRank).slice(0, 40)
  return json({ rangers, fetchedAt: Date.now(), totalPlayers: rank.top100.length, source: 'lerico-fresh' })
}

// ── router ───────────────────────────────────────────

// คำสั่งเขียน (POST/PUT/PATCH/DELETE) วิ่งทีละคำสั่งเสมอ
// ทุกคำสั่ง = อ่านไฟล์ล่าสุดจาก GitHub → แก้ → commit ถ้ายิงพร้อมกันสองคำสั่ง (เช่นกดปิดตู้ A แล้วตู้ B ทันที)
// ทั้งคู่จะอ่านไฟล์ชุดเดียวกัน แล้ว GitHub ปฏิเสธ commit ที่สอง (422 not a fast forward) — การเข้าคิวทำให้คำสั่งหลัง
// อ่านไฟล์ที่มีผลของคำสั่งก่อนแล้วเสมอ ไม่มีอะไรหาย
// คำสั่งอ่าน (GET) รอให้คิวเขียนที่ค้างอยู่เสร็จก่อนด้วย (ไม่เข้าคิว — อ่านพร้อมกันได้) จะได้ไม่เห็นข้อมูลก่อนบันทึก
let writeQueue: Promise<unknown> = Promise.resolve()

export function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  const run = writeQueue.then(() => route(input, init))
  if (method !== 'GET') writeQueue = run.catch(() => {})
  return run
}

/**
 * รูปที่แอดมินเพิ่งอัป (public/content-images/…) ยังไม่มีบนเว็บจนกว่า Deploy จะเสร็จ (~2–5 นาที)
 * ใส่เป็น onError ของ <img> ในหน้าแอดมิน → โหลดไม่ได้ก็ไปดึงไฟล์เดียวกันจาก GitHub ตรงๆ แทน (repo เป็น public)
 * ลองแค่ครั้งเดียว — ถ้า GitHub ก็ไม่มี (รูปถูกลบ/พาธผิด) จะไม่วนโหลดซ้ำ
 */
const RAW_BASE = 'https://raw.githubusercontent.com/NAViK3069/Line_ranger_wabsite_kiwi_forgithub/main/public'
export function pendingImageFallback(e: { currentTarget: HTMLImageElement }) {
  const img = e.currentTarget
  const path = new URL(img.src, location.href).pathname
  if (img.dataset.rawTried || !path.startsWith('/content-images/')) return
  img.dataset.rawTried = '1'
  img.src = RAW_BASE + path
}

/**
 * อ่านผลของ adminFetch — ไม่สำเร็จ (status ไม่ใช่ 2xx) = throw Error พร้อมข้อความจากระบบ
 * (adminFetch ไม่ throw เอง มันคืน Response ที่มี { error } — หน้าแอดมินต้องเช็คด้วยตัวนี้ทุกครั้งที่บันทึก)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readOk<T = any>(res: Response, fallback = 'บันทึกไม่สำเร็จ'): Promise<T> {
  const data = await res.json().catch(() => ({})) as T & { error?: string }
  if (!res.ok) throw new Error(data?.error ?? `${fallback} (${res.status})`)
  return data
}

async function route(input: string, init: RequestInit): Promise<Response> {
  const url = new URL(input, 'http://static.local')
  const method = (init.method ?? 'GET').toUpperCase()
  let body: Record<string, unknown> = {}
  if (typeof init.body === 'string' && init.body) { try { body = JSON.parse(init.body) } catch { /* ignore */ } }
  const p = url.pathname.replace(/^\/api\/admin\//, '').split('/').filter(Boolean).map(decodeURIComponent)

  try {
    if (p[0] === 'gacha' && p[1] === 'pools') return await poolsApi(RANGER, p.slice(2), method, body)
    if (p[0] === 'gacha' && p[1] === 'gear-pools') return await poolsApi(GEAR, p.slice(2), method, body)
    if (p[0] === 'site-profile') return await siteProfileApi(method, body)
    if (p[0] === 'top40') return await top40Api(method, body)
    if (p[0] === 'tierlist') return await tierlistApi(method, body)
    if (p[0] === 'top40-legend' && p[1] === 'fresh') return await top40Fresh()
    if (p[0] === 'gear-book') return await apiFetch('/api/gear-book')
    if (p[0] === 'ranger-book' && p[1] === 'sync' && method === 'POST') {
      const r = await dispatchWorkflow('data.yml')
      return r.ok
        ? json({ ok: true, message: 'สั่ง sync แล้ว — GitHub Actions จะดึงข้อมูลใหม่และ build เว็บ (ราว 10–20 นาที)', cached: 'n/a' })
        : json({ error: r.error ?? 'สั่ง sync ไม่สำเร็จ' }, 502)
    }
    if (p[0] === 'ranger-book') return await apiFetch('/api/ranger-book')
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด' }, 500)
  }
  return json({ error: `ไม่รองรับ ${method} ${url.pathname}` }, 404)
}
