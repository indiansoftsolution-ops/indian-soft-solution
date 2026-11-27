'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

type FooterAppearanceRow = {
  footer_style: string | null;
  copyright: string | null;
  tagline: string | null;
  logo_url: string | null;
  show_social: boolean | null;
  show_back_to_top: boolean | null;
};

type FooterSiteRow = {
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  tagline: string | null;
  back_to_top: boolean | null;
};

const quickLinks = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'Services', href: '/services' },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'Testimonials', href: '/testimonials' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

const serviceLinks = [
  'Website Development',
  'Software Development',
  'ERP Solutions',
  'E-Commerce Solutions',
  'Digital Marketing & SEO',
  'IT Support & Maintenance',
];

const DEFAULT_COPYRIGHT = '© 2026 Indian Soft Solution. All Rights Reserved.';
const DEFAULT_TAGLINE = 'Innovative Ideas... Smart Solutions...';
const DEFAULT_DESCRIPTION =
  'We deliver high-quality software development, custom Web & Mobile apps, and ERP solutions to empower modern businesses.';
const DEFAULT_EMAIL = 'info@indiansoftsolution.in';
const DEFAULT_PHONE = '+91 7007283040';
const DEFAULT_ADDRESS = 'Ratsar Ballia 277123, Uttar Pradesh, India';

export default function Footer() {
  const supabase = useMemo(() => createClient(), []);

  const [footerStyle, setFooterStyle] = useState('Style 1 - Professional');
  const [copyright, setCopyright] = useState(DEFAULT_COPYRIGHT);
  const [tagline, setTagline] = useState(DEFAULT_TAGLINE);
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION);
  const [email, setEmail] = useState(DEFAULT_EMAIL);
  const [phone, setPhone] = useState(DEFAULT_PHONE);
  const [address, setAddress] = useState(DEFAULT_ADDRESS);
  const [logoUrl, setLogoUrl] = useState('');
  const [showSocial, setShowSocial] = useState(true);
  const [showBackToTop, setShowBackToTop] = useState(true);

  useEffect(() => {
    let active = true;

    const applyAppearanceSettings = (row: FooterAppearanceRow | null) => {
      if (!active || !row) return;
      if (row.footer_style) setFooterStyle(row.footer_style);
      if (typeof row.copyright === 'string' && row.copyright.trim()) {
        setCopyright(row.copyright.trim());
      }
      if (typeof row.tagline === 'string' && row.tagline.trim()) {
        setTagline(row.tagline.trim());
      }
      if (typeof row.logo_url === 'string') {
        setLogoUrl(row.logo_url);
      }
      if (typeof row.show_social === 'boolean') {
        setShowSocial(row.show_social);
      }
      if (typeof row.show_back_to_top === 'boolean') {
        setShowBackToTop(row.show_back_to_top);
      }
    };

    const applySiteSettings = (row: FooterSiteRow | null) => {
      if (!active || !row) return;
      if (typeof row.description === 'string' && row.description.trim()) {
        setDescription(row.description.trim());
      }
      if (typeof row.email === 'string' && row.email.trim()) {
        setEmail(row.email.trim());
      }
      if (typeof row.phone === 'string' && row.phone.trim()) {
        setPhone(row.phone.trim());
      }
      if (typeof row.address === 'string' && row.address.trim()) {
        setAddress(row.address.trim());
      }
      if (typeof row.tagline === 'string' && row.tagline.trim()) {
        setTagline(row.tagline.trim());
      }
      if (typeof row.back_to_top === 'boolean') {
        setShowBackToTop(row.back_to_top);
      }
    };

    const loadFooterData = async () => {
      const [appearanceRes, siteRes] = await Promise.all([
        supabase
          .from('appearance_settings')
          .select(
            'footer_style, copyright, tagline, logo_url, show_social, show_back_to_top'
          )
          .eq('id', 1)
          .maybeSingle(),
        supabase
          .from('site_settings')
          .select('description, email, phone, address, tagline, back_to_top')
          .eq('id', 1)
          .maybeSingle(),
      ]);

      applyAppearanceSettings((appearanceRes.data as FooterAppearanceRow | null) ?? null);
      applySiteSettings((siteRes.data as FooterSiteRow | null) ?? null);
    };

    void loadFooterData();

    const appearanceChannel = supabase
      .channel('footer-appearance-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appearance_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applyAppearanceSettings((payload.new as FooterAppearanceRow | null) ?? null);
        }
      )
      .subscribe();

    const siteChannel = supabase
      .channel('footer-site-settings-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'site_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applySiteSettings((payload.new as FooterSiteRow | null) ?? null);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(appearanceChannel);
      void supabase.removeChannel(siteChannel);
    };
  }, [supabase]);

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const normalizedStyle = footerStyle.toLowerCase();
  const isDarkStyle = normalizedStyle.includes('dark');
  const isSimpleStyle = normalizedStyle.includes('simple');

  const footerClasses = isSimpleStyle
    ? 'border-t border-slate-200 bg-[#f8fafc] px-5 pb-5 pt-8 text-slate-800'
    : isDarkStyle
      ? 'border-t border-slate-800 bg-gradient-to-b from-[#141824] to-[#090b10] px-5 pb-5 pt-8 text-white'
      : 'bg-gradient-to-b from-[#470812] to-[#26040a] px-5 pb-5 pt-8 text-white';

  const dividerBorder = isSimpleStyle ? 'border-slate-200' : 'border-white/20';
  const headingColor = isSimpleStyle ? 'text-[#8e0019]' : 'text-[#ffd15c]';
  const linkColor = isSimpleStyle
    ? 'text-slate-600 hover:text-[#8e0019]'
    : 'text-white/80 hover:text-[#ffd15c]';
  const bodyTextColor = isSimpleStyle ? 'text-slate-600' : 'text-white/70';
  const taglineColor = isSimpleStyle ? 'text-slate-500' : 'text-[#f3dca7]';
  const socialBtnClasses = isSimpleStyle
    ? 'bg-slate-200/80 text-slate-700 hover:bg-[#8e0019] hover:text-white'
    : 'bg-white/10 text-white hover:-translate-y-1 hover:bg-[#f3bd48] hover:text-[#3d0f19]';
  const bottomBarColor = isSimpleStyle ? 'text-slate-500' : 'text-white/65';
  const sanitizedPhoneHref = phone.replace(/[^+\d]/g, '') || '+917007283040';

  return (
    <footer
      data-footer-style={footerStyle}
      className={`relative overflow-hidden transition-colors ${footerClasses}`}
    >
      {/* Font Awesome CDN icons */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      <div
        className={`relative mx-auto grid max-w-[1440px] grid-cols-1 gap-8 border-b pb-7 sm:grid-cols-2 lg:grid-cols-5 ${dividerBorder}`}
      >
        {/* Brand information */}
        <div className="lg:col-span-2">
          <Link href="/" className="inline-flex items-center gap-3">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Indian Soft Solution Logo"
                className="h-12 w-auto max-w-[140px] rounded-lg bg-white/95 p-1.5 object-contain shadow"
              />
            ) : (
              <div
                className={`flex h-14 w-16 shrink-0 items-center justify-center rounded-full border-2 text-2xl font-black italic tracking-tighter shadow-[0_0_18px_rgba(243,189,72,.15)] ${
                  isSimpleStyle
                    ? 'border-[#8e0019] bg-[#8e0019] text-white'
                    : 'border-[#f3bd48] text-white'
                }`}
              >
                ISS
              </div>
            )}

            <div>
              <p
                className={`text-xl font-extrabold leading-tight sm:text-2xl ${
                  isSimpleStyle ? 'text-slate-900' : 'text-white'
                }`}
              >
                Indian Soft Solution
              </p>
              <p className={`mt-1 text-[10px] font-medium sm:text-[11px] ${taglineColor}`}>
                {tagline}
              </p>
            </div>
          </Link>

          <p className={`mt-4 max-w-sm text-xs leading-relaxed sm:text-sm ${bodyTextColor}`}>
            {description}
          </p>

          {showSocial && (
            <div className="mt-5 flex items-center gap-3 text-base">
              <a
                href="#"
                aria-label="Facebook"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition ${socialBtnClasses}`}
              >
                <i className="fa-brands fa-facebook-f" />
              </a>
              <a
                href="#"
                aria-label="YouTube"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition ${socialBtnClasses}`}
              >
                <i className="fa-brands fa-youtube" />
              </a>
              <a
                href="#"
                aria-label="LinkedIn"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition ${socialBtnClasses}`}
              >
                <i className="fa-brands fa-linkedin-in" />
              </a>
              <a
                href="#"
                aria-label="Instagram"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition ${socialBtnClasses}`}
              >
                <i className="fa-brands fa-instagram" />
              </a>
            </div>
          )}
        </div>

        {/* Quick links */}
        <div>
          <h3 className={`mb-4 text-sm font-extrabold ${headingColor}`}>
            Quick Links
          </h3>

          <ul className={`space-y-2.5 text-xs ${linkColor}`}>
            {quickLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group inline-flex items-center transition hover:translate-x-1"
                >
                  <i
                    className={`fa-solid fa-angle-right mr-2 text-[9px] ${
                      isSimpleStyle ? 'text-[#8e0019]' : 'text-[#ffd15c]'
                    }`}
                  />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Services */}
        <div>
          <h3 className={`mb-4 text-sm font-extrabold ${headingColor}`}>
            Our Services
          </h3>

          <ul className={`space-y-2.5 text-xs ${linkColor}`}>
            {serviceLinks.map((service) => (
              <li key={service}>
                <Link
                  href="/services"
                  className="group inline-flex items-start transition hover:translate-x-1"
                >
                  <i
                    className={`fa-solid fa-angle-right mr-2 mt-0.5 text-[9px] ${
                      isSimpleStyle ? 'text-[#8e0019]' : 'text-[#ffd15c]'
                    }`}
                  />
                  <span>{service}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact information */}
        <div>
          <h3 className={`mb-4 text-sm font-extrabold ${headingColor}`}>
            Contact Info
          </h3>

          <ul className={`space-y-3 text-xs leading-relaxed ${linkColor}`}>
            <li>
              <a
                href={`tel:${sanitizedPhoneHref}`}
                className="flex items-start gap-2 transition"
              >
                <i
                  className={`fa-solid fa-phone mt-0.5 ${
                    isSimpleStyle ? 'text-[#8e0019]' : 'text-[#ffd15c]'
                  }`}
                />
                <span>{phone}</span>
              </a>
            </li>

            <li>
              <a
                href={`mailto:${email}`}
                className="flex items-start gap-2 transition"
              >
                <i
                  className={`fa-solid fa-envelope mt-0.5 ${
                    isSimpleStyle ? 'text-[#8e0019]' : 'text-[#ffd15c]'
                  }`}
                />
                <span className="break-all">{email}</span>
              </a>
            </li>

            <li className="flex items-start gap-2">
              <i
                className={`fa-solid fa-location-dot mt-0.5 ${
                  isSimpleStyle ? 'text-[#8e0019]' : 'text-[#ffd15c]'
                }`}
              />
              <span>{address}</span>
            </li>
          </ul>

          <Link
            href="/contact"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ffdc70] to-[#e9a927] px-4 py-2.5 text-[11px] font-extrabold text-[#35100f] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            Contact Us <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
      </div>

      {/* Copyright & Back to Top */}
      <div
        className={`mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 pt-4 text-center text-[10px] sm:flex-row sm:text-left ${bottomBarColor}`}
      >
        <p>{copyright}</p>

        <div className="flex items-center gap-4">
          <p>
            Designed with <span className="text-red-400">♥</span> for a Better
            Digital Tomorrow
          </p>

          {showBackToTop && (
            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              title="Back to top"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                isSimpleStyle
                  ? 'bg-[#8e0019] text-white hover:bg-[#6f0014]'
                  : 'bg-[#f3bd48] text-[#35100f] hover:bg-[#ffd66b]'
              }`}
            >
              <i className="fa-solid fa-arrow-up" />
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
