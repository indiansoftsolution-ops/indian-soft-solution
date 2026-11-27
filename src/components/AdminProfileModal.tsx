'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const DB_AUTH_KEY = 'iss_admin_db_auth_v1'
const LOCAL_AUTH_KEY = 'iss_admin_auth'

export type AdminProfileData = {
  admin_name?: string | null
  admin_email?: string | null
  admin_password?: string | null
  two_factor?: boolean | null
}

interface AdminProfileModalProps {
  open: boolean
  onClose: () => void
  onProfileUpdated?: (updated: {
    admin_name: string
    admin_email: string
    two_factor: boolean
  }) => void
}

function buildCredentialToken(email: string, password: string): string {
  const raw = `${email.trim().toLowerCase()}::${password}`
  let hash = 0
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0
  }
  return `${raw.length}_${hash.toString(16)}`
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

export default function AdminProfileModal({
  open,
  onClose,
  onProfileUpdated,
}: AdminProfileModalProps) {
  const supabase = useMemo(() => createClient(), [])

  const [adminName, setAdminName] = useState('Ranjit Kumar')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [twoFactor, setTwoFactor] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true

    const loadProfile = async () => {
      setLoading(true)
      setError('')
      setSuccessMsg('')

      const { data, error: fetchError } = await supabase
        .from('site_settings')
        .select('admin_name, admin_email, admin_password, two_factor')
        .eq('id', 1)
        .maybeSingle()

      if (!active) return

      if (fetchError) {
        setError(fetchError.message)
        setLoading(false)
        return
      }

      const row = (data as AdminProfileData | null) ?? null
      setAdminName((row?.admin_name || 'Ranjit Kumar').trim())
      setAdminEmail((row?.admin_email || '').trim())
      setAdminPassword((row?.admin_password || '').trim())
      setTwoFactor(Boolean(row?.two_factor))
      setLoading(false)
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [open, supabase])

  if (!open) return null

  const initials = getInitials(adminName, adminEmail)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    const cleanName = adminName.trim()
    const cleanEmail = adminEmail.trim()
    const cleanPassword = adminPassword.trim()

    if (!cleanName) {
      setError('Admin name is required.')
      return
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid admin email address.')
      return
    }
    if (!cleanPassword) {
      setError('Admin password cannot be empty.')
      return
    }

    setSaving(true)

    try {
      const { error: updateError } = await supabase
        .from('site_settings')
        .update({
          admin_name: cleanName,
          admin_email: cleanEmail,
          admin_password: cleanPassword,
          two_factor: twoFactor,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)

      if (updateError) {
        setError(updateError.message)
        setSaving(false)
        return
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

      onProfileUpdated?.({
        admin_name: cleanName,
        admin_email: cleanEmail,
        two_factor: twoFactor,
      })

      setSuccessMsg('Admin profile updated successfully.')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update admin profile.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#EFE2DC] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-[#7A000E] via-[#58000A] to-[#340006] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5B82E] text-sm font-black text-[#3B0007] shadow-md">
              {initials}
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                Admin Profile Settings
              </h2>
              <p className="text-[11px] text-white/75">
                View and update administrator account details
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {loading ? (
            <div className="py-10 text-center text-xs font-semibold text-gray-500">
              Loading admin profile...
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Summary Strip */}
              <div className="flex items-center justify-between rounded-xl border border-[#F2E5DF] bg-[#FFF9F5] px-4 py-3">
                <div>
                  <p className="text-xs font-extrabold text-[#3B0007]">
                    {adminName || 'Administrator'}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {adminEmail || 'No email configured'}
                  </p>
                </div>
                <span className="rounded-full bg-[#8B0010]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8B0010]">
                  Administrator
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B0007]">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B0010]" />
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Enter administrator name"
                    className="h-11 w-full rounded-xl border border-[#DECBC8] bg-white pl-10 pr-4 text-xs sm:text-sm text-[#3B0007] outline-none transition focus:border-[#9E0016] focus:ring-4 focus:ring-[#8B0010]/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B0007]">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B0010]" />
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="Enter admin email"
                    className="h-11 w-full rounded-xl border border-[#DECBC8] bg-white pl-10 pr-4 text-xs sm:text-sm text-[#3B0007] outline-none transition focus:border-[#9E0016] focus:ring-4 focus:ring-[#8B0010]/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B0007]">
                  Admin Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B0010]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="h-11 w-full rounded-xl border border-[#DECBC8] bg-white pl-10 pr-11 text-xs sm:text-sm text-[#3B0007] outline-none transition focus:border-[#9E0016] focus:ring-4 focus:ring-[#8B0010]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-[#8B0010]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#EFE2DC] bg-[#FCFAF8] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#8B0010]" />
                  <div>
                    <p className="text-xs font-bold text-[#3B0007]">
                      Two-Factor Authentication (Email OTP)
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Require 6-digit email OTP on admin login
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={twoFactor}
                  onChange={(e) => setTwoFactor(e.target.checked)}
                  className="h-4 w-4 accent-[#8B0010]"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#EFE2DC] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-gray-100 px-4 py-2.5 text-xs font-bold text-gray-700 transition hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-[#8D0011] via-[#A80018] to-[#72000D] px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Update Profile'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}