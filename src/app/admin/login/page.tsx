'use client'

// ====================================================
// Admin Login Page - หน้า Login สำหรับ Admin
// ====================================================

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { login, loginWithGithubToken } from '@/lib/adminApi'

export default function AdminLoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  // ทางสำรองเมื่อ Worker ใช้ไม่ได้ (หมดโควต้าฟรีรายวัน): ล็อกอินด้วย GitHub token ของแอดมิน
  const [ghOpen, setGhOpen] = useState(false)
  const [ghToken, setGhToken] = useState('')
  const [ghError, setGhError] = useState('')
  const [ghLoading, setGhLoading] = useState(false)

  async function handleGithub(e: React.FormEvent) {
    e.preventDefault()
    setGhError('')
    setGhLoading(true)
    const r = await loginWithGithubToken(ghToken)
    setGhLoading(false)
    if (r.ok) router.push('/admin')
    else setGhError(r.error ?? 'เข้าสู่ระบบไม่สำเร็จ')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      // ล็อกอินผ่าน Cloudflare Worker (รหัสผ่านเก็บเป็น Worker Secret ไม่อยู่ในเว็บ)
      const result = await login(username, password)

      if (!result.ok) {
        setError(result.error ?? 'Username หรือรหัสผ่านไม่ถูกต้อง')
      } else {
        router.push('/admin')
      }
    } catch {
      setError('เกิดข้อผิดพลาด กรุณาลองใหม่')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Card */}
        <div className="card-glass p-8">
          {/* Icon & Title */}
          <div className="text-center mb-8">
            <div className="text-5xl mb-3">🔐</div>
            <h1 className="text-2xl font-black text-white">Admin Login</h1>
            <p className="text-gray-400 text-sm mt-1">เฉพาะผู้ดูแลระบบเท่านั้น</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
                placeholder="กรอก username"
                required
                autoComplete="username"
                maxLength={50}
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                รหัสผ่าน
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
                placeholder="กรอกรหัสผ่าน"
                required
                autoComplete="current-password"
                maxLength={100}
              />
            </div>

            {/* Error message */}
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
                ⚠️ {error}
                {/Worker/.test(error) && !ghOpen && (
                  <button type="button" onClick={() => setGhOpen(true)} className="mt-1.5 block text-left text-amber-300 underline underline-offset-2 hover:text-amber-200">
                    เข้าด้วย GitHub token แทน (ไม่ผ่าน Worker)
                  </button>
                )}
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-500 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              {isLoading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          {/* ── ทางสำรอง: GitHub token (ไม่ผ่าน Worker) ── */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <button type="button" onClick={() => setGhOpen(o => !o)} aria-expanded={ghOpen}
              className="flex w-full items-center justify-between text-sm text-gray-300 hover:text-white">
              <span>🔑 เข้าด้วย GitHub token (ใช้ได้แม้ Worker หมดโควต้า)</span>
              <span className="text-gray-500">{ghOpen ? '▲' : '▼'}</span>
            </button>
            {ghOpen && (
              <form onSubmit={handleGithub} className="mt-3 space-y-3">
                <input
                  type="password"
                  value={ghToken}
                  onChange={e => setGhToken(e.target.value)}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-colors font-mono text-sm"
                  placeholder="github_pat_…"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={300}
                />
                <p className="text-xs leading-relaxed text-gray-400">
                  Fine-grained token เฉพาะ repo ของเว็บนี้ · สิทธิ์ <b className="text-gray-200">Contents</b> และ <b className="text-gray-200">Actions</b>: Read and write ·
                  token เก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น (30 วัน หรือจนกด Logout) · หน้าสถิติใช้ไม่ได้ในโหมดนี้
                </p>
                {ghError && <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">⚠️ {ghError}</div>}
                <button type="submit" disabled={ghLoading}
                  className="w-full py-2.5 bg-amber-500/90 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold rounded-xl transition-colors">
                  {ghLoading ? 'กำลังตรวจ token...' : 'เข้าด้วย GitHub token'}
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-gray-600 text-xs mt-4">
          หน้านี้สำหรับผู้ดูแลระบบเท่านั้น
        </p>
      </div>
    </main>
  )
}
