'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const LOCAL_TESTIMONIALS_HERO_IMAGE = '/images/testimonials-hero.jpg';
const LOCAL_TESTIMONIALS_CTA_IMAGE = '/images/testimonials-cta.jpg';

type PageSliderRow = {
  id: number;
  page_key: string;
  badge_text: string | null;
  title: string;
  subtitle: string | null;
  image_url: string;
  sort_order: number;
  is_active: boolean;
};

type TestimonialHeroSlide = {
  id: string;
  badge: string;
  headingLine1: string;
  highlightText: string;
  description: string;
  image: string;
};

type PublicTestimonial = {
  id: number | string;
  name: string;
  role: string;
  content: string;
  rating: number;
  location: string;
  initials: string;
  avatar: string;
  featured: boolean;
};

type TestimonialRow = {
  id: number;
  name: string;
  role: string | null;
  content: string;
  rating: number | null;
  status: string;
  featured: boolean;
  avatar_url: string | null;
  created_at: string;
};

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  if (clean.includes('images.unsplash.com')) return false;
  return true;
}

const defaultTestimonialHero: TestimonialHeroSlide = {
  id: 'default-testimonials-hero',
  badge: 'Our Testimonials',
  headingLine1: 'What Our',
  highlightText: 'Clients Say?',
  description:
    'Real feedback from our valued clients who trust us for their digital journey.',
  image: LOCAL_TESTIMONIALS_HERO_IMAGE,
};

function mapTestimonialSliders(rows: PageSliderRow[]): TestimonialHeroSlide[] {
  return rows
    .filter((row) => row.is_active && isSafeImageUrl(row.image_url))
    .map((row) => {
      const cleanTitle = (row.title || '').trim();
      const words = cleanTitle.split(/\s+/).filter(Boolean);
      const highlightText =
        words.length > 2
          ? words.slice(-2).join(' ')
          : cleanTitle || defaultTestimonialHero.highlightText;
      const headingLine1 =
        words.length > 2
          ? words.slice(0, -2).join(' ')
          : defaultTestimonialHero.headingLine1;

      return {
        id: String(row.id),
        badge: (row.badge_text || '').trim() || defaultTestimonialHero.badge,
        headingLine1,
        highlightText,
        description:
          (row.subtitle || '').trim() || defaultTestimonialHero.description,
        image: row.image_url.trim(),
      };
    });
}

const fallbackTestimonials: PublicTestimonial[] = [
  {
    id: 'fallback-1',
    name: 'Rajesh Sharma',
    role: 'Managing Director, ABC Corp',
    content:
      'Indian Soft Solution delivered our enterprise ERP system on time with exceptional quality. Their technical expertise and support are phenomenal!',
    rating: 5,
    location: 'Ballia, UP',
    initials: 'RS',
    avatar: '',
    featured: true,
  },
  {
    id: 'fallback-2',
    name: 'Anjali Gupta',
    role: 'Founder, Style Vogue E-Commerce',
    content:
      'Our online clothing store sales increased by 40% after revamping with Next.js. Highly professional team and smooth communication.',
    rating: 5,
    location: 'Lucknow, UP',
    initials: 'AG',
    avatar: '',
    featured: false,
  },
  {
    id: 'fallback-3',
    name: 'Dr. Manish Verma',
    role: 'Director, Care Plus Hospital',
    content:
      'The custom desktop management software they built for our hospital handles patient records and billing seamlessly without any downtime.',
    rating: 5,
    location: 'Varanasi, UP',
    initials: 'MV',
    avatar: '',
    featured: false,
  },
];

const stats = [
  { icon: 'fa-trophy', value: '500+', label: 'Happy Clients' },
  { icon: 'fa-boxes-stacked', value: '1000+', label: 'Projects Delivered' },
  { icon: 'fa-star', value: '99%', label: 'Client Satisfaction' },
  { icon: 'fa-clock', value: '5+', label: 'Years Experience' },
];

function getInitials(name: string) {
  const parts = (name || 'CL').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function extractLocation(roleText: string) {
  const match = roleText.match(/\(([^)]+)\)\s*$/);
  if (match && match[1]) return match[1].trim();
  return 'Verified Client';
}

function cleanRoleLabel(roleText: string) {
  return roleText.replace(/\s*\([^)]+\)\s*$/, '').trim() || 'Client';
}

function mapRowToPublicTestimonial(row: TestimonialRow): PublicTestimonial {
  const rawRole = (row.role || '').trim();
  const safeRating = Math.min(5, Math.max(1, Number(row.rating) || 5));

  return {
    id: row.id,
    name: row.name,
    role: cleanRoleLabel(rawRole),
    content: row.content,
    rating: safeRating,
    location: extractLocation(rawRole),
    initials: getInitials(row.name),
    avatar: isSafeImageUrl(row.avatar_url) ? (row.avatar_url || '').trim() : '',
    featured: Boolean(row.featured),
  };
}

export default function TestimonialsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [heroSlides, setHeroSlides] = useState<TestimonialHeroSlide[]>([
    defaultTestimonialHero,
  ]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [ctaImgFailed, setCtaImgFailed] = useState(false);

  const [testimonialsList, setTestimonialsList] =
    useState<PublicTestimonial[]>(fallbackTestimonials);
  const [loading, setLoading] = useState(true);

  const loadTestimonialSliders = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'testimonials')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = mapTestimonialSliders(data as PageSliderRow[]);
      if (mapped.length > 0) {
        setHeroSlides(mapped);
        setHeroImgFailed(false);
        setActiveSlideIndex((prev) => (prev < mapped.length ? prev : 0));
        return;
      }
    }

    setHeroSlides([defaultTestimonialHero]);
    setHeroImgFailed(false);
    setActiveSlideIndex(0);
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const loadTestimonials = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('testimonials')
        .select(
          'id, name, role, content, rating, status, featured, avatar_url, created_at'
        )
        .eq('status', 'Active')
        .order('featured', { ascending: false })
        .order('created_at', { ascending: false });

      if (!active) return;

      if (!error && Array.isArray(data) && data.length > 0) {
        setTestimonialsList(
          (data as TestimonialRow[]).map(mapRowToPublicTestimonial)
        );
      } else {
        setTestimonialsList(fallbackTestimonials);
      }

      setLoading(false);
    };

    void loadTestimonialSliders();
    void loadTestimonials();

    const channel = supabase
      .channel('public-testimonials-page-sliders')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_sliders',
        },
        () => {
          void loadTestimonialSliders();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [loadTestimonialSliders, supabase]);

  const currentHero =
    heroSlides[activeSlideIndex] || heroSlides[0] || defaultTestimonialHero;

  const goPrev = () => {
    setHeroImgFailed(false);
    setActiveSlideIndex(
      (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
    );
  };

  const goNext = () => {
    setHeroImgFailed(false);
    setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length);
  };

  return (
    <main className="w-full overflow-hidden bg-[#f7f9ff] text-[#17233c]">
      {/* Font Awesome icon CDN */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      {/* Hero banner */}
      <section className="relative isolate mx-auto min-h-[270px] w-full max-w-[1440px] overflow-hidden rounded-b-xl bg-[#071a3a] sm:min-h-[310px] lg:min-h-[350px]">
        {!heroImgFailed && currentHero.image && (
          <img
            src={currentHero.image}
            alt={currentHero.highlightText}
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-all duration-500"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06152f] via-[#071a3a]/95 to-[#071a3a]/30" />
        <div className="absolute inset-y-0 right-[23%] -z-10 hidden w-40 skew-x-[-18deg] border-x border-white/10 bg-[#16315a]/20 lg:block" />

        <div className="mx-auto flex min-h-[270px] max-w-6xl items-center px-5 py-9 sm:min-h-[310px] sm:px-8 lg:min-h-[350px]">
          <div className="max-w-xl text-white">
            <div className="mb-4 flex items-center gap-2 text-[10px] font-medium text-white/75 sm:text-xs">
              <Link href="/" className="transition hover:text-[#ffd36c]">
                <i className="fa-solid fa-house mr-1.5" /> Home
              </Link>
              <i className="fa-solid fa-chevron-right text-[8px]" />
              <span className="text-[#ffd36c]">Testimonials</span>
            </div>

            <span className="text-[10px] font-bold text-[#ffcf5e] sm:text-xs">
              <i className="fa-solid fa-circle text-[6px] align-middle" />{' '}
              {currentHero.badge}
            </span>
            <h1 className="mt-2 text-3xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">
              {currentHero.headingLine1}{' '}
              <span className="text-[#ff3048]">{currentHero.highlightText}</span>
            </h1>
            <p className="mt-3 max-w-md text-[11px] leading-5 text-white/85 sm:text-sm sm:leading-6">
              {currentHero.description}
            </p>
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f52c42] to-[#b80e2b] px-5 py-2.5 text-[10px] font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:text-xs"
            >
              Be Our Next Happy Client
              <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-5 right-[7%] hidden max-w-[125px] rotate-[-8deg] text-right font-serif text-lg italic leading-tight text-white drop-shadow-lg sm:block lg:right-[10%] lg:text-xl">
          Trusted
          <br />
          By 500+
          <br />
          Clients
          <div className="ml-auto mt-2 h-0.5 w-12 rotate-[-8deg] bg-[#ff3048]" />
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
                    setHeroImgFailed(false);
                    setActiveSlideIndex(idx);
                  }}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === activeSlideIndex
                      ? 'w-6 bg-[#ffcf5e]'
                      : 'w-2.5 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Statistics */}
      <section className="px-3 pt-4 sm:px-5 sm:pt-5">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex min-h-[76px] flex-col items-center justify-center rounded-xl border border-[#e2e8f4] bg-white px-2 py-3 text-center shadow-[0_3px_12px_rgba(20,42,85,0.045)] sm:min-h-[90px]"
            >
              <i
                className={`fa-solid ${stat.icon} text-sm text-[#c51e36] sm:text-base`}
              />
              <p className="mt-1 text-base font-black leading-none text-[#a50f2b] sm:text-xl">
                {stat.value}
              </p>
              <p className="mt-1 text-[8px] font-semibold text-[#42516b] sm:text-[10px]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Client testimonials */}
      <section className="px-3 py-5 sm:px-5 sm:py-7 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-4 text-center sm:mb-6">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#bd1b35] sm:text-[10px]">
              Words That Inspire Us
            </span>
            <h2 className="mt-1 text-2xl font-black text-[#172b50] sm:text-3xl">
              Client <span className="text-[#bd1b35]">Experiences</span>
            </h2>
            <p className="mt-1 text-[10px] text-[#66738b] sm:text-xs">
              Here&apos;s what our clients say about working with us
            </p>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#e3e9f5] bg-white py-12 text-center text-xs font-semibold text-[#66738b]">
              Loading client testimonials...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {testimonialsList.map((item) => (
                <article
                  key={item.id}
                  className="group relative flex min-h-[205px] flex-col justify-between overflow-hidden rounded-2xl border border-[#e3e9f5] bg-white p-4 shadow-[0_4px_16px_rgba(20,42,85,0.05)] transition duration-300 hover:-translate-y-1 hover:border-[#cbd6eb] hover:shadow-[0_12px_28px_rgba(20,42,85,0.11)] sm:min-h-[220px] sm:p-5"
                >
                  <span className="absolute right-4 top-2 font-serif text-4xl font-black leading-none text-[#dce3f1] transition group-hover:text-[#bd1b35]/25">
                    ”
                  </span>

                  <div>
                    <div className="flex items-center gap-3">
                      {item.avatar ? (
                        <img
                          src={item.avatar}
                          alt={item.name}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="h-11 w-11 shrink-0 rounded-full border-2 border-white object-cover shadow-md sm:h-12 sm:w-12"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#17345f] to-[#a71934] text-xs font-black text-white shadow-md sm:h-12 sm:w-12">
                          {item.initials}
                        </div>
                      )}

                      <div className="min-w-0 pr-5">
                        <h3 className="truncate text-[11px] font-extrabold text-[#17233c] sm:text-xs">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-[9px] leading-4 text-[#738098] sm:text-[10px]">
                          {item.role}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex rounded-full bg-[#f1f4fb] px-2 py-0.5 text-[8px] font-semibold text-[#5b6880]">
                            {item.location}
                          </span>
                          {item.featured && (
                            <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[8px] font-bold text-amber-800">
                              Featured
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="mt-4 flex gap-0.5 text-[12px] text-[#f0ad26]"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      {Array.from({ length: item.rating }).map((_, index) => (
                        <i key={index} className="fa-solid fa-star" />
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] italic leading-[1.65] text-[#4d5a70] sm:text-[11px]">
                      &ldquo;{item.content}&rdquo;
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#edf0f6] pt-3">
                    <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#a0aabd]">
                      Verified Client Feedback
                    </span>
                    <i className="fa-solid fa-quote-right text-xs text-[#bd1b35]/60" />
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="px-3 pb-7 sm:px-5 sm:pb-10 lg:px-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl bg-[#071a3a] shadow-lg">
          {!ctaImgFailed && (
            <img
              src={LOCAL_TESTIMONIALS_CTA_IMAGE}
              alt="Business partners shaking hands"
              onError={() => setCtaImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#07152e] via-[#102b58]/95 to-[#102b58]/45" />
          <div className="relative flex min-h-[135px] items-center justify-between gap-3 px-5 py-6 sm:min-h-[160px] sm:px-8 lg:px-12">
            <div className="max-w-lg text-white">
              <h2 className="text-lg font-black sm:text-2xl">
                Ready to Start Your Project?
              </h2>
              <p className="mt-1 text-[9px] leading-4 text-white/85 sm:text-xs">
                Join our growing list of happy clients and grow your business
                with us.
              </p>
              <Link
                href="/contact"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f52c42] to-[#b80e2b] px-4 py-2 text-[9px] font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg sm:text-[10px]"
              >
                Get a Quote <i className="fa-solid fa-arrow-right" />
              </Link>
            </div>
            <div className="mr-1 hidden h-20 w-20 items-center justify-center rounded-full border border-white/25 bg-white/10 text-3xl text-[#ffd36c] sm:flex lg:mr-8 lg:h-24 lg:w-24 lg:text-4xl">
              <i className="fa-solid fa-handshake" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}