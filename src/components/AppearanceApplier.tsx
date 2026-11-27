'use client';

import { useEffect, useMemo, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

type AppearanceSettingsRow = {
  theme_mode: 'light' | 'dark' | 'auto' | null;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  custom_css: string | null;
  favicon_url: string | null;
};

function resolveDarkMode(mode: string | null | undefined): boolean {
  if (mode === 'dark') return true;
  if (mode === 'auto' && typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export default function AppearanceApplier() {
  const supabase = useMemo(() => createClient(), []);
  const latestSettingsRef = useRef<AppearanceSettingsRow | null>(null);

  useEffect(() => {
    let active = true;

    const applyAppearance = (row: AppearanceSettingsRow | null) => {
      if (!active || typeof document === 'undefined') return;

      latestSettingsRef.current = row;

      const mode = row?.theme_mode ?? 'auto';
      const isDark = resolveDarkMode(mode);
      const root = document.documentElement;

      root.dataset.themeMode = mode;
      root.dataset.theme = isDark ? 'dark' : 'light';
      root.classList.toggle('dark', isDark);
      root.style.colorScheme = isDark ? 'dark' : 'light';

      if (row?.primary_color) {
        root.style.setProperty('--primary-color', row.primary_color);
      }
      if (row?.secondary_color) {
        root.style.setProperty('--secondary-color', row.secondary_color);
      }
      if (row?.accent_color) {
        root.style.setProperty('--accent-color', row.accent_color);
      }

      if (row?.favicon_url) {
        let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = row.favicon_url;
      }

      const styleId = 'iss-dynamic-appearance-css';
      let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
      }

      const darkModeOverrides = isDark
        ? `
        html.dark body,
        html.dark main {
          background-color: #0d1117 !important;
          color: #f3f4f6 !important;
        }
        html.dark section,
        html.dark article,
        html.dark nav,
        html.dark header,
        html.dark footer,
        html.dark .bg-white,
        html.dark .bg-\\[\\#fff\\],
        html.dark .bg-\\[\\#fffaf5\\],
        html.dark .bg-\\[\\#fff9f3\\],
        html.dark .bg-\\[\\#fffdfd\\],
        html.dark .bg-\\[\\#fff3e7\\],
        html.dark .bg-\\[\\#fff1e6\\],
        html.dark .bg-\\[\\#f7f3f2\\] {
          background-color: #161b22 !important;
          color: #f3f4f6 !important;
          border-color: #262c36 !important;
        }
        html.dark .text-\\[\\#171116\\],
        html.dark .text-\\[\\#27151a\\],
        html.dark .text-\\[\\#28151a\\],
        html.dark .text-\\[\\#21151a\\],
        html.dark .text-\\[\\#101014\\],
        html.dark .text-\\[\\#28252a\\],
        html.dark .text-\\[\\#4b101c\\],
        html.dark .text-\\[\\#4b2730\\],
        html.dark .text-gray-700,
        html.dark .text-gray-600 {
          color: #e5e7eb !important;
        }
        `
        : '';

      styleEl.textContent = `${darkModeOverrides}\n${row?.custom_css || ''}`;
    };

    const mediaQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const handleSystemThemeChange = () => {
      const currentRow = latestSettingsRef.current;
      if ((currentRow?.theme_mode ?? 'auto') === 'auto') {
        applyAppearance(currentRow);
      }
    };

    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleSystemThemeChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleSystemThemeChange);
      }
    }

    const loadAndApply = async () => {
      const { data } = await supabase
        .from('appearance_settings')
        .select(
          'theme_mode, primary_color, secondary_color, accent_color, custom_css, favicon_url'
        )
        .eq('id', 1)
        .maybeSingle();

      applyAppearance((data as AppearanceSettingsRow | null) ?? null);
    };

    void loadAndApply();

    const channel = supabase
      .channel('appearance-settings-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appearance_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applyAppearance((payload.new as AppearanceSettingsRow | null) ?? null);
        }
      )
      .subscribe();

    return () => {
      active = false;
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleSystemThemeChange);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(handleSystemThemeChange);
        }
      }
      void supabase.removeChannel(channel);
    };
  }, [supabase]);

  return null;
}