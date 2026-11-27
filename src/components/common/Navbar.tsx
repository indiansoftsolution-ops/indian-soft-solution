'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface NavbarProps {
  onOpenQuoteModal?: () => void
}

type NavbarAppearanceRow = {
  header_style: string | null
  sticky_header: boolean | null
  show_search: boolean | null
  show_cart: boolean | null
  logo_url: string | null
  tagline: string | null
}

type SearchSuggestion = {
  id: string
  title: string
  subtitle: string
  href: string
  kind: 'Service' | 'Page'
  icon: string
}

const serviceGroups = [
  {
    title: 'Website Solutions',
    icon: 'fa-solid fa-globe',
    services: [
      { name: 'Website Development', slug: 'website-development' },
      { name: 'E-Commerce Solutions', slug: 'e-commerce-solutions' },
      { name: 'Business Websites', slug: 'business-websites' },
      { name: 'Portfolio Websites', slug: 'portfolio-websites' },
      { name: 'Landing Pages', slug: 'landing-pages' },
    ],
  },
  {
    title: 'Software Solutions',
    icon: 'fa-solid fa-laptop-code',
    services: [
      { name: 'Software Development', slug: 'software-development' },
      { name: 'ERP Solutions', slug: 'erp-solutions' },
      { name: 'Custom Software', slug: 'custom-software' },
      { name: 'CRM & Business Tools', slug: 'crm-business-tools' },
      { name: 'Cloud Solutions', slug: 'cloud-solutions' },
    ],
  },
  {
    title: 'Digital Solutions',
    icon: 'fa-solid fa-mobile-screen-button',
    services: [
      { name: 'Mobile App Development', slug: 'mobile-app-development' },
      { name: 'UI/UX Design', slug: 'ui-ux-design' },
      { name: 'Digital Marketing', slug: 'digital-marketing' },
      { name: 'SEO Services', slug: 'seo-services' },
      { name: 'Social Media Marketing', slug: 'social-media-marketing' },
    ],
  },
]

const navLinks = [
  { name: 'Home', href: '/' },
  { name: 'About Us', href: '/about' },
  { name: 'Portfolio', href: '/portfolio' },
  { name: 'Testimonials', href: '/testimonials' },
  { name: 'Blog', href: '/blog' },
  { name: 'Contact', href: '/contact' },
]

function buildServiceHref(slug: string, name?: string, groupTitle?: string) {
  const params = new URLSearchParams()
  if (name) params.set('service', name)
  if (groupTitle) params.set('group', groupTitle)
  params.set('slug', slug)
  return `/services?${params.toString()}`
}

const allSuggestions: SearchSuggestion[] = [
  ...serviceGroups.flatMap((group) =>
    group.services.map((service) => ({
      id: `svc-${service.slug}`,
      title: service.name,
      subtitle: group.title,
      href: buildServiceHref(service.slug, service.name, group.title),
      kind: 'Service' as const,
      icon: group.icon,
    }))
  ),
  ...navLinks.map((link) => ({
    id: `page-${link.href}`,
    title: link.name,
    subtitle: 'Page',
    href: link.href,
    kind: 'Page' as const,
    icon: 'fa-solid fa-compass',
  })),
]

function getSafeLogoUrl(url?: string | null): string {
  const clean = (url || '').trim()
  if (!clean) return ''
  const lower = clean.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return ''
  }
  return clean
}

export default function Navbar({ onOpenQuoteModal }: NavbarProps) {
  const supabase = useMemo(() => createClient(), [])

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [servicesOpen, setServicesOpen] = useState(false)
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false)

  const [headerStyle, setHeaderStyle] = useState('Style 1 - Modern')
  const [stickyHeader, setStickyHeader] = useState(true)
  const [showSearch, setShowSearch] = useState(false)
  const [showCart, setShowCart] = useState(true)
  const [logoUrl, setLogoUrl] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)
  const [tagline, setTagline] = useState('Innovative Ideas... Smart Solutions...')

  const desktopSearchRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    let active = true

    const applyAppearance = (row: NavbarAppearanceRow | null) => {
      if (!active || !row) return
      if (row.header_style) setHeaderStyle(row.header_style)
      if (typeof row.sticky_header === 'boolean') setStickyHeader(row.sticky_header)
      if (typeof row.show_search === 'boolean') setShowSearch(row.show_search)
      if (typeof row.show_cart === 'boolean') setShowCart(row.show_cart)
      if (typeof row.logo_url === 'string') {
        const cleaned = getSafeLogoUrl(row.logo_url)
        setLogoUrl(cleaned)
        setLogoFailed(false)
      }
      if (row.tagline) setTagline(row.tagline)
    }

    const loadNavbarSettings = async () => {
      const { data } = await supabase
        .from('appearance_settings')
        .select('header_style, sticky_header, show_search, show_cart, logo_url, tagline')
        .eq('id', 1)
        .maybeSingle()

      applyAppearance((data as NavbarAppearanceRow | null) ?? null)
    }

    void loadNavbarSettings()

    const channel = supabase
      .channel('navbar-appearance-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appearance_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          applyAppearance((payload.new as NavbarAppearanceRow | null) ?? null)
        }
      )
      .subscribe()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [supabase])

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        desktopSearchRef.current &&
        !desktopSearchRef.current.contains(e.target as Node)
      ) {
        setSearchDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const matchedSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) {
      return allSuggestions.filter((item) => item.kind === 'Service').slice(0, 6)
    }

    return allSuggestions
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.href.toLowerCase().includes(q)
      )
      .slice(0, 7)
  }, [searchQuery])

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname === href || pathname.startsWith(href + '/')
  }

  const servicesActive =
    pathname === '/services' || pathname.startsWith('/services/')

  const handleQuoteClick = () => {
    setMobileMenuOpen(false)
    setServicesOpen(false)
    setSearchDropdownOpen(false)

    if (onOpenQuoteModal) {
      onOpenQuoteModal()
    } else {
      router.push('/contact')
    }
  }

  const handleServicesButtonClick = () => {
    setServicesOpen(false)
    setSearchDropdownOpen(false)
    router.push('/services')
  }

  const handleSelectSuggestion = (href: string) => {
    setSearchQuery('')
    setSearchDropdownOpen(false)
    setMobileMenuOpen(false)
    router.push(href)
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    setSearchDropdownOpen(false)
    setMobileMenuOpen(false)

    if (!trimmed) {
      router.push('/services')
      return
    }

    if (matchedSuggestions.length > 0) {
      setSearchQuery('')
      router.push(matchedSuggestions[0].href)
      return
    }

    setSearchQuery('')
    router.push(`/services?service=${encodeURIComponent(trimmed)}`)
  }

  const isClassic = headerStyle.toLowerCase().includes('classic')
  const isMinimal = headerStyle.toLowerCase().includes('minimal')

  const navSurfaceClasses = isClassic
    ? 'bg-[#FFFDF7] border-b-2 border-[#EBA834] shadow-md'
    : isMinimal
      ? 'bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-none'
      : 'bg-white border-b border-gray-100 shadow-sm'

  const linkPillClasses = (active: boolean) => {
    if (active) {
      return isClassic
        ? 'bg-[#5A1827] text-[#FFD66B] shadow-md ring-1 ring-[#EBA834]'
        : 'bg-[#8F1025] text-white shadow-md'
    }
    return isClassic
      ? 'text-[#3D1820] hover:bg-[#FBF1D5] hover:text-[#8F1025]'
      : 'text-[#4B2730] hover:bg-[#FFF3F0] hover:text-[#A20F27]'
  }

  const showCustomLogo = Boolean(logoUrl) && !logoFailed

  return (
    <nav
      data-header-style={headerStyle}
      className={`${stickyHeader ? 'sticky top-0' : 'relative'} z-50 w-full transition-all ${navSurfaceClasses}`}
    >
      <div className="max-w-[1400px] mx-auto px-4 md:px-6">
        {/* MAIN NAVBAR */}
        <div
          className={`${
            isClassic ? 'h-[78px]' : isMinimal ? 'h-[64px]' : 'h-[70px]'
          } flex items-center justify-between gap-3`}
        >
          {/* LOGO */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            {showCustomLogo ? (
              <img
                key={logoUrl}
                src={logoUrl}
                alt="Indian Soft Solution Logo"
                onError={() => setLogoFailed(true)}
                className="h-11 md:h-12 w-auto max-w-[170px] object-contain"
              />
            ) : (
              <div className="relative w-[95px] md:w-[110px] h-[52px] flex items-center justify-center">
                <span
                  className="text-[42px] md:text-[46px] font-black italic tracking-[-5px] text-[#5A1827] leading-none"
                  style={{ textShadow: '1px 1px 0 #EBA834' }}
                >
                  ISS
                </span>

                <span className="absolute top-[5px] left-[17px] w-[42px] h-[5px] bg-[#EBA834] rounded-full -rotate-[30deg]" />

                <span className="absolute bottom-[4px] left-[15px] w-[65px] h-[3px] bg-[#A20F27] rounded-full -rotate-[12deg]" />
              </div>
            )}

            {!isMinimal && (
              <>
                <div
                  className={`hidden sm:block w-[2px] h-[45px] ${
                    isClassic
                      ? 'bg-[#EBA834]'
                      : 'bg-gradient-to-b from-[#EBA834] via-[#A20F27] to-[#5A1827]'
                  }`}
                />

                <div className="flex flex-col justify-center">
                  <span className="text-[17px] md:text-[23px] font-black text-[#5A1827] leading-tight whitespace-nowrap group-hover:text-[#A20F27] transition">
                    Indian Soft Solution
                  </span>

                  <span className="text-[9px] md:text-[10px] text-gray-600 font-semibold mt-1 whitespace-nowrap">
                    {tagline}
                  </span>
                </div>
              </>
            )}
          </Link>

          {/* DESKTOP NAVIGATION */}
          <div className="hidden lg:flex items-center gap-1 xl:gap-1.5">
            {navLinks.slice(0, 2).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 xl:px-3.5 py-2 text-xs xl:text-[13px] font-bold whitespace-nowrap transition-all ${
                  isClassic ? 'rounded-md' : 'rounded-xl'
                } ${linkPillClasses(isActive(link.href))}`}
              >
                {link.name}
              </Link>
            ))}

            {/* SERVICES MEGA MENU */}
            <div
              className="relative"
              onMouseEnter={() => setServicesOpen(true)}
              onMouseLeave={() => setServicesOpen(false)}
            >
              <button
                type="button"
                onClick={handleServicesButtonClick}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setServicesOpen(false)
                }}
                aria-expanded={servicesOpen}
                aria-haspopup="true"
                className={`flex items-center gap-2 px-3 xl:px-3.5 py-2 text-xs xl:text-[13px] font-bold whitespace-nowrap transition-all ${
                  isClassic ? 'rounded-md' : 'rounded-xl'
                } ${linkPillClasses(servicesOpen || servicesActive)}`}
              >
                Services
                <svg
                  className={`w-3.5 h-3.5 transition-transform duration-300 ${
                    servicesOpen ? 'rotate-180' : ''
                  }`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {/* MEGA MENU DROPDOWN */}
              {servicesOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3 w-[min(760px,90vw)] z-50">
                  <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
                    <div className="grid grid-cols-3 divide-x divide-gray-100">
                      {serviceGroups.map((group) => (
                        <div key={group.title} className="p-4 xl:p-5">
                          <Link
                            href="/services"
                            onClick={() => setServicesOpen(false)}
                            className="flex items-center gap-2.5 mb-4 group/title"
                          >
                            <div className="w-8 h-8 rounded-lg bg-[#FFF0ED] flex items-center justify-center text-[#A20F27] shrink-0">
                              <i className={`${group.icon} text-sm`} />
                            </div>

                            <h3 className="text-[12px] xl:text-sm font-black text-[#5A1827] group-hover/title:text-[#A20F27]">
                              {group.title}
                            </h3>
                          </Link>

                          <div className="space-y-1">
                            {group.services.map((service) => (
                              <Link
                                key={service.slug}
                                href={buildServiceHref(
                                  service.slug,
                                  service.name,
                                  group.title
                                )}
                                onClick={() => setServicesOpen(false)}
                                className="flex items-start gap-2 py-2 px-1 rounded-md text-[11px] xl:text-xs text-gray-700 font-medium hover:text-[#A20F27] hover:bg-[#FFF5F2] transition-all group/item"
                              >
                                <i className="fa-solid fa-angle-right text-[10px] text-[#A20F27] mt-0.5 group-hover/item:translate-x-1 transition-transform" />
                                <span className="leading-relaxed">
                                  {service.name}
                                </span>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-[#FFF9F6] border-t border-gray-100 px-5 py-3 flex items-center justify-between gap-3">
                      <p className="text-[11px] text-gray-600">
                        Looking for a custom digital solution?
                      </p>

                      <Link
                        href="/contact"
                        onClick={() => setServicesOpen(false)}
                        className="text-[11px] font-black text-[#A20F27] hover:text-[#5A1827] whitespace-nowrap"
                      >
                        Let&apos;s Discuss →
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {navLinks.slice(2).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 xl:px-3.5 py-2 text-xs xl:text-[13px] font-bold whitespace-nowrap transition-all ${
                  isClassic ? 'rounded-md' : 'rounded-xl'
                } ${linkPillClasses(isActive(link.href))}`}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* RIGHT ACTIONS: SEARCH + GET A QUOTE */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            {showSearch && (
              <div ref={desktopSearchRef} className="relative">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center rounded-full border border-gray-200 bg-[#F9F9FB] px-3 py-1.5 text-xs focus-within:border-[#8F1025] focus-within:bg-white"
                >
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchDropdownOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setSearchDropdownOpen(false)
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      setSearchDropdownOpen(true)
                    }}
                    placeholder="Search..."
                    aria-label="Search services"
                    className="w-24 xl:w-32 bg-transparent text-xs text-[#2B151B] placeholder:text-gray-400 outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Submit search"
                    className="text-[#8F1025] hover:text-[#5A1827]"
                  >
                    <i className="fa-solid fa-magnifying-glass text-xs" />
                  </button>
                </form>

                {searchDropdownOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl">
                    <div className="border-b border-gray-100 bg-[#FFF9F7] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      {searchQuery.trim() ? 'Matching Results' : 'Popular Services'}
                    </div>

                    {matchedSuggestions.length === 0 ? (
                      <div className="px-3.5 py-4 text-center text-xs text-gray-500">
                        No matching service or page found.
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
                        {matchedSuggestions.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectSuggestion(item.href)}
                            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-[#FFF5F2]"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF0ED] text-[#A20F27]">
                                <i className={`${item.icon} text-xs`} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#2B151B]">
                                  {item.title}
                                </p>
                                <p className="truncate text-[10px] text-gray-500">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-md bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600">
                              {item.kind}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {showCart && (
              <button
                type="button"
                onClick={handleQuoteClick}
                className={`group flex items-center gap-2 bg-gradient-to-r from-[#FFD66B] to-[#F3B832] hover:from-[#F3B832] hover:to-[#EBA834] text-[#3D1820] px-5 py-2.5 text-xs font-black shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all whitespace-nowrap ${
                  isClassic ? 'rounded-md border border-[#8F1025]/25' : 'rounded-full'
                }`}
              >
                Get a Quote
                <span className="text-base group-hover:translate-x-1 transition-transform">
                  →
                </span>
              </button>
            )}
          </div>

          {/* MOBILE TOGGLE */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg bg-[#FFF3F0] text-[#5A1827]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <i
              className={`fa-solid ${
                mobileMenuOpen ? 'fa-xmark' : 'fa-bars'
              } text-xl`}
            />
          </button>
        </div>

        {/* MOBILE MENU */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-100 py-4">
            <div className="flex flex-col gap-1">
              {showSearch && (
                <div className="mb-2">
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex items-center rounded-lg border border-gray-200 bg-[#F9F9FB] px-3 py-2 text-xs"
                  >
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search services..."
                      aria-label="Mobile search services"
                      className="flex-1 bg-transparent text-xs text-[#2B151B] placeholder:text-gray-400 outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Submit mobile search"
                      className="text-[#8F1025]"
                    >
                      <i className="fa-solid fa-magnifying-glass text-xs" />
                    </button>
                  </form>

                  <div className="mt-1.5 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
                    {matchedSuggestions.slice(0, 5).map((item) => (
                      <button
                        key={`m-${item.id}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(item.href)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#FFF5F2]"
                      >
                        <span className="truncate font-semibold text-[#2B151B]">
                          {item.title}
                        </span>
                        <span className="ml-2 shrink-0 text-[10px] text-gray-500">
                          {item.subtitle}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {navLinks.slice(0, 2).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-4 py-3 rounded-lg text-sm font-bold ${
                    isActive(link.href)
                      ? 'bg-[#8F1025] text-white'
                      : 'text-[#4B2730] hover:bg-[#FFF3F0]'
                  }`}
                >
                  {link.name}
                </Link>
              ))}

              {/* MOBILE SERVICES ACCORDION */}
              <div>
                <div className="flex items-center justify-between px-4 py-3 rounded-lg text-sm font-bold text-[#4B2730] hover:bg-[#FFF3F0]">
                  <Link
                    href="/services"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex-1 ${
                      servicesActive ? 'text-[#8F1025] font-extrabold' : ''
                    }`}
                  >
                    Services
                  </Link>

                  <button
                    type="button"
                    onClick={() => setMobileServicesOpen(!mobileServicesOpen)}
                    aria-label="Expand mobile services menu"
                    className="ml-2 p-1 text-[#5A1827]"
                  >
                    <i
                      className={`fa-solid fa-chevron-down text-xs transition-transform ${
                        mobileServicesOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {mobileServicesOpen && (
                  <div className="mt-2 ml-3 border-l-2 border-[#EBA834] pl-3 space-y-4 py-2">
                    {serviceGroups.map((group) => (
                      <div key={group.title}>
                        <h3 className="text-xs font-black text-[#A20F27] mb-2">
                          {group.title}
                        </h3>

                        <div className="space-y-1">
                          {group.services.map((service) => (
                            <Link
                              key={service.slug}
                              href={buildServiceHref(
                                service.slug,
                                service.name,
                                group.title
                              )}
                              onClick={() => setMobileMenuOpen(false)}
                              className="block py-2 px-2 text-xs text-gray-700 hover:text-[#A20F27] hover:bg-[#FFF3F0] rounded-md"
                            >
                              <i className="fa-solid fa-angle-right mr-2 text-[#A20F27]" />
                              {service.name}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {navLinks.slice(2).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-4 py-3 rounded-lg text-sm font-bold ${
                    isActive(link.href)
                      ? 'bg-[#8F1025] text-white'
                      : 'text-[#4B2730] hover:bg-[#FFF3F0]'
                  }`}
                >
                  {link.name}
                </Link>
              ))}

              {showCart && (
                <button
                  type="button"
                  onClick={handleQuoteClick}
                  className="mt-3 w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#FFD66B] to-[#F3B832] text-[#3D1820] px-5 py-3.5 rounded-full font-black text-sm shadow-md"
                >
                  Get a Quote →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}