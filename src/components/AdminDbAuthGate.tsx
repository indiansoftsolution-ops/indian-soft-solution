'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const AUTH_STORAGE_KEY = 'iss_admin_db_auth_v1';

type StoredAuthSession = {
  email: string;
  passwordHash: string;
  loginAt: number;
};

type AdminCredsRow = {
  admin_email: string | null;
  admin_password: string | null;
};

function simpleToken(email: string, password: string): string {
  const raw = `${email.trim().toLowerCase()}::${password}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return `${raw.length}_${hash.toString(16)}`;
}

export function clearAdminDbSession() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event('iss-admin-auth-changed'));
}

export default function AdminDbAuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const [loginEmail, setLoginEmail] = useState('admin@indiansoftsolution.in');
  const [loginPassword, setLoginPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchDbCredentials = useCallback(async (): Promise<{
    email: string;
    password: string;
  }> => {
    const { data, error } = await supabase
      .from('site_settings')
      .select('admin_email, admin_password')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    const row = (data as AdminCredsRow | null) ?? null;
    const dbEmail = (row?.admin_email || 'admin@indiansoftsolution.in').trim();
    const dbPassword = (row?.admin_password || 'Admin@123').trim();

    return { email: dbEmail, password: dbPassword };
  }, [supabase]);

  const verifyCurrentSession = useCallback(async () => {
    if (typeof window === 'undefined') return;
    setChecking(true);

    try {
      const rawSession =
        window.sessionStorage.getItem(AUTH_STORAGE_KEY) ||
        window.localStorage.getItem(AUTH_STORAGE_KEY);

      if (!rawSession) {
        setAuthenticated(false);
        setChecking(false);
        return;
      }

      const parsed = JSON.parse(rawSession) as StoredAuthSession;
      const creds = await fetchDbCredentials();

      const expectedToken = simpleToken(creds.email, creds.password);
      const isValid =
        parsed.email?.trim().toLowerCase() === creds.email.toLowerCase() &&
        parsed.passwordHash === expectedToken;

      if (!isValid) {
        clearAdminDbSession();
        setAuthenticated(false);
      } else {
        setLoginEmail(creds.email);
        setAuthenticated(true);
      }
    } catch {
      setAuthenticated(false);
    } finally {
      setChecking(false);
    }
  }, [fetchDbCredentials]);

  useEffect(() => {
    void verifyCurrentSession();

    const handleAuthEvent = () => {
      void verifyCurrentSession();
    };

    window.addEventListener('iss-admin-auth-changed', handleAuthEvent);
    return () => {
      window.removeEventListener('iss-admin-auth-changed', handleAuthEvent);
    };
  }, [verifyCurrentSession]);

  // Intercept sidebar/header "Logout" clicks if present
  useEffect(() => {
    if (!authenticated || typeof document === 'undefined') return;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const clickable = target.closest('button, a');
      if (!clickable) return;
      const label = (clickable.textContent || '').trim().toLowerCase();
      if (label === 'logout' || label.includes('sign out')) {
        e.preventDefault();
        e.stopPropagation();
        clearAdminDbSession();
        setAuthenticated(false);
        setLoginPassword('');
        setErrorMsg('');
      }
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [authenticated]);

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const creds = await fetchDbCredentials();
      const inputEmail = loginEmail.trim().toLowerCase();
      const inputPass = loginPassword;

      if (
        inputEmail === creds.email.toLowerCase() &&
        inputPass === creds.password
      ) {
        const sessionObj: StoredAuthSession = {
          email: creds.email,
          passwordHash: simpleToken(creds.email, creds.password),
          loginAt: Date.now(),
        };
        window.sessionStorage.setItem(
          AUTH_STORAGE_KEY,
          JSON.stringify(sessionObj)
        );
        window.localStorage.setItem(
          AUTH_STORAGE_KEY,
          JSON.stringify(sessionObj)
        );
        setLoginPassword('');
        setAuthenticated(true);
      } else {
        setErrorMsg('Invalid Administrator Email or Password (Database auth failed).');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Database login error: ${err.message}`
          : 'Could not verify credentials against database.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1b0509] text-white">
        <div className="rounded-xl border border-white/15 bg-white/10 px-6 py-4 text-xs font-semibold tracking-wide backdrop-blur-md">
          Verifying database admin authentication...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#2a050c] via-[#5c0918] to-[#1a0307] px-4 py-8 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white p-6 text-[#202235] shadow-2xl">
          <div className="mb-5 rounded-xl bg-gradient-to-r from-[#650714] via-[#a10c22] to-[#650714] p-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#ffd52e]">
              Indian Soft Solution
            </p>
            <h1 className="mt-1 text-xl font-black">Admin Database Login</h1>
            <p className="mt-0.5 text-[11px] text-white/85">
              Sign in using credentials stored in database (site_settings).
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#34384b]">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@indiansoftsolution.in"
                className="w-full rounded-lg border border-[#d9dde8] bg-white px-3 py-2.5 text-xs text-[#202235] outline-none focus:border-[#a10c22]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#34384b]">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-lg border border-[#d9dde8] bg-white px-3 py-2.5 text-xs text-[#202235] outline-none focus:border-[#a10c22]"
              />
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#a10c22] px-4 py-2.5 text-xs font-extrabold text-white shadow transition hover:bg-[#7e0819] disabled:opacity-60"
            >
              {submitting ? 'Authenticating...' : 'Login to Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}