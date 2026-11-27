'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type HeaderAppearanceRow = {
  header_style: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  show_social: boolean | null;
};

export default function Header() {
  const supabase = useMemo(() => createClient(), []);
  const [headerStyle, setHeaderStyle] = useState('Style 1 - Modern');
  const [showSocial, setShowSocial] = useState(true);

  useEffect(() => {
    let active = true;

    const applyRow = (row: HeaderAppearanceRow | null) => {
      if (!active || !row) return;
      if (row.header_style) setHeaderStyle(row.header_style);
      if (typeof row.show_social === 'boolean') setShowSocial(row.show_social);
    };

    const loadHeaderSettings = async () => {
      const { data } = await supabase
        .from('appearance_settings')
        .select('header_style, primary_color, secondary_color, show_social')
        .eq('id', 1)
        .maybeSingle();

      applyRow((data as HeaderAppearanceRow | null) ?? null);
    };

    void loadHeaderSettings();

    const channel = supabase
      .channel('top-header-appearance-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appearance_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applyRow((payload.new as HeaderAppearanceRow | null) ?? null);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase]);

  const isClassic = headerStyle.toLowerCase().includes('classic');
  const isMinimal = headerStyle.toLowerCase().includes('minimal');

  const topBarClasses = isClassic
    ? 'border-b-2 border-[#EBA834] bg-[#4A0814] text-[#FFF8E7]'
    : isMinimal
      ? 'border-b border-gray-200 bg-[#2A060D] text-white/90'
      : 'border-b border-[#3d0f19] bg-[#650817] text-white';

  return (
    <>
      {/* Font Awesome CDN icons */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      <div className={`relative z-[60] w-full px-4 py-2 transition-colors sm:px-6 ${topBarClasses}`}>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-5 gap-y-2">
          {/* Contact details */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-medium sm:text-[11px]">
            <a
              href="mailto:info@indiansoftsolution.in"
              className="flex items-center gap-2 transition-colors duration-200 hover:text-[#ffd15c]"
            >
              <i className="fa-solid fa-envelope text-[12px] text-[#ffd15c]" />
              <span>info@indiansoftsolution.in</span>
            </a>

            <a
              href="tel:+917007283040"
              className="flex items-center gap-2 transition-colors duration-200 hover:text-[#ffd15c]"
            >
              <i className="fa-solid fa-phone text-[11px] text-[#ffd15c]" />
              <span>+91 7007283040</span>
            </a>
          </div>

          {/* Business hours and social links */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-medium sm:text-[11px]">
            <span className="flex items-center gap-2">
              <i className="fa-regular fa-clock text-[12px] text-[#ffd15c]" />
              <span>Mon - Sat: 9:00 AM - 7:00 PM</span>
            </span>

            {showSocial && (
              <div className="flex items-center gap-3 border-l border-white/20 pl-4 text-[13px] sm:gap-3.5">
                <a
                  href="#"
                  aria-label="Facebook"
                  className="transition-colors duration-200 hover:text-[#ffd15c]"
                >
                  <i className="fa-brands fa-facebook" />
                </a>
                <a
                  href="#"
                  aria-label="YouTube"
                  className="transition-colors duration-200 hover:text-[#ffd15c]"
                >
                  <i className="fa-brands fa-youtube" />
                </a>
                <a
                  href="#"
                  aria-label="LinkedIn"
                  className="transition-colors duration-200 hover:text-[#ffd15c]"
                >
                  <i className="fa-brands fa-linkedin-in" />
                </a>
                <a
                  href="#"
                  aria-label="Instagram"
                  className="transition-colors duration-200 hover:text-[#ffd15c]"
                >
                  <i className="fa-brands fa-instagram" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}