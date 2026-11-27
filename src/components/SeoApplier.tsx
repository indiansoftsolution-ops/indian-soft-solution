'use client';

import { useEffect, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';

type SeoSettingsRow = {
  meta_title: string | null;
  meta_description: string | null;
  keywords: string | null;
  analytics_id: string | null;
};

function upsertMetaTag(name: string, content: string) {
  if (typeof document === 'undefined' || !content.trim()) return;

  let meta = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = name;
    document.head.appendChild(meta);
  }
  meta.content = content.trim();
}

function injectGoogleAnalytics(analyticsId: string) {
  if (typeof document === 'undefined') return;
  const cleanId = analyticsId.trim();

  if (
    !cleanId ||
    cleanId.toUpperCase() === 'G-XXXXXXXXXX' ||
    !/^[A-Za-z0-9_-]+$/.test(cleanId)
  ) {
    return;
  }

  const scriptId = 'iss-ga-gtag-script';
  const inlineId = 'iss-ga-inline-config';

  if (!document.getElementById(scriptId)) {
    const extScript = document.createElement('script');
    extScript.id = scriptId;
    extScript.async = true;
    extScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      cleanId
    )}`;
    document.head.appendChild(extScript);
  }

  if (!document.getElementById(inlineId)) {
    const inlineScript = document.createElement('script');
    inlineScript.id = inlineId;
    inlineScript.textContent = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){window.dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${cleanId}');
    `;
    document.head.appendChild(inlineScript);
  }
}

export default function SeoApplier() {
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let active = true;

    const applySeoRow = (row: SeoSettingsRow | null) => {
      if (!active || !row || typeof document === 'undefined') return;

      if (typeof row.meta_title === 'string' && row.meta_title.trim()) {
        document.title = row.meta_title.trim();
      }
      if (typeof row.meta_description === 'string' && row.meta_description.trim()) {
        upsertMetaTag('description', row.meta_description);
      }
      if (typeof row.keywords === 'string' && row.keywords.trim()) {
        upsertMetaTag('keywords', row.keywords);
      }
      if (typeof row.analytics_id === 'string' && row.analytics_id.trim()) {
        injectGoogleAnalytics(row.analytics_id);
      }
    };

    const loadSeo = async () => {
      const { data } = await supabase
        .from('site_settings')
        .select('meta_title, meta_description, keywords, analytics_id')
        .eq('id', 1)
        .maybeSingle();

      applySeoRow((data as SeoSettingsRow | null) ?? null);
    };

    void loadSeo();

    const channel = supabase
      .channel('seo-settings-live-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'site_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applySeoRow((payload.new as SeoSettingsRow | null) ?? null);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase]);

  return null;
}