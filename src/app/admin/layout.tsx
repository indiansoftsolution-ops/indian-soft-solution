'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  ChangeEvent,
  FormEvent,
} from 'react'
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Home,
  Images,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  User,
  Wrench,
  X,
  ShieldCheck,
  LoaderCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const DB_AUTH_KEY = 'iss_admin_db_auth_v1'
const LOCAL_AUTH_KEY = 'iss_admin_auth'
const PROFILE_META_KEY = 'iss_admin_profile_v1'
const SEEN_MESSAGES_AT_KEY = 'iss_admin_messages_seen_at_v1'
const BRAND_LOGO_CACHE_KEY = 'iss_company_logo_url_v1'

type DbCredsRow = {
  admin_email?: string | null
  admin_password?: string | null
  two_factor?: boolean | null
  admin_name?: string | null
  admin_avatar?: string | null
  avatar_url?: string | null
  [key: string]: unknown
}

type StoredProfileMeta = {
  name?: string
  avatar?: string
}

function buildCredentialToken(email: string, password: string): string {
  const raw = `${email.trim().toLowerCase()}::${password}`
  let hash = 0
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0
  }
  return `${raw.length}_${hash.toString(16)}`
}

function getSafeUrl(url?: string | null): string {
  const clean = (url || '').trim()
  if (!clean) return ''
  const lower = clean.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return ''
  }
  return clean
}

function readCachedCompanyLogo(): string {
  if (typeof window === 'undefined') return ''
  try {
    return getSafeUrl(localStorage.getItem(BRAND_LOGO_CACHE_KEY))
  } catch {
    return ''
  }
}

function writeCachedCompanyLogo(url: string) {
  if (typeof window === 'undefined') return
  try {
    const clean = getSafeUrl(url)
    if (clean) {
      localStorage.setItem(BRAND_LOGO_CACHE_KEY, clean)
    } else {
      localStorage.removeItem(BRAND_LOGO_CACHE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

function getInitials(name: string, email: string): string {
  const cleanName = name.trim()
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    }
    return cleanName.slice(0, 2).toUpperCase()
  }
  return (email.trim()[0] || 'A').toUpperCase()
}

function readStoredProfileMeta(): StoredProfileMeta {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(PROFILE_META_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as StoredProfileMeta
  } catch {
    return {}
  }
}

function writeStoredProfileMeta(meta: StoredProfileMeta) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(PROFILE_META_KEY, JSON.stringify(meta))
  } catch {
    // Ignore storage quota errors
  }
}

function readLastSeenMessagesAt(): number {
  if (typeof window === 'undefined') return 0
  const raw = localStorage.getItem(SEEN_MESSAGES_AT_KEY)
  const parsed = raw ? Number(raw) : 0
  return Number.isFinite(parsed) ? parsed : 0
}

function markMessagesSeenNow() {
  if (typeof window === 'undefined') return
  localStorage.setItem(SEEN_MESSAGES_AT_KEY, String(Date.now()))
  window.dispatchEvent(new Event('iss-messages-seen-changed'))
}

const handleLogout = () => {
  if (typeof window === 'undefined') return
  localStorage.removeItem(LOCAL_AUTH_KEY)
  localStorage.removeItem(DB_AUTH_KEY)
  sessionStorage.removeItem(DB_AUTH_KEY)
  window.dispatchEvent(new Event('iss-admin-auth-changed'))
  window.location.href = '/admin/login'
}

const menuItems = [
  {
    label: 'Dashboard',
    href: '/admin/dashboard',
    icon: Home,
    keywords: ['home', 'overview', 'stats', 'main page'],
  },
  {
    label: 'Our Projects',
    href: '/admin/projects',
    icon: FolderKanban,
    badge: '3',
    arrow: true,
    keywords: ['project', 'client projects', 'work', 'page'],
  },
  {
    label: 'Blog Management',
    href: '/admin/blogs',
    icon: FileText,
    arrow: true,
    keywords: ['blog', 'blogs', 'article', 'posts', 'page'],
  },
  {
    label: 'Testimonials',
    href: '/admin/testimonials',
    icon: MessageSquare,
    arrow: true,
    keywords: ['review', 'reviews', 'client feedback', 'page'],
  },
  {
    label: 'Contact Messages',
    href: '/admin/messages',
    icon: Mail,
    badge: '12',
    keywords: ['contact', 'inquiry', 'inquiries', 'inbox', 'page'],
  },
  {
    label: 'Services',
    href: '/admin/services',
    icon: Wrench,
    badge: '5',
    keywords: ['service', 'services', 'solutions', 'offerings', 'page'],
  },
  {
    label: 'Portfolio',
    href: '/admin/portfolio',
    icon: BriefcaseBusiness,
    arrow: true,
    keywords: ['portfolio', 'showcase', 'case study', 'page'],
  },
  {
    label: 'Page Sliders',
    href: '/admin/sliders',
    icon: Images,
    arrow: true,
    keywords: ['slider', 'sliders', 'banner', 'banners', 'hero', 'page'],
  },
  {
    label: 'Appearance',
    href: '/admin/appearance',
    icon: Sparkles,
    arrow: true,
    keywords: ['logo', 'theme', 'branding', 'colors', 'page'],
  },
  {
    label: 'Settings',
    href: '/admin/settings',
    icon: Settings,
    arrow: true,
    keywords: ['setting', 'config', 'site settings', 'security', 'page'],
  },
  {
    label: 'SEO Tools',
    href: '/admin/seo',
    icon: Search,
    keywords: ['seo', 'meta', 'keywords', 'search', 'page'],
  },
  {
    label: 'Analytics',
    href: '/admin/analytics',
    icon: BarChart3,
    keywords: ['traffic', 'visitors', 'reports', 'chart', 'page'],
  },
]

function AuthLoadingScreen({
  companyLogoUrl,
}: {
  companyLogoUrl: string
}) {
  const [logoImgFailed, setLogoImgFailed] = useState(false)

  useEffect(() => {
    setLogoImgFailed(false)
  }, [companyLogoUrl])

  const cleanLogoUrl = getSafeUrl(companyLogoUrl)
  const showCustomLogo = Boolean(cleanLogoUrl) && !logoImgFailed

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f6f7fb] px-4 py-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(162,15,39,0.09),transparent_32%),radial-gradient(circle_at_85%_85%,rgba(245,158,11,0.10),transparent_30%)]" />
      <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-[#a20f27]/[0.035] blur-3xl" />
      <div className="absolute -right-24 bottom-1/4 h-72 w-72 rounded-full bg-amber-400/[0.07] blur-3xl" />

      <section className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white bg-white p-7 shadow-[0_24px_80px_rgba(35,20,35,0.10)] sm:p-9">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5 flex h-20 min-w-[84px] max-w-[180px] items-center justify-center rounded-2xl border border-[#efe2dc] bg-white px-4 shadow-md shadow-[#a20f27]/10">
            {showCustomLogo ? (
              <img
                src={cleanLogoUrl}
                alt="Indian Soft Solution Logo"
                onError={() => setLogoImgFailed(true)}
                className="max-h-12 w-auto max-w-[148px] object-contain"
              />
            ) : (
              <span className="text-2xl font-black italic tracking-tighter text-[#8b0010]">
                ISS
              </span>
            )}
            <span className="absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-white bg-amber-400 text-[#5a1020] shadow-xs">
              <ShieldCheck size={14} strokeWidth={2.8} />
            </span>
          </div>
          <p className="text-lg font-extrabold tracking-tight text-slate-900">
            Indian Soft Solution
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Admin Control Panel
          </p>

          <div className="mt-8 flex h-14 w-14 items-center justify-center rounded-full bg-[#a20f27]/[0.07]">
            <LoaderCircle
              className="animate-spin text-[#a20f27]"
              size={29}
              strokeWidth={2.4}
            />
          </div>
          <h1 className="mt-5 text-base font-bold text-slate-800">
            Securing your dashboard
          </h1>
          <p className="mt-2 max-w-[270px] text-xs leading-5 text-slate-500">
            Please wait while we securely verify your administrator session.
          </p>

          <div className="mt-7 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-2/5 animate-[loadingbar_1.5s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#a20f27] to-amber-400" />
          </div>
          <div className="mt-3 flex w-full items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            Checking authentication
          </div>
        </div>

        <div className="mt-8 space-y-3" aria-hidden="true">
          <div className="h-3 w-2/5 animate-pulse rounded-full bg-slate-100" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-slate-50" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-16 animate-pulse rounded-xl bg-slate-50" />
            <div className="h-16 animate-pulse rounded-xl bg-slate-50" />
          </div>
        </div>
      </section>

      <style jsx global>{`
        @keyframes loadingbar {
          0% {
            transform: translateX(-110%);
          }
          50% {
            transform: translateX(95%);
          }
          100% {
            transform: translateX(250%);
          }
        }
      `}</style>
    </main>
  )
}

function AdminProfileModal({
  open,
  onClose,
  supabase,
  initialName,
  initialEmail,
  initialAvatar,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  supabase: ReturnType<typeof createClient>
  initialName: string
  initialEmail: string
  initialAvatar: string
  onSaved: (updated: { name: string; email: string; avatar: string }) => void
}) {
  const [adminName, setAdminName] = useState(initialName)
  const [adminEmail, setAdminEmail] = useState(initialEmail)
  const [adminPassword, setAdminPassword] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [twoFactor, setTwoFactor] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [loadingProfile, setLoadingProfile] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    let active = true

    const loadDetails = async () => {
      setLoadingProfile(true)
      setErrorMsg('')
      setSuccessMsg('')
      setAvatarFile(null)

      const storedMeta = readStoredProfileMeta()
      const fallbackName = (
        storedMeta.name ||
        initialName ||
        'Ranjit Kumar'
      ).trim()
      const fallbackAvatar = getSafeUrl(storedMeta.avatar || initialAvatar)

      setAdminName(fallbackName)
      setAdminEmail((initialEmail || '').trim())
      setAvatarUrl(fallbackAvatar)

      const { data, error } = await supabase
        .from('site_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle()

      if (!active) return

      if (error) {
        setErrorMsg(error.message)
        setLoadingProfile(false)
        return
      }

      const row = (data as DbCredsRow | null) ?? null
      const dbName =
        typeof row?.admin_name === 'string' && row.admin_name.trim()
          ? row.admin_name.trim()
          : fallbackName
      const dbAvatar =
        typeof row?.admin_avatar === 'string' && row.admin_avatar.trim()
          ? getSafeUrl(row.admin_avatar)
          : typeof row?.avatar_url === 'string' && row.avatar_url.trim()
            ? getSafeUrl(row.avatar_url)
            : fallbackAvatar

      setAdminName(dbName)
      setAdminEmail((row?.admin_email || initialEmail || '').trim())
      setAdminPassword((row?.admin_password || '').trim())
      setAvatarUrl(dbAvatar)
      setTwoFactor(Boolean(row?.two_factor))
      setLoadingProfile(false)
    }

    void loadDetails()

    return () => {
      active = false
    }
  }, [open, supabase, initialName, initialEmail, initialAvatar])

  if (!open) return null

  const initials = getInitials(adminName, adminEmail)

  const handleAvatarFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose a valid image file (JPG, PNG, WebP).')
      return
    }
    setErrorMsg('')
    setAvatarFile(file)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const resolveAvatarForSave = async (): Promise<string> => {
    if (!avatarFile) {
      return getSafeUrl(avatarUrl)
    }

    const ext = avatarFile.name.split('.').pop() || 'png'
    const filePath = `profiles/admin-${Date.now()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('service-images')
      .upload(filePath, avatarFile, { upsert: true })

    if (!uploadError) {
      const { data } = supabase.storage
        .from('service-images')
        .getPublicUrl(filePath)
      if (data.publicUrl) {
        return getSafeUrl(data.publicUrl)
      }
    }

    return getSafeUrl(avatarUrl)
  }

  const handleUpdateProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    const cleanName = adminName.trim()
    const cleanEmail = adminEmail.trim()
    const cleanPassword = adminPassword.trim()

    if (!cleanName) {
      setErrorMsg('Please enter administrator name.')
      return
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid administrator email.')
      return
    }
    if (!cleanPassword) {
      setErrorMsg('Admin password cannot be empty.')
      return
    }

    setSavingProfile(true)

    try {
      const resolvedAvatar = await resolveAvatarForSave()

      const { error: coreError } = await supabase
        .from('site_settings')
        .update({
          admin_email: cleanEmail,
          admin_password: cleanPassword,
          two_factor: twoFactor,
        })
        .eq('id', 1)

      if (coreError) {
        setErrorMsg(coreError.message)
        setSavingProfile(false)
        return
      }

      await supabase
        .from('site_settings')
        .update({
          admin_name: cleanName,
          admin_avatar: resolvedAvatar,
        })
        .eq('id', 1)

      writeStoredProfileMeta({
        name: cleanName,
        avatar: resolvedAvatar,
      })

      const sessionPayload = {
        email: cleanEmail,
        passwordHash: buildCredentialToken(cleanEmail, cleanPassword),
        loginAt: Date.now(),
      }
      localStorage.setItem(LOCAL_AUTH_KEY, 'true')
      localStorage.setItem(DB_AUTH_KEY, JSON.stringify(sessionPayload))
      sessionStorage.setItem(DB_AUTH_KEY, JSON.stringify(sessionPayload))
      window.dispatchEvent(new Event('iss-admin-auth-changed'))

      setAvatarUrl(resolvedAvatar)
      setAvatarFile(null)
      onSaved({
        name: cleanName,
        email: cleanEmail,
        avatar: resolvedAvatar,
      })
      setSuccessMsg('Admin profile updated successfully.')
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update admin profile.'
      )
    } finally {
      setSavingProfile(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#efe2dc] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#790d20] via-[#570817] to-[#35040d] px-5 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-amber-400 text-xs font-black text-[#570817] shadow-md">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={adminName}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm sm:text-base font-extrabold tracking-tight">
                Admin Profile
              </h2>
              <p className="truncate text-[11px] text-white/75">
                Manage administrator details &amp; credentials
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin profile modal"
            className="ml-2 shrink-0 rounded-lg p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <X size={19} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {loadingProfile ? (
            <div className="py-10 text-center text-xs font-semibold text-slate-500">
              Loading admin profile...
            </div>
          ) : (
            <form onSubmit={handleUpdateProfile} className="space-y-3.5">
              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                  <CheckCircle2
                    size={16}
                    className="shrink-0 text-emerald-600"
                  />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Profile Picture Upload Row */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#f8f9fc] p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-amber-300 bg-white shadow-xs">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={adminName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-yellow-100 to-orange-200 text-sm font-black text-[#650008]">
                        {initials}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-slate-900">
                      {adminName || 'Administrator'}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {adminEmail || 'No admin email configured'}
                    </p>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#790d20]/10 px-2.5 py-1 text-[11px] font-bold text-[#790d20] transition hover:bg-[#790d20]/20"
                    >
                      <Camera size={12} />
                      <span>Upload Profile Picture</span>
                    </button>
                  </div>
                </div>

                <span className="shrink-0 rounded-full bg-[#790d20]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#790d20]">
                  Admin
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Full Name
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#790d20]"
                  />
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Enter administrator name"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-[#b90d2b] focus:ring-4 focus:ring-red-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#790d20]"
                  />
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="Enter admin email"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-[#b90d2b] focus:ring-4 focus:ring-red-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Admin Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#790d20]"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-[#b90d2b] focus:ring-4 focus:ring-red-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-[#790d20]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#f8f9fc] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={18} className="shrink-0 text-[#790d20]" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Two-Factor Authentication (Email OTP)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Require 6-digit email OTP during admin login
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={twoFactor}
                  onChange={(e) => setTwoFactor(e.target.checked)}
                  className="h-4 w-4 accent-[#b90d2b]"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-gradient-to-r from-[#e52b43] to-[#b90d2b] px-5 py-2 text-xs font-bold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingProfile ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = useMemo(() => createClient(), [])
  const pathname = usePathname()
  const router = useRouter()
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [adminDisplayName, setAdminDisplayName] = useState('Ranjit Kumar')
  const [adminDisplayEmail, setAdminDisplayEmail] = useState(
    'admin@indiansoftsolution.in'
  )
  const [adminDisplayAvatar, setAdminDisplayAvatar] = useState('')
  const [companyLogoUrl, setCompanyLogoUrl] = useState('')
  const [hasHydrated, setHasHydrated] = useState(false)
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const desktopSearchRef = useRef<HTMLDivElement>(null)

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return menuItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
    )
  }, [searchQuery])

  useEffect(() => {
    let active = true
    setHasHydrated(true)

    const loadCompanyLogo = async () => {
      const cached = readCachedCompanyLogo()
      if (cached && active) {
        setCompanyLogoUrl(cached)
      }

      const { data } = await supabase
        .from('appearance_settings')
        .select('logo_url')
        .eq('id', 1)
        .maybeSingle()

      if (!active) return
      const safeLogo = getSafeUrl(
        (data as { logo_url?: string | null } | null)?.logo_url
      )
      setCompanyLogoUrl(safeLogo)
      writeCachedCompanyLogo(safeLogo)
    }

    void loadCompanyLogo()

    return () => {
      active = false
    }
  }, [supabase])

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        desktopSearchRef.current &&
        !desktopSearchRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const refreshUnreadMessagesCount = useCallback(async () => {
    const lastSeenAt = readLastSeenMessagesAt()

    const fetchFromTable = async (tableName: 'contact_messages' | 'messages') => {
      const { data, error } = await supabase.from(tableName).select('*')
      if (error || !Array.isArray(data)) return null

      let count = 0
      for (const item of data as Array<Record<string, unknown>>) {
        const rawStatus = String(
          item.status ?? item.read_status ?? item.state ?? ''
        )
          .trim()
          .toLowerCase()
        const isReadBool =
          item.is_read === true ||
          item.read === true ||
          rawStatus === 'read' ||
          rawStatus === 'seen' ||
          rawStatus === 'resolved'

        if (isReadBool) continue

        const rawCreated =
          item.created_at ?? item.createdAt ?? item.submitted_at ?? null
        const createdMs = rawCreated ? new Date(String(rawCreated)).getTime() : 0
        if (lastSeenAt > 0 && createdMs > 0 && createdMs <= lastSeenAt) {
          continue
        }

        count += 1
      }
      return count
    }

    const primaryCount = await fetchFromTable('contact_messages')
    if (primaryCount !== null) {
      setUnreadMessagesCount(primaryCount)
      return
    }

    const fallbackCount = await fetchFromTable('messages')
    setUnreadMessagesCount(fallbackCount ?? 0)
  }, [supabase])

  useEffect(() => {
    if (pathname === '/admin/messages' || pathname.startsWith('/admin/messages/')) {
      markMessagesSeenNow()
      setUnreadMessagesCount(0)
    }
  }, [pathname])

  useEffect(() => {
    if (pathname === '/admin/login' || !isAuthenticated) return

    let active = true
    const runRefresh = async () => {
      if (!active) return
      await refreshUnreadMessagesCount()
    }

    void runRefresh()

    const onSeenChanged = () => {
      void runRefresh()
    }
    window.addEventListener('iss-messages-seen-changed', onSeenChanged)

    const channel = supabase
      .channel('admin-messages-bell-badge')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'contact_messages' },
        () => {
          if (pathname !== '/admin/messages') {
            void runRefresh()
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => {
          if (pathname !== '/admin/messages') {
            void runRefresh()
          }
        }
      )
      .subscribe()

    return () => {
      active = false
      window.removeEventListener('iss-messages-seen-changed', onSeenChanged)
      void supabase.removeChannel(channel)
    }
  }, [isAuthenticated, pathname, refreshUnreadMessagesCount, supabase])

  const verifyDbAuth = useCallback(async () => {
    if (pathname === '/admin/login') {
      setIsAuthenticated(true)
      setCheckingAuth(false)
      return
    }

    setCheckingAuth(true)

    try {
      const storedMeta = readStoredProfileMeta()
      if (storedMeta.name && storedMeta.name.trim()) {
        setAdminDisplayName(storedMeta.name.trim())
      }
      if (storedMeta.avatar && storedMeta.avatar.trim()) {
        setAdminDisplayAvatar(getSafeUrl(storedMeta.avatar))
      }

      const localAuth = localStorage.getItem(LOCAL_AUTH_KEY)
      const rawDbSession =
        sessionStorage.getItem(DB_AUTH_KEY) || localStorage.getItem(DB_AUTH_KEY)

      if (!localAuth && !rawDbSession) {
        setIsAuthenticated(false)
        setCheckingAuth(false)
        router.push('/admin/login')
        return
      }

      const { data, error } = await supabase
        .from('site_settings')
        .select('admin_email, admin_password')
        .eq('id', 1)
        .maybeSingle()

      if (error) {
        setIsAuthenticated(Boolean(localAuth || rawDbSession))
        setCheckingAuth(false)
        return
      }

      const row = (data as DbCredsRow | null) ?? null
      const dbEmail = (row?.admin_email || 'admin@indiansoftsolution.in').trim()
      const dbPassword = (row?.admin_password || '').trim()
      if (dbEmail) {
        setAdminDisplayEmail(dbEmail)
      }

      if (rawDbSession) {
        const parsed = JSON.parse(rawDbSession) as {
          email?: string
          passwordHash?: string
        }
        const matchesEmail =
          (parsed.email || '').trim().toLowerCase() === dbEmail.toLowerCase()
        const matchesPassword = dbPassword
          ? parsed.passwordHash === buildCredentialToken(dbEmail, dbPassword)
          : Boolean(parsed.passwordHash)

        if (matchesEmail && matchesPassword) {
          setIsAuthenticated(true)
          setCheckingAuth(false)
          return
        }
      }

      if (localAuth) {
        if (dbPassword && !rawDbSession) {
          localStorage.removeItem(LOCAL_AUTH_KEY)
          setIsAuthenticated(false)
          setCheckingAuth(false)
          router.push('/admin/login')
          return
        }
        setIsAuthenticated(true)
        setCheckingAuth(false)
        return
      }

      localStorage.removeItem(LOCAL_AUTH_KEY)
      sessionStorage.removeItem(DB_AUTH_KEY)
      localStorage.removeItem(DB_AUTH_KEY)
      setIsAuthenticated(false)
      setCheckingAuth(false)
      router.push('/admin/login')
    } catch {
      setIsAuthenticated(false)
      setCheckingAuth(false)
      router.push('/admin/login')
    }
  }, [pathname, router, supabase])

  useEffect(() => {
    void verifyDbAuth()

    const onAuthChanged = () => {
      void verifyDbAuth()
    }

    window.addEventListener('iss-admin-auth-changed', onAuthChanged)
    return () => {
      window.removeEventListener('iss-admin-auth-changed', onAuthChanged)
    }
  }, [verifyDbAuth])

  if (pathname === '/admin/login') {
    return <>{children}</>
  }

  const closeSidebar = () => setMobileSidebarOpen(false)

  const handleOpenProfileModal = () => {
    setProfileMenuOpen(false)
    setProfileModalOpen(true)
  }

  const handleBellClick = () => {
    markMessagesSeenNow()
    setUnreadMessagesCount(0)
  }

  const handleSelectSearchResult = (href: string) => {
    setSearchOpen(false)
    setSearchQuery('')
    router.push(href)
  }

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    const firstMatch = filteredSearchItems[0]
    if (firstMatch) {
      handleSelectSearchResult(firstMatch.href)
    } else {
      setSearchOpen(true)
    }
  }

  if (checkingAuth || !isAuthenticated) {
    return (
      <AuthLoadingScreen
        companyLogoUrl={hasHydrated ? companyLogoUrl : ''}
      />
    )
  }

  const profileInitials = getInitials(adminDisplayName, adminDisplayEmail)

  return (
    <div className="flex min-h-screen overflow-hidden bg-[#f6f7fb]">
      {/* MOBILE OVERLAY */}
      {mobileSidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          flex min-h-screen flex-col
          overflow-y-auto
          border-r border-white/10
          bg-gradient-to-b from-[#790d20] via-[#570817] to-[#35040d]
          text-white
          shadow-[12px_0_40px_rgba(35,4,13,0.14)]
          transition-all duration-300
          lg:sticky lg:top-0 lg:translate-x-0
          ${sidebarCollapsed ? 'lg:w-[88px]' : 'w-[270px]'}
          ${
            mobileSidebarOpen
              ? 'translate-x-0'
              : '-translate-x-full'
          }
        `}
      >
        {/* MOBILE CLOSE BUTTON */}
        <div className="absolute right-3 top-3 lg:hidden">
          <button
            type="button"
            onClick={closeSidebar}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* LOGO SECTION */}
        <div
          className={`shrink-0 border-b border-white/10 pb-6 pt-5 ${
            sidebarCollapsed ? 'px-2' : 'px-7'
          }`}
        >
          <div className="flex flex-col items-center text-center">
            <div className="relative flex h-16 w-28 items-center justify-center">
              <div className="absolute h-12 w-20 rotate-[-12deg] rounded-full border-[3px] border-yellow-400/80" />
              <div className="relative text-4xl font-black italic tracking-tighter text-white">
                ISS
              </div>
              <div className="absolute -bottom-1 right-2 h-2 w-7 rotate-[-20deg] rounded-full bg-yellow-400" />
            </div>

            {!sidebarCollapsed && (
              <>
                <h2 className="mt-2 text-[17px] font-bold leading-tight">
                  Indian Soft Solution
                </h2>
                <p className="mt-1 text-[10px] text-white/75">
                  Innovative Ideas... Smart Solutions...
                </p>
              </>
            )}
          </div>
        </div>

        {/* NAVIGATION */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {menuItems.map((item) => {
            const Icon = item.icon

            const isActive =
              pathname === item.href ||
              (item.href !== '/admin/dashboard' &&
                pathname.startsWith(item.href))

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeSidebar}
                title={sidebarCollapsed ? item.label : undefined}
                className={`
                  group flex h-[46px] items-center gap-3
                  rounded-xl text-[13px] font-semibold
                  transition-all duration-200
                  ${sidebarCollapsed ? 'justify-center px-2' : 'px-4'}
                  ${
                    isActive
                      ? 'bg-gradient-to-r from-[#e52b43] to-[#b90d2b] text-white shadow-lg shadow-black/20'
                      : 'text-white/90 hover:bg-white/[0.09] hover:text-white'
                  }
                `}
              >
                <Icon
                  size={19}
                  strokeWidth={2.5}
                  className={isActive ? 'text-white' : 'text-white/90'}
                />

                {!sidebarCollapsed && (
                  <>
                    <span className="flex-1 whitespace-nowrap">
                      {item.label}
                    </span>

                    {item.badge && (
                      <span
                        className={`
                          flex min-w-[21px] items-center justify-center
                          rounded-full px-1.5 py-0.5
                          text-[10px] font-bold
                          ${
                            isActive
                              ? 'bg-white text-red-600'
                              : 'bg-[#ef001c] text-white'
                          }
                        `}
                      >
                        {item.badge}
                      </span>
                    )}

                    {item.arrow && (
                      <ChevronRight size={16} className="text-white/70" />
                    )}
                  </>
                )}
              </Link>
            )
          })}

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? 'Logout' : undefined}
            className={`
              mt-2 flex h-[46px] w-full items-center gap-3
              rounded-xl text-[13px] font-semibold text-white/90
              transition hover:bg-white/[0.09] hover:text-white
              ${sidebarCollapsed ? 'justify-center px-2' : 'px-4'}
            `}
          >
            <LogOut size={19} strokeWidth={2.5} />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </nav>

        {/* UPGRADE CARD */}
        {!sidebarCollapsed && (
          <div className="shrink-0 p-5 pt-2">
            <div className="relative overflow-hidden rounded-2xl border border-yellow-400/60 bg-gradient-to-br from-[#8d0009] to-[#570006] p-4 shadow-lg">
              <div className="absolute -right-8 -top-8 h-20 w-20 rounded-full bg-yellow-400/10 blur-xl" />

              <div className="relative flex flex-col items-center text-center">
                <div className="mb-1 text-4xl">🚀</div>

                <h3 className="font-serif text-[17px] font-bold italic leading-tight text-yellow-300">
                  Grow Your
                  <br />
                  Business Online
                </h3>

                <Link
                  href="/admin/sliders"
                  className="mt-4 inline-flex items-center gap-1 rounded-full bg-yellow-400 px-4 py-2 text-[10px] font-black text-[#650008] transition hover:bg-yellow-300"
                >
                  Manage Sliders
                  <ChevronRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* MAIN WRAPPER */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* TOPBAR */}
        <header className="sticky top-0 z-30 flex h-[70px] shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/95 px-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            {/* Mobile Menu */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open mobile menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#e6001a] transition hover:bg-red-50 lg:hidden"
            >
              <Menu size={25} />
            </button>

            {/* Desktop Menu Icon */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label="Toggle sidebar width"
              className="hidden h-10 w-10 items-center justify-center rounded-lg text-[#e6001a] transition hover:bg-red-50 lg:flex"
            >
              <Menu size={25} />
            </button>

            {/* Desktop Search + Live Page Dropdown */}
            <div ref={desktopSearchRef} className="relative hidden sm:block">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#25345d]"
                />

                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => {
                    if (searchQuery.trim()) setSearchOpen(true)
                  }}
                  onChange={(e) => {
                    const next = e.target.value
                    setSearchQuery(next)
                    setSearchOpen(Boolean(next.trim()))
                  }}
                  placeholder="Search sections (e.g. sliders, seo)..."
                  className="
                    h-[42px] w-[280px]
                    rounded-full
                    bg-[#f0f1f8]
                    pl-11 pr-9
                    text-sm font-medium text-slate-700
                    outline-none
                    transition
                    placeholder:text-[#66708d]
                    focus:ring-2 focus:ring-red-100
                    lg:w-[360px]
                  "
                />

                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchQuery('')
                      setSearchOpen(false)
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X size={14} />
                  </button>
                )}
              </form>

              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 top-[50px] z-50 w-full min-w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-[11px] font-bold text-slate-500">
                    <span>Matching Pages</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-600">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Online
                    </span>
                  </div>

                  {filteredSearchItems.length > 0 ? (
                    <div className="max-h-72 overflow-y-auto py-1">
                      {filteredSearchItems.map((item) => {
                        const Icon = item.icon
                        return (
                          <button
                            key={item.href}
                            type="button"
                            onClick={() => handleSelectSearchResult(item.href)}
                            className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-red-50/70"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#790d20]/10 text-[#790d20]">
                                <Icon size={16} />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {item.label}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {item.href}
                                </p>
                              </div>
                            </div>

                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Online
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="px-4 py-5 text-center text-xs font-medium text-slate-500">
                      No matching page found for &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT TOPBAR */}
          <div className="flex items-center gap-3 sm:gap-5">
            {/* Notification Bell */}
            <Link
              href="/admin/messages"
              onClick={handleBellClick}
              aria-label={
                unreadMessagesCount > 0
                  ? `${unreadMessagesCount} new unread messages`
                  : 'Contact messages'
              }
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#1d2d59] transition hover:bg-slate-50"
            >
              <Bell size={22} strokeWidth={2.2} />

              {unreadMessagesCount > 0 && (
                <span className="absolute right-0 top-0 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-white bg-[#ef001c] px-1 text-[9px] font-bold text-white">
                  {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                </span>
              )}
            </Link>

            {/* Profile */}
            <div className="relative flex items-center gap-3">
              <button
                type="button"
                onClick={handleOpenProfileModal}
                aria-label="Open admin profile"
                className="flex items-center gap-3 rounded-xl px-1.5 py-1 text-left transition hover:bg-slate-50"
              >
                <div className="relative">
                  <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-yellow-300 bg-gradient-to-br from-yellow-100 to-orange-200 shadow">
                    {adminDisplayAvatar ? (
                      <img
                        src={adminDisplayAvatar}
                        alt={adminDisplayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-black text-[#650008]">
                        {profileInitials}
                      </span>
                    )}
                  </div>

                  <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-green-500" />
                </div>

                <div className="hidden md:block">
                  <p className="text-sm font-bold leading-none text-slate-900">
                    {adminDisplayName}
                  </p>

                  <p className="mt-1 text-[10px] font-medium text-slate-500">
                    Administrator
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-label="Profile options"
                className="hidden rounded-lg p-1 text-slate-700 transition hover:bg-slate-100 md:block"
              >
                <ChevronDown size={17} />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-12 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1.5 text-xs shadow-lg">
                  <button
                    type="button"
                    onClick={handleOpenProfileModal}
                    className="block w-full px-3.5 py-2 text-left font-semibold text-[#790d20] hover:bg-red-50"
                  >
                    Admin Profile
                  </button>
                  <Link
                    href="/admin/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Settings
                  </Link>
                  <Link
                    href="/admin/sliders"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Page Sliders
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="block w-full px-3.5 py-2 text-left font-bold text-red-600 hover:bg-red-50"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* MOBILE SEARCH + LIVE PAGE DROPDOWN */}
        <div className="border-b border-slate-100 bg-white px-4 py-3 sm:hidden">
          <div className="relative">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={searchQuery}
                onFocus={() => {
                  if (searchQuery.trim()) setSearchOpen(true)
                }}
                onChange={(e) => {
                  const next = e.target.value
                  setSearchQuery(next)
                  setSearchOpen(Boolean(next.trim()))
                }}
                placeholder="Search pages..."
                className="h-10 w-full rounded-full border border-slate-200 bg-[#f8f9fc] pl-10 pr-4 text-sm outline-none"
              />
            </form>

            {searchOpen && searchQuery.trim() && (
              <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[11px] font-bold text-slate-500">
                  <span>Matching Pages</span>
                  <span className="inline-flex items-center gap-1 text-emerald-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Online
                  </span>
                </div>

                {filteredSearchItems.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto py-1">
                    {filteredSearchItems.map((item) => {
                      const Icon = item.icon
                      return (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => handleSelectSearchResult(item.href)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-red-50/70"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Icon size={15} className="shrink-0 text-[#790d20]" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900">
                                {item.label}
                              </p>
                              <p className="truncate text-[10px] text-slate-500">
                                {item.href}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Online
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="px-3 py-4 text-center text-xs text-slate-500">
                    No matching page found
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* PAGE CONTENT */}
        <main className="min-h-0 flex-1 overflow-y-auto bg-[#f6f7fb]">
          <div className="min-h-full p-3 sm:p-5 lg:p-6">{children}</div>
        </main>
      </div>

      <AdminProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        supabase={supabase}
        initialName={adminDisplayName}
        initialEmail={adminDisplayEmail}
        initialAvatar={adminDisplayAvatar}
        onSaved={({ name, email, avatar }) => {
          setAdminDisplayName(name)
          setAdminDisplayEmail(email)
          setAdminDisplayAvatar(avatar)
        }}
      />
    </div>
  )
}