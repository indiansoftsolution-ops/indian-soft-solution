'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type QuickSettingsRow = {
  maintenance: boolean | null;
  coming_soon: boolean | null;
  whatsapp: boolean | null;
  website_title: string | null;
  email: string | null;
  phone: string | null;
};

type AppearanceLogoRow = {
  logo_url: string | null;
  favicon_url: string | null;
};

function syncWhatsappDomVisibility(enabled: boolean) {
  if (typeof document === 'undefined') return;

  document.body.dataset.whatsappEnabled = enabled ? 'true' : 'false';

  const candidates = document.querySelectorAll<HTMLElement>(
    [
      'a[href*="wa.me"]',
      'a[href*="whatsapp.com"]',
      '[data-whatsapp-widget]',
      '[class*="whatsapp"]',
      '[id*="whatsapp"]',
      'button',
      'a',
      'div',
    ].join(',')
  );

  candidates.forEach((el) => {
    // Do not touch the Settings toggle switch or admin panels
    if (el.closest('[role="switch"]') || el.closest('[data-settings-keep="true"]')) {
      return;
    }

    const href = (el.getAttribute('href') || '').toLowerCase();
    const aria = (el.getAttribute('aria-label') || '').toLowerCase();
    const title = (el.getAttribute('title') || '').toLowerCase();
    const text = (el.textContent || '').toLowerCase();
    const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    const id = (el.id || '').toLowerCase();

    const isWhatsappLink =
      href.includes('wa.me') || href.includes('whatsapp.com');
    const isWhatsappWidget =
      el.hasAttribute('data-whatsapp-widget') ||
      cls.includes('whatsapp') ||
      id.includes('whatsapp') ||
      aria.includes('whatsapp') ||
      title.includes('whatsapp') ||
      (text.includes('chat on whatsapp') && text.length < 120);

    if (!isWhatsappLink && !isWhatsappWidget) return;

    // If a child inside a fixed floating container matched, hide the outer fixed/floating wrapper if small
    const target =
      (el.closest('.fixed, [class*="fixed"]') as HTMLElement | null) || el;

    if (!enabled) {
      if (!target.dataset.prevDisplay) {
        target.dataset.prevDisplay = target.style.display || '';
      }
      target.style.setProperty('display', 'none', 'important');
    } else if (target.dataset.prevDisplay !== undefined) {
      target.style.display = target.dataset.prevDisplay;
      delete target.dataset.prevDisplay;
    }
  });
}

export default function MaintenanceGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);
  const pathname = usePathname();

  const [maintenance, setMaintenance] = useState(false);
  const [comingSoon, setComingSoon] = useState(false);
  const [whatsapp, setWhatsapp] = useState(true);
  const [siteTitle, setSiteTitle] = useState('Indian Soft Solution');
  const [email, setEmail] = useState('info@indiansoftsolution.in');
  const [phone, setPhone] = useState('+91 7007283040');
  const [logoUrl, setLogoUrl] = useState('');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [imgError, setImgError] = useState(false);

  const isAdminRoute =
    pathname?.startsWith('/admin') || pathname?.startsWith('/dashboard');

  useEffect(() => {
    let active = true;

    const applySiteRow = (row: QuickSettingsRow | null) => {
      if (!active || !row) return;
      if (typeof row.maintenance === 'boolean') setMaintenance(row.maintenance);
      if (typeof row.coming_soon === 'boolean') setComingSoon(row.coming_soon);
      if (typeof row.whatsapp === 'boolean') setWhatsapp(row.whatsapp);
      if (typeof row.website_title === 'string' && row.website_title.trim()) {
        setSiteTitle(row.website_title.trim());
      }
      if (typeof row.email === 'string' && row.email.trim()) {
        setEmail(row.email.trim());
      }
      if (typeof row.phone === 'string' && row.phone.trim()) {
        setPhone(row.phone.trim());
      }
    };

    const applyAppearanceRow = (row: AppearanceLogoRow | null) => {
      if (!active || !row) return;
      setImgError(false);
      if (typeof row.logo_url === 'string') {
        setLogoUrl(row.logo_url.trim());
      }
      if (typeof row.favicon_url === 'string') {
        setFaviconUrl(row.favicon_url.trim());
      }
    };

    const loadGuardData = async () => {
      const [siteRes, appearanceRes] = await Promise.all([
        supabase
          .from('site_settings')
          .select(
            'maintenance, coming_soon, whatsapp, website_title, email, phone'
          )
          .eq('id', 1)
          .maybeSingle(),
        supabase
          .from('appearance_settings')
          .select('logo_url, favicon_url')
          .eq('id', 1)
          .maybeSingle(),
      ]);

      applySiteRow((siteRes.data as QuickSettingsRow | null) ?? null);
      applyAppearanceRow((appearanceRes.data as AppearanceLogoRow | null) ?? null);
    };

    void loadGuardData();

    const siteChannel = supabase
      .channel('quick-settings-guard-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'site_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applySiteRow((payload.new as QuickSettingsRow | null) ?? null);
        }
      )
      .subscribe();

    const appearanceChannel = supabase
      .channel('guard-appearance-logo-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appearance_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applyAppearanceRow((payload.new as AppearanceLogoRow | null) ?? null);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(siteChannel);
      void supabase.removeChannel(appearanceChannel);
    };
  }, [supabase]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const shouldShowWhatsapp = isAdminRoute ? true : whatsapp;
    syncWhatsappDomVisibility(shouldShowWhatsapp);

    const observer = new MutationObserver(() => {
      syncWhatsappDomVisibility(shouldShowWhatsapp);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
    };
  }, [whatsapp, isAdminRoute]);

  if (!isAdminRoute && (maintenance || comingSoon)) {
    const isMaintenance = maintenance;
    const brandImageSrc = (!imgError && (logoUrl || faviconUrl)) || '';

    return (
      <div className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-gradient-to-br from-[#2a050c] via-[#5c0918] to-[#1d0308] px-4 text-white">
        <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-white/10 p-8 text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#ffd52e] p-2 text-[#2a050c] shadow-lg">
            {brandImageSrc ? (
              <img
                src={brandImageSrc}
                alt={`${siteTitle} Logo`}
                onError={() => setImgError(true)}
                className="h-full w-full rounded-full object-contain"
              />
            ) : (
              <span className="text-xl font-black italic tracking-tighter text-[#2a050c]">
                ISS
              </span>
            )}
          </div>

          <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#ffd52e]">
            {siteTitle}
          </p>

          <h1 className="mt-2 text-2xl font-black sm:text-3xl">
            {isMaintenance
              ? 'Website Under Maintenance'
              : 'Something Big Is Coming Soon'}
          </h1>

          <p className="mt-3 text-xs leading-relaxed text-white/80 sm:text-sm">
            {isMaintenance
              ? 'We are currently performing scheduled upgrades and maintenance to improve your experience. Please check back shortly.'
              : 'We are putting the finishing touches on our updated platform. Stay tuned!'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
            <a
              href={`mailto:${email}`}
              className="rounded-full bg-[#ffd52e] px-5 py-2.5 font-extrabold text-[#2a050c] transition hover:bg-[#ffe169]"
            >
              {email}
            </a>
            <a
              href={`tel:${phone.replace(/[^+\d]/g, '') || '+917007283040'}`}
              className="rounded-full border border-white/25 bg-white/10 px-5 py-2.5 font-bold text-white transition hover:bg-white/20"
            >
              {phone}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <style jsx global>{`
        body[data-whatsapp-enabled='false'] a[href*='wa.me'],
        body[data-whatsapp-enabled='false'] a[href*='whatsapp.com'],
        body[data-whatsapp-enabled='false'] [data-whatsapp-widget='true'],
        body[data-whatsapp-enabled='false'] [class*='whatsapp'],
        body[data-whatsapp-enabled='false'] [id*='whatsapp'] {
          display: none !important;
        }
      `}</style>
      {children}
    </>
  );
}