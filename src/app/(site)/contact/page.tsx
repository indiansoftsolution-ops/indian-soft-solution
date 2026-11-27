'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const LOCAL_MESSAGES_KEY = 'iss_contact_messages_v1'
const LOCAL_CONTACT_HERO_IMAGE = '/images/contact-hero.jpg'
const LOCAL_CONTACT_CTA_IMAGE = '/images/contact-cta.jpg'

type StoredMessage = {
  id: number
  name: string
  email: string
  phone: string
  subject: string
  message: string
  status: 'Unread' | 'Read'
  created_at: string
}

type PageSliderRow = {
  id: number
  page_key: string
  badge_text: string | null
  title: string
  subtitle: string | null
  image_url: string
  sort_order: number
  is_active: boolean
}

type ContactHeroSlide = {
  id: string
  badge: string
  headingLine1: string
  highlightText: string
  description: string
  image: string
}

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim()
  if (!clean) return false
  if (clean.includes('images.unsplash.com')) return false
  return true
}

const defaultContactHero: ContactHeroSlide = {
  id: 'default-contact-hero',
  badge: 'Contact Us',
  headingLine1: 'Get in Touch',
  highlightText: 'with Us',
  description:
    "We'd love to hear from you! Whether you have a question, a project idea, or just want to say hello — we're here to help.",
  image: LOCAL_CONTACT_HERO_IMAGE,
}

function mapContactSliders(rows: PageSliderRow[]): ContactHeroSlide[] {
  return rows
    .filter((row) => row.is_active && isSafeImageUrl(row.image_url))
    .map((row) => {
      const cleanTitle = (row.title || '').trim()
      const words = cleanTitle.split(/\s+/).filter(Boolean)
      const highlightText =
        words.length > 2
          ? words.slice(-2).join(' ')
          : cleanTitle || defaultContactHero.highlightText
      const headingLine1 =
        words.length > 2
          ? words.slice(0, -2).join(' ')
          : defaultContactHero.headingLine1

      return {
        id: String(row.id),
        badge: (row.badge_text || '').trim() || defaultContactHero.badge,
        headingLine1,
        highlightText,
        description:
          (row.subtitle || '').trim() || defaultContactHero.description,
        image: row.image_url.trim(),
      }
    })
}

function appendLocalMessage(msg: StoredMessage) {
  try {
    const raw = window.localStorage.getItem(LOCAL_MESSAGES_KEY)
    const existing: StoredMessage[] = raw ? JSON.parse(raw) : []
    window.localStorage.setItem(
      LOCAL_MESSAGES_KEY,
      JSON.stringify([msg, ...existing])
    )
  } catch {
    // Ignore storage errors
  }
}

export default function ContactPage() {
  const supabase = useMemo(() => createClient(), [])

  const [heroSlides, setHeroSlides] = useState<ContactHeroSlide[]>([
    defaultContactHero,
  ])
  const [activeSlideIndex, setActiveSlideIndex] = useState(0)
  const [heroImgFailed, setHeroImgFailed] = useState(false)
  const [ctaImgFailed, setCtaImgFailed] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    service: '',
    message: '',
  })

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const loadContactSliders = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'contact')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })

    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = mapContactSliders(data as PageSliderRow[])
      if (mapped.length > 0) {
        setHeroSlides(mapped)
        setHeroImgFailed(false)
        setActiveSlideIndex((prev) => (prev < mapped.length ? prev : 0))
        return
      }
    }

    setHeroSlides([defaultContactHero])
    setHeroImgFailed(false)
    setActiveSlideIndex(0)
  }, [supabase])

  // FONT AWESOME CDN + PAGE SLIDERS + REALTIME SYNC
  useEffect(() => {
    const existing = document.querySelector(
      'link[data-font-awesome="true"]'
    )

    if (!existing) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href =
        'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'
      link.crossOrigin = 'anonymous'
      link.setAttribute('data-font-awesome', 'true')
      document.head.appendChild(link)
    }

    void loadContactSliders()

    const channel = supabase
      .channel('public-contact-page-sliders')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_sliders',
        },
        () => {
          void loadContactSliders()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [loadContactSliders, supabase])

  const currentHero =
    heroSlides[activeSlideIndex] || heroSlides[0] || defaultContactHero

  const goPrev = () => {
    setHeroImgFailed(false)
    setActiveSlideIndex(
      (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
    )
  }

  const goNext = () => {
    setHeroImgFailed(false)
    setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length)
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const cleanName = formData.name.trim()
    const cleanEmail = formData.email.trim()
    const cleanPhone = formData.phone.trim()
    const cleanService = formData.service.trim() || 'General Enquiry'
    const cleanMessage = formData.message.trim()

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanMessage) {
      setErrorMsg('Please fill out all required fields.')
      return
    }

    setSubmitting(true)
    setErrorMsg(null)

    const nowIso = new Date().toISOString()

    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .insert({
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          subject: cleanService,
          message: cleanMessage,
          status: 'Unread',
        })
        .select()
        .single()

      if (error) {
        appendLocalMessage({
          id: Date.now(),
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          subject: cleanService,
          message: cleanMessage,
          status: 'Unread',
          created_at: nowIso,
        })
      } else if (data) {
        appendLocalMessage({
          id: Number(data.id) || Date.now(),
          name: data.name || cleanName,
          email: data.email || cleanEmail,
          phone: data.phone || cleanPhone,
          subject: data.subject || cleanService,
          message: data.message || cleanMessage,
          status: 'Unread',
          created_at: data.created_at || nowIso,
        })
      }

      setSubmitted(true)
    } catch {
      appendLocalMessage({
        id: Date.now(),
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        subject: cleanService,
        message: cleanMessage,
        status: 'Unread',
        created_at: nowIso,
      })
      setSubmitted(true)
    } finally {
      setSubmitting(false)
    }
  }

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  return (
    <main className="bg-white">

      {/* HERO SECTION */}
      <section className="relative flex min-h-[270px] items-center overflow-hidden bg-gradient-to-r from-[#4C0C1D] via-[#6B1229] to-[#290710] md:min-h-[330px]">
        {!heroImgFailed && currentHero.image && (
          <img
            src={currentHero.image}
            alt={currentHero.highlightText}
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-r from-[#4C0C1D]/95 via-[#4C0C1D]/85 to-[#4C0C1D]/30" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-12 md:px-8">

          <div className="max-w-xl">

            <span className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#A20F27] px-4 py-2 text-xs font-bold text-white">
              <i className="fa-solid fa-paper-plane" />
              {currentHero.badge}
            </span>

            <h1 className="text-3xl font-black leading-tight text-white md:text-5xl">
              {currentHero.headingLine1}
              <br />
              <span className="text-[#FFC34D]">
                {currentHero.highlightText}
              </span>
            </h1>

            <p className="mt-4 max-w-md text-xs leading-relaxed text-white/90 md:text-sm">
              {currentHero.description}
            </p>

            {/* BREADCRUMB */}
            <div className="mt-6 flex items-center gap-2 text-xs text-white">
              <a href="/" className="hover:text-[#FFC34D]">
                Home
              </a>
              <span>›</span>
              <span className="text-[#FFC34D]">Contact</span>
            </div>

          </div>
        </div>

        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition hover:bg-black/65"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition hover:bg-black/65"
            >
              <ChevronRight size={18} />
            </button>

            <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
              {heroSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => {
                    setHeroImgFailed(false)
                    setActiveSlideIndex(idx)
                  }}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === activeSlideIndex
                      ? 'w-6 bg-[#FFC34D]'
                      : 'w-2.5 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* CONTACT INFORMATION CARDS */}
      <section className="px-4 pt-7 md:px-6">

        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">

          {/* PHONE */}
          <a
            href="tel:+917007283040"
            className="group rounded-xl border border-[#F2E4E0] bg-[#FFF9F7] p-4 text-center transition-all hover:shadow-lg"
          >
            <div className="mb-3 text-2xl text-[#A20F27] transition group-hover:scale-110">
              <i className="fa-solid fa-phone-volume" />
            </div>

            <h3 className="text-sm font-black text-[#5A1827]">
              Call Us
            </h3>

            <p className="mt-1 text-xs font-semibold text-gray-700">
              +91 7007283040
            </p>

            <p className="mt-1 text-[10px] text-gray-500">
              Mon - Sat: 9:00 AM - 7:00 PM
            </p>
          </a>

          {/* EMAIL */}
          <a
            href="mailto:info@indiansoftsolution.in"
            className="group rounded-xl border border-[#F2E4E0] bg-[#FFF9F7] p-4 text-center transition-all hover:shadow-lg"
          >
            <div className="mb-3 text-2xl text-[#A20F27] transition group-hover:scale-110">
              <i className="fa-solid fa-envelope" />
            </div>

            <h3 className="text-sm font-black text-[#5A1827]">
              Email Us
            </h3>

            <p className="mt-1 break-all text-xs font-semibold text-gray-700">
              info@indiansoftsolution.in
            </p>

            <p className="mt-1 text-[10px] text-gray-500">
              We reply within 24 hours
            </p>
          </a>

          {/* OFFICE */}
          <a
            href="https://www.google.com/maps/search/?api=1&query=indiansoftsolution+Ratsar+Ballia+277123+Uttar+Pradesh+India"
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-xl border border-[#F2E4E0] bg-[#FFF9F7] p-4 text-center transition-all hover:shadow-lg"
          >
            <div className="mb-3 text-2xl text-[#A20F27] transition group-hover:scale-110">
              <i className="fa-solid fa-location-dot" />
            </div>

            <h3 className="text-sm font-black text-[#5A1827]">
              Our Office
            </h3>

            <p className="mt-1 text-xs font-semibold text-gray-700">
              Ratsar Ballia 277123
            </p>

            <p className="mt-1 text-[10px] text-gray-500">
              Uttar Pradesh, India
            </p>
          </a>

          {/* WORKING HOURS */}
          <div className="rounded-xl border border-[#F2E4E0] bg-[#FFF9F7] p-4 text-center">

            <div className="mb-3 text-2xl text-[#A20F27]">
              <i className="fa-solid fa-clock" />
            </div>

            <h3 className="text-sm font-black text-[#5A1827]">
              Working Hours
            </h3>

            <p className="mt-1 text-xs font-semibold text-gray-700">
              Mon - Sat
            </p>

            <p className="mt-1 text-[10px] text-gray-500">
              9:00 AM - 7:00 PM
            </p>

          </div>

        </div>
      </section>

      {/* CONTACT FORM AND MAP */}
      <section className="px-4 py-8 md:px-6">

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 lg:grid-cols-12">

          {/* LEFT - CONTACT FORM */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-7 lg:col-span-7">

            {!submitted ? (

              <form onSubmit={handleSubmit} className="space-y-4">

                <div className="mb-5">

                  <h2 className="flex items-center gap-2 text-xl font-black text-[#5A1827] md:text-2xl">
                    <i className="fa-regular fa-message text-xl text-[#A20F27]" />
                    Send Us a Message
                  </h2>

                  <p className="mt-2 text-xs text-gray-500">
                    Fill out the form below and we&apos;ll get back to you shortly.
                  </p>

                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {errorMsg}
                  </div>
                )}

                {/* NAME */}
                <div>

                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    Your Name <span className="text-red-600">*</span>
                  </label>

                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter your name"
                    className="h-10 w-full rounded-lg border border-gray-200 px-3 text-xs text-gray-800 outline-none transition focus:border-[#A20F27] focus:ring-2 focus:ring-[#A20F27]/10"
                  />

                </div>

                {/* EMAIL */}
                <div>

                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    Your Email <span className="text-red-600">*</span>
                  </label>

                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="Enter your email"
                    className="h-10 w-full rounded-lg border border-gray-200 px-3 text-xs text-gray-800 outline-none transition focus:border-[#A20F27] focus:ring-2 focus:ring-[#A20F27]/10"
                  />

                </div>

                {/* PHONE */}
                <div>

                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    Phone Number <span className="text-red-600">*</span>
                  </label>

                  <input
                    type="tel"
                    name="phone"
                    required
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Enter your phone number"
                    pattern="[0-9+\-\s()]{7,20}"
                    className="h-10 w-full rounded-lg border border-gray-200 px-3 text-xs text-gray-800 outline-none transition focus:border-[#A20F27] focus:ring-2 focus:ring-[#A20F27]/10"
                  />

                </div>

                {/* SERVICE */}
                <div>

                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    Select Service
                  </label>

                  <select
                    name="service"
                    value={formData.service}
                    onChange={handleChange}
                    className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-xs text-gray-600 outline-none transition focus:border-[#A20F27] focus:ring-2 focus:ring-[#A20F27]/10"
                  >
                    <option value="">Choose a service</option>
                    <option value="Web Development">Web Development</option>
                    <option value="Software Development">Software Development</option>
                    <option value="ERP Solutions">ERP Solutions</option>
                    <option value="Mobile App Development">Mobile App Development</option>
                    <option value="E-commerce Development">E-commerce Development</option>
                    <option value="Digital Marketing">Digital Marketing</option>
                    <option value="Other">Other</option>
                  </select>

                </div>

                {/* MESSAGE */}
                <div>

                  <label className="mb-1.5 block text-xs font-bold text-gray-700">
                    Your Message <span className="text-red-600">*</span>
                  </label>

                  <textarea
                    name="message"
                    required
                    rows={4}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Write your message..."
                    className="w-full resize-none rounded-lg border border-gray-200 p-3 text-xs text-gray-800 outline-none transition focus:border-[#A20F27] focus:ring-2 focus:ring-[#A20F27]/10"
                  />

                </div>

                {/* SUBMIT */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#A20F27] py-3 text-xs font-bold text-white shadow-md transition-all hover:bg-[#7F1023] hover:shadow-lg disabled:opacity-60"
                >
                  <i className="fa-solid fa-paper-plane" />
                  {submitting ? 'Sending...' : 'Send Message'}
                  <i className="fa-solid fa-arrow-right" />
                </button>

              </form>

            ) : (

              /* SUCCESS MESSAGE */
              <div className="flex min-h-[420px] flex-col items-center justify-center px-4 text-center">

                <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-600">
                  <i className="fa-solid fa-check" />
                </div>

                <h3 className="text-2xl font-black text-[#5A1827]">
                  Message Sent Successfully!
                </h3>

                <p className="mt-3 max-w-md text-sm leading-6 text-gray-500">
                  Thank you for reaching out to Indian Soft Solution.
                  Our team will get back to you shortly.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false)
                    setErrorMsg(null)
                    setFormData({
                      name: '',
                      email: '',
                      phone: '',
                      service: '',
                      message: '',
                    })
                  }}
                  className="mt-7 rounded-full bg-[#A20F27] px-6 py-3 text-xs font-bold text-white transition hover:bg-[#7F1023]"
                >
                  Send Another Message
                </button>

              </div>

            )}

          </div>

          {/* RIGHT SIDE */}
          <div className="flex flex-col gap-5 lg:col-span-5">

            {/* MAP */}
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

              <div className="flex items-center justify-between gap-2 bg-[#5A1827] px-5 py-4">

                <h3 className="flex items-center gap-2 text-sm font-black text-white">
                  <i className="fa-solid fa-map-location-dot text-[#FFC34D]" />
                  Our Office Location
                </h3>

                <a
                  href="https://www.google.com/maps/search/?api=1&query=indiansoftsolution+Ratsar+Ballia+277123+Uttar+Pradesh+India"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-[#A20F27] transition hover:bg-[#FFC34D]"
                >
                  View Larger Map
                </a>

              </div>

              <iframe
                title="Indian Soft Solution Ratsar Ballia Location"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3588.9559030374144!2d84.0369644736265!3d25.903820102721465!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3992694b837a22a5%3A0x6f7487b7337a0d8a!2sindiansoftsolution%20Ratsar%20Ballia!5e0!3m2!1sen!2sus!4v1795590542674!5m2!1sen!2sus"
                width="100%"
                height="260"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />

              <div className="flex items-start gap-3 px-5 py-3">

                <i className="fa-solid fa-location-dot mt-1 text-[#A20F27]" />

                <div>
                  <p className="text-xs font-bold text-gray-800">
                    indiansoftsolution Ratsar Ballia 277123
                  </p>

                  <p className="mt-1 text-[10px] text-gray-500">
                    Uttar Pradesh, India
                  </p>
                </div>

              </div>

            </div>

            {/* QUICK CONTACT */}
            <div className="rounded-2xl border border-[#F2E4E0] bg-[#FFF9F7] p-5 md:p-6">

              <h3 className="mb-4 flex items-center gap-2 text-lg font-black text-[#5A1827]">
                <i className="fa-solid fa-headset text-[#A20F27]" />
                Quick Contact
              </h3>

              <div className="space-y-4">

                <div className="flex items-center gap-3 text-xs text-gray-700">
                  <i className="fa-solid fa-circle-check text-sm text-[#A20F27]" />
                  Professional Support
                </div>

                <div className="flex items-center gap-3 text-xs text-gray-700">
                  <i className="fa-solid fa-circle-check text-sm text-[#A20F27]" />
                  Fast Response
                </div>

                <div className="flex items-center gap-3 text-xs text-gray-700">
                  <i className="fa-solid fa-circle-check text-sm text-[#A20F27]" />
                  Dedicated Team
                </div>

                <div className="flex items-center gap-3 text-xs text-gray-700">
                  <i className="fa-solid fa-circle-check text-sm text-[#A20F27]" />
                  Your Satisfaction Our Priority
                </div>

              </div>

              <div className="mt-5 flex flex-wrap gap-3 border-t border-[#EEDDD8] pt-4">

                <a
                  href="tel:+917007283040"
                  className="min-w-[120px] flex-1 rounded-lg bg-[#A20F27] py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#7F1023]"
                >
                  <i className="fa-solid fa-phone mr-2" />
                  Call Now
                </a>

                <a
                  href="mailto:info@indiansoftsolution.in"
                  className="min-w-[120px] flex-1 rounded-lg bg-[#5A1827] py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#3D0F19]"
                >
                  <i className="fa-solid fa-envelope mr-2" />
                  Email Us
                </a>

              </div>

            </div>

          </div>

        </div>

      </section>

      {/* BOTTOM PROJECT CTA */}
      <section className="px-4 pb-9 md:px-6">

        <div className="relative mx-auto flex min-h-[120px] max-w-7xl items-center overflow-hidden rounded-2xl bg-gradient-to-r from-[#4C0C1D] via-[#6B1229] to-[#290710]">
          {!ctaImgFailed && (
            <img
              src={LOCAL_CONTACT_CTA_IMAGE}
              alt="Start a project together"
              onError={() => setCtaImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-r from-[#4C0C1D]/95 via-[#4C0C1D]/88 to-[#4C0C1D]/55" />

          <div className="relative z-10 flex w-full flex-col items-center justify-between gap-5 px-6 py-6 md:flex-row md:px-10">

            <div className="text-center md:text-left">

              <h2 className="text-xl font-black text-white md:text-2xl">
                Let&apos;s Start a Project Together!
              </h2>

              <p className="mt-2 text-xs text-white/80">
                Turn your ideas into reality with our expert solutions.
              </p>

            </div>

            <a
              href="mailto:info@indiansoftsolution.in"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#FFC34D] px-6 py-3 text-xs font-black text-[#5A1827] shadow-md transition hover:bg-yellow-400"
            >
              Get a Quote
              <i className="fa-solid fa-arrow-right" />
            </a>

          </div>

        </div>

      </section>

    </main>
  )
}
