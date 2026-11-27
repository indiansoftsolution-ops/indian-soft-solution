'use client';

import { useEffect, useMemo, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

function getPageTitleFromPath(pathname: string): string {
  if (!pathname || pathname === '/') return 'Home';
  const clean = pathname.replace(/^\/+|\/+$/g, '');
  const firstSegment = clean.split('/')[0] || 'Home';
  return firstSegment
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function detectDeviceType(): 'Desktop' | 'Mobile' | 'Tablet' {
  if (typeof window === 'undefined') return 'Desktop';
  const width = window.innerWidth;
  if (width < 768) return 'Mobile';
  if (width < 1024) return 'Tablet';
  return 'Desktop';
}

function detectTrafficSource(): { sourceName: string; dotColor: string } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { sourceName: 'Direct Traffic', dotColor: '#19bd75' };
  }

  const ref = document.referrer.trim();
  const currentHost = window.location.hostname.toLowerCase();

  if (!ref) {
    return { sourceName: 'Direct Traffic', dotColor: '#19bd75' };
  }

  try {
    const refUrl = new URL(ref);
    const refHost = refUrl.hostname.toLowerCase();

    if (refHost === currentHost) {
      return { sourceName: 'Direct Traffic', dotColor: '#19bd75' };
    }
    if (refHost.includes('google.')) {
      return { sourceName: 'Google Organic Search', dotColor: '#2687f5' };
    }
    if (
      refHost.includes('facebook.') ||
      refHost.includes('fb.') ||
      refHost.includes('instagram.') ||
      refHost.includes('linkedin.') ||
      refHost.includes('t.co') ||
      refHost.includes('twitter.') ||
      refHost.includes('x.com') ||
      refHost.includes('youtube.')
    ) {
      return { sourceName: 'Social Media', dotColor: '#ff9b20' };
    }

    return { sourceName: 'Referrals', dotColor: '#b52cf1' };
  } catch {
    return { sourceName: 'Referrals', dotColor: '#b52cf1' };
  }
}

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);
  const lastTrackedPathRef = useRef<string>('');
  const lastTrackedTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!pathname) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

    const now = Date.now();
    if (
      lastTrackedPathRef.current === pathname &&
      now - lastTrackedTimeRef.current < 2000
    ) {
      return;
    }

    lastTrackedPathRef.current = pathname;
    lastTrackedTimeRef.current = now;

    const pageTitle = getPageTitleFromPath(pathname);
    const deviceType = detectDeviceType();
    const { sourceName, dotColor } = detectTrafficSource();

    const payload = {
      event_text: `Page visit: ${pageTitle} (${pathname})`,
      page_path: pathname,
      page_title: pageTitle,
      source_name: sourceName,
      device_type: deviceType,
      dot_color: dotColor,
    };

    const insertVisit = async () => {
      const { error } = await supabase
        .from('analytics_events')
        .insert(payload);

      if (error && process.env.NODE_ENV !== 'production') {
        console.warn('[AnalyticsTracker] Insert failed:', error.message);
      }
    };

    void insertVisit();
  }, [pathname, supabase]);

  return null;
}