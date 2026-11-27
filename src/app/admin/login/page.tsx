'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Rocket,
  ShieldCheck,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const DB_AUTH_KEY = 'iss_admin_db_auth_v1'
const LOCAL_AUTH_KEY = 'iss_admin_auth'

type SiteAuthRow = {
  admin_email?: string | null
  admin_password?: string | null
  two_factor?: boolean | null
}

type AppearanceLogoRow = {
  logo_url?: string | null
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

function BrandMark({
  logoUrl,
  logoFailed,
  onLogoError,
  size = 'md',
}: {
  logoUrl: string
  logoFailed: boolean
  onLogoError: () => void
  size?: 'sm' | 'md'
}) {
  const showCustomLogo = Boolean(logoUrl) && !logoFailed

  if (showCustomLogo) {
    return (
      <img
        src={logoUrl}
        alt="Indian Soft Solution Logo"
        onError={onLogoError}
        className={
          size === 'sm'
            ? 'h-9 w-auto max-w-[110px] object-contain'
            : 'h-11 w-auto max-w-[130px] object-contain'
        }
      />
    )
  }

  return (
    <div
      className={
        size === 'sm'
          ? 'relative flex items-center justify-center w-12 h-11'
          : 'relative flex items-center justify-center w-14 h-12'
      }
    >
      <span
        className={
          size === 'sm'
            ? 'text-2xl font-black italic tracking-[-3px] text-[#8B0010] leading-none'
            : 'text-3xl font-black italic tracking-[-4px] text-white leading-none'
        }
      >
        ISS
      </span>
      <span
        className={
          size === 'sm'
            ? 'absolute top-0.5 left-1.5 w-7 h-[3px] bg-[#EBA834] rounded-full -rotate-[25deg]'
            : 'absolute top-0.5 left-1.5 w-9 h-[3.5px] bg-[#EBA834] rounded-full -rotate-[25deg]'
        }
      />
      <span
        className={
          size === 'sm'
            ? 'absolute bottom-0.5 left-1 w-10 h-[2px] bg-[#A20F27] rounded-full -rotate-[10deg]'
            : 'absolute bottom-0.5 left-1 w-12 h-[2.5px] bg-[#EBA834]/80 rounded-full -rotate-[10deg]'
        }
      />
    </div>
  )
}

export default function AdminLoginPage() {
  const supabase = useMemo(() => createClient(), [])
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // Website Logo State
  const [logoUrl, setLogoUrl] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)

  // Email 2FA OTP Step States
  const [step, setStep] = useState<'credentials' | 'two_factor'>('credentials')
  const [verifiedEmail, setVerifiedEmail] = useState('')
  const [verifiedPassword, setVerifiedPassword] = useState('')
  const [expectedOtp, setExpectedOtp] = useState('')
  const [otpInput, setOtpInput] = useState('')
  const [verifyingCode, setVerifyingCode] = useState(false)
  const [sendingOtp, setSendingOtp] = useState(false)

  useEffect(() => {
    let active = true

    const loadWebsiteLogo = async () => {
      const { data } = await supabase
        .from('appearance_settings')
        .select('logo_url')
        .eq('id', 1)
        .maybeSingle()

      if (!active || !data) return
      const row = data as AppearanceLogoRow
      const cleaned = getSafeUrl(row.logo_url)
      setLogoUrl(cleaned)
      setLogoFailed(false)
    }

    void loadWebsiteLogo()

    return () => {
      active = false
    }
  }, [supabase])

  const finalizeSessionAndRedirect = async (
    cleanEmail: string,
    cleanPassword: string
  ) => {
    try {
      await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      })
    } catch {
      // Database credentials are primary; ignore if Supabase Auth user is absent
    }

    const sessionPayload = {
      email: cleanEmail,
      passwordHash: buildCredentialToken(cleanEmail, cleanPassword),
      loginAt: Date.now(),
    }

    localStorage.setItem(LOCAL_AUTH_KEY, 'true')
    localStorage.setItem(DB_AUTH_KEY, JSON.stringify(sessionPayload))
    sessionStorage.setItem(DB_AUTH_KEY, JSON.stringify(sessionPayload))
    window.dispatchEvent(new Event('iss-admin-auth-changed'))
    router.push('/admin/dashboard')
  }

  const dispatchEmailOtp = async (targetEmail: string, isResend = false) => {
    setSendingOtp(true)
    setError('')
    try {
      const res = await fetch('/api/admin/send-2fa-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      })

      const data = (await res.json()) as {
        otp?: string
        sentViaEmail?: boolean
        message?: string
        error?: string
      }

      if (!res.ok || !data?.otp) {
        setError(data?.error || 'Failed to send verification OTP to email.')
        return false
      }

      setExpectedOtp(data.otp.trim())
      setOtpInput('')
      setInfoMsg(
        data.message ||
          (isResend
            ? `A new 6-digit OTP has been sent to ${targetEmail}.`
            : `A 6-digit OTP has been sent to ${targetEmail}. Please check your inbox.`)
      )
      return true
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Network error while sending 2FA email OTP.'
      )
      return false
    } finally {
      setSendingOtp(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setInfoMsg('')

    const enteredEmail = email.trim()
    const enteredPassword = password.trim()

    if (!enteredEmail || !enteredPassword) {
      setError('Please enter both your admin email and password.')
      setLoading(false)
      return
    }

    try {
      const { data, error: dbError } = await supabase
        .from('site_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle()

      if (dbError || !data) {
        setError('Unable to verify admin credentials. Please try again.')
        setLoading(false)
        return
      }

      const row = data as SiteAuthRow
      const dbEmail = (row.admin_email || '').trim()
      const dbPassword = (row.admin_password || '').trim()

      if (!dbEmail || !dbPassword) {
        setError(
          'Admin credentials are not configured in site settings. Please update them in the database.'
        )
        setLoading(false)
        return
      }

      const emailMatches =
        enteredEmail.toLowerCase() === dbEmail.toLowerCase()
      const passwordMatches = enteredPassword === dbPassword

      if (!emailMatches || !passwordMatches) {
        setError('Invalid admin email or password. Please try again.')
        setLoading(false)
        return
      }

      if (row.two_factor) {
        setVerifiedEmail(dbEmail)
        setVerifiedPassword(dbPassword)
        const sent = await dispatchEmailOtp(dbEmail, false)
        if (sent) {
          setStep('two_factor')
        }
        setLoading(false)
        return
      }

      await finalizeSessionAndRedirect(dbEmail, dbPassword)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to authenticate against database.'
      )
      setLoading(false)
    }
  }

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setVerifyingCode(true)

    const cleanCode = otpInput.trim()
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter a valid 6-digit OTP sent to your email.')
      setVerifyingCode(false)
      return
    }

    if (!expectedOtp || cleanCode !== expectedOtp) {
      setError('Invalid 6-digit email OTP. Please check your mail and try again.')
      setVerifyingCode(false)
      return
    }

    await finalizeSessionAndRedirect(verifiedEmail, verifiedPassword)
  }

  const handleResendOtp = async () => {
    await dispatchEmailOtp(verifiedEmail, true)
  }

  const handleBackToCredentials = () => {
    setStep('credentials')
    setOtpInput('')
    setExpectedOtp('')
    setError('')
    setInfoMsg('')
  }

  return (
    <div className="min-h-screen lg:h-screen w-full bg-[#FAF6F2] flex flex-col justify-between lg:overflow-hidden">
      {/* MAIN LOGIN CONTAINER */}
      <div className="flex-1 flex items-center justify-center px-3 py-3 sm:px-6 lg:px-8 lg:py-4 min-h-0">
        <div className="w-full max-w-[1040px] lg:max-h-[660px] h-full bg-white rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(72,0,12,0.12)] border border-[#EFE2DC] grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT BRANDING PANEL */}
          <div className="lg:col-span-5 relative bg-gradient-to-br from-[#7A000E] via-[#4E0009] to-[#240005] text-white p-6 sm:p-7 lg:p-8 flex flex-col justify-between overflow-hidden">
            <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full border-[32px] border-[#EBA834]/10" />
            <div className="pointer-events-none absolute bottom-[-60px] right-[-60px] w-64 h-64 rounded-full bg-[#EBA834]/10 blur-3xl" />

            {/* Top Brand Identity */}
            <div className="relative z-10">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15">
                  <BrandMark
                    logoUrl={logoUrl}
                    logoFailed={logoFailed}
                    onLogoError={() => setLogoFailed(true)}
                    size="md"
                  />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold leading-tight tracking-tight">
                    Indian Soft
                    <span className="block text-[#F5B82E]">Solution</span>
                  </h2>
                </div>
              </div>

              <p className="mt-2 text-[11px] text-white/75 italic tracking-wide">
                Innovative Ideas... Smart Solutions...
              </p>
              <div className="w-16 h-1 bg-[#EBA834] rounded-full mt-2" />
            </div>

            {/* Middle Value Proposition */}
            <div className="relative z-10 my-4 lg:my-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#EBA834]/30 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5B82E]">
                <ShieldCheck className="w-3 h-3" />
                Authorized Access
              </span>

              <h1 className="mt-2.5 text-2xl sm:text-[28px] font-extrabold leading-tight">
                Welcome to
                <span className="block text-[#F5B82E] mt-0.5">
                  Indian Soft Solution
                </span>
              </h1>

              <p className="text-white/75 text-xs mt-2 leading-relaxed line-clamp-3">
                Manage website content, client inquiries, services, portfolio
                projects, and blog updates from one unified control panel.
              </p>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white/10 border border-[#EBA834]/25 flex items-center justify-center text-[#F5B82E] shrink-0">
                    <Rocket className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs">Innovative Technology</h3>
                    <p className="text-[10px] text-white/65">
                      Streamlined digital management
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white/10 border border-[#EBA834]/25 flex items-center justify-center text-[#F5B82E] shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs">Secure &amp; Reliable</h3>
                    <p className="text-[10px] text-white/65">
                      Protected administrative workspace
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Tagline */}
            <div className="relative z-10 border-t border-white/15 pt-2.5">
              <p className="text-[10px] text-white/65">
                Empowering Businesses with Smart Digital Solutions.
              </p>
              <p className="text-[10px] text-[#F5B82E] mt-0.5 font-bold tracking-widest uppercase">
                Build • Grow • Succeed
              </p>
            </div>
          </div>

          {/* RIGHT LOGIN PANEL */}
          <div className="lg:col-span-7 bg-gradient-to-br from-white via-[#FFFCF9] to-[#FFF7EE] flex items-center justify-center p-5 sm:p-7 lg:p-8 overflow-y-auto">
            <div className="w-full max-w-[390px]">
              {/* WEBSITE LOGO HEADER IN ADMIN PORTAL */}
              <div className="text-center mb-4">
                <div className="inline-flex items-center justify-center min-w-[76px] h-16 px-4 mx-auto rounded-2xl bg-white border border-[#F0DDD0] shadow-[0_6px_20px_rgba(120,0,15,0.08)]">
                  <BrandMark
                    logoUrl={logoUrl}
                    logoFailed={logoFailed}
                    onLogoError={() => setLogoFailed(true)}
                    size="sm"
                  />
                </div>

                <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#3B0007] mt-2.5 tracking-tight">
                  {step === 'two_factor'
                    ? 'Email OTP Verification'
                    : 'Admin Portal'}
                </h2>
                <p className="text-gray-500 mt-0.5 text-xs">
                  {step === 'two_factor'
                    ? `Enter the 6-digit code sent to ${verifiedEmail}`
                    : 'Sign in with your administrator credentials'}
                </p>
                <div className="w-12 h-1 bg-[#EBA834] rounded-full mx-auto mt-2.5" />
              </div>

              {/* Error Alert */}
              {error && (
                <div className="mb-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {/* Info Alert */}
              {infoMsg && (
                <div className="mb-3 p-2.5 rounded-xl bg-amber-50 border border-[#EBA834]/50 text-[#57000A] text-xs font-semibold flex items-start gap-2">
                  <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#8B0010]" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {step === 'credentials' ? (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#3B0007] mb-1">
                      Admin Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8B0010]" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your admin email"
                        autoComplete="username"
                        className="w-full h-11 bg-white border border-[#DECBC8] rounded-xl pl-10 pr-4 text-xs sm:text-sm text-[#3B0007] placeholder:text-gray-400 outline-none transition-all focus:border-[#9E0016] focus:ring-4 focus:ring-[#8B0010]/10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#3B0007] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8B0010]" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="w-full h-11 bg-white border border-[#DECBC8] rounded-xl pl-10 pr-11 text-xs sm:text-sm text-[#3B0007] placeholder:text-gray-400 outline-none transition-all focus:border-[#9E0016] focus:ring-4 focus:ring-[#8B0010]/10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#8B0010] transition-colors"
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-11 rounded-xl bg-gradient-to-r from-[#8D0011] via-[#A80018] to-[#72000D] hover:from-[#A80018] hover:to-[#8D0011] text-white font-bold text-sm shadow-[0_8px_20px_rgba(130,0,15,0.24)] transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <KeyRound className="w-4 h-4 text-[#F5B82E]" />
                      <span>
                        {loading ? 'Authenticating...' : 'Sign In to Dashboard'}
                      </span>
                      {!loading && (
                        <ArrowRight className="w-4 h-4 text-[#F5B82E]" />
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                /* EMAIL 2FA OTP VERIFICATION FORM */
                <form onSubmit={handleVerifyTwoFactor} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#3B0007] mb-1">
                      6-Digit Email OTP
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpInput}
                      onChange={(e) =>
                        setOtpInput(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="••••••"
                      className="w-full h-11 bg-white border border-[#DECBC8] rounded-xl px-4 text-center text-lg font-black tracking-[0.4em] text-[#3B0007] placeholder:tracking-[0.3em] placeholder:text-gray-300 outline-none transition-all focus:border-[#9E0016] focus:ring-4 focus:ring-[#8B0010]/10"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={verifyingCode || sendingOtp}
                    className="w-full h-11 rounded-xl bg-gradient-to-r from-[#8D0011] via-[#A80018] to-[#72000D] hover:from-[#A80018] hover:to-[#8D0011] text-white font-bold text-sm shadow-[0_8px_20px_rgba(130,0,15,0.24)] transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#F5B82E]" />
                    <span>
                      {verifyingCode ? 'Verifying OTP...' : 'Verify OTP & Login'}
                    </span>
                    {!verifyingCode && (
                      <ArrowRight className="w-4 h-4 text-[#F5B82E]" />
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-1 text-xs font-bold">
                    <button
                      type="button"
                      disabled={sendingOtp}
                      onClick={handleResendOtp}
                      className="text-[#8B0010] hover:underline disabled:opacity-60"
                    >
                      {sendingOtp ? 'Sending...' : 'Resend Email OTP'}
                    </button>
                    <button
                      type="button"
                      onClick={handleBackToCredentials}
                      className="text-gray-600 hover:text-[#3B0007] hover:underline"
                    >
                      ← Back to Login
                    </button>
                  </div>
                </form>
              )}

              {/* Back to Public Website */}
              <div className="text-center mt-4 pt-3 border-t border-[#EFE2DC]">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B0010] hover:text-[#C88200] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Public Website</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <footer className="bg-gradient-to-r from-[#310006] via-[#60000C] to-[#310006] text-white px-4 py-2 shrink-0">
        <div className="max-w-[1040px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1 text-[11px]">
          <p className="text-white/80 text-center">
            © {new Date().getFullYear()} Indian Soft Solution. All Rights
            Reserved.
          </p>
          <p className="text-white/80">
            Powered by{' '}
            <span className="text-[#F5B82E] font-bold">
              Indian Soft Solution
            </span>
          </p>
        </div>
      </footer>
    </div>
  )
}
