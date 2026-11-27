'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

type HomeProject = {
  id: number | string;
  title: string;
  image: string;
};

type HomeTestimonial = {
  id: number | string;
  name: string;
  role: string;
  text: string;
  image: string;
  rating: number;
};

type HeroSlide = {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  image: string;
  ctaText: string;
  ctaHref: string;
};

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

type AppearanceSettingsRow = {
  id?: number;
  tagline?: string | null;
  hero_tagline?: string | null;
  slides?: unknown;
  hero_slides?: unknown;
  slider_slides?: unknown;
  active_slide?: unknown;
  active_slide_index?: number | null;
  selected_slide?: unknown;
};

type PortfolioRow = {
  id: number;
  title: string;
  image_url: string | null;
  status: string | null;
  show_on_portfolio: boolean | null;
  created_at: string;
};

type TestimonialRow = {
  id: number;
  client_name: string | null;
  name?: string | null;
  designation: string | null;
  role?: string | null;
  company: string | null;
  review_text: string | null;
  quote?: string | null;
  message?: string | null;
  testimonial?: string | null;
  feedback?: string | null;
  description?: string | null;
  comment?: string | null;
  avatar_url: string | null;
  image_url?: string | null;
  rating: number | null;
  status: string | null;
  created_at: string;
};

const LOCAL_HOME_ABOUT_IMAGE = '/images/home-about-team.jpg';
const LOCAL_HOME_PROJECT_DEFAULT = '/images/home-project-default.jpg';

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  if (clean.includes('images.unsplash.com')) return false;
  return true;
}

const services = [
  { icon: 'fa-code', title: 'Website Development', desc: 'Modern & Responsive Web Solutions' },
  { icon: 'fa-desktop', title: 'Desktop Application', desc: 'Powerful & Scalable Desktop Apps' },
  { icon: 'fa-store', title: 'E-Commerce Solutions', desc: 'Grow Your Business Online' },
  { icon: 'fa-cloud', title: 'Software Development', desc: 'Custom Software for Your Needs' },
  { icon: 'fa-gear', title: 'ERP Solutions', desc: 'Complete Business Management' },
  { icon: 'fa-headset', title: 'Support & Maintenance', desc: 'Reliable Support Always' },
];

const defaultHeroSlides: HeroSlide[] = [
  {
    id: '1',
    badge: 'Welcome to Indian Soft Solution',
    title: 'Business solutions',
    subtitle:
      'We build innovative, scalable and user-friendly software solutions to help your business grow in the digital world.',
    image: '/images/home-hero-1.jpg',
    ctaText: 'Explore Our Services',
    ctaHref: '/services',
  },
  {
    id: '2',
    badge: 'Expert Engineering Team',
    title: 'Our team',
    subtitle:
      'From business websites and billing ERPs to cloud applications, our team delivers on time with long-term support.',
    image: '/images/home-hero-2.jpg',
    ctaText: 'View Our Portfolio',
    ctaHref: '/portfolio',
  },
  {
    id: '3',
    badge: 'Modern Tech Stack',
    title: 'AI technology',
    subtitle:
      'Built with React, Next.js, Node.js, Python, and PostgreSQL for speed, security, and scalability.',
    image: '/images/home-hero-3.jpg',
    ctaText: 'Get in Touch',
    ctaHref: '/contact',
  },
];

const fallbackProjects: HomeProject[] = [
  {
    id: 'proj-1',
    title: 'CCTV Management System',
    image: '/images/home-project-1.jpg',
  },
  {
    id: 'proj-2',
    title: 'Suraj Pharmacy ERP',
    image: '/images/home-project-2.jpg',
  },
  {
    id: 'proj-3',
    title: 'Ananya Vastralayam',
    image: '/images/home-project-3.jpg',
  },
  {
    id: 'proj-4',
    title: 'IT Inventory System',
    image: '/images/home-project-4.jpg',
  },
  {
    id: 'proj-5',
    title: 'Shree Ganesh Steel',
    image: '/images/home-project-5.jpg',
  },
];

const fallbackTestimonials: HomeTestimonial[] = [
  {
    id: 'test-1',
    name: 'Rajesh Sharma',
    role: 'Business Owner',
    text: 'Indian Soft Solution delivered our website beyond expectations. Highly recommended!',
    image: '',
    rating: 5,
  },
  {
    id: 'test-2',
    name: 'Priya Verma',
    role: 'Entrepreneur',
    text: 'Professional team, excellent support and amazing work. Thank you!',
    image: '',
    rating: 5,
  },
  {
    id: 'test-3',
    name: 'Amit Kumar',
    role: 'Founder',
    text: 'Best IT solutions provider. Our business growth is much better now.',
    image: '',
    rating: 5,
  },
];

const defaultProjectImage = LOCAL_HOME_PROJECT_DEFAULT;

function mapPageSliderRows(rows: PageSliderRow[]): HeroSlide[] {
  return rows
    .filter((row) => row.is_active && isSafeImageUrl(row.image_url))
    .map((row, idx) => {
      const base = defaultHeroSlides[idx % defaultHeroSlides.length];
      return {
        id: String(row.id),
        badge: (row.badge_text || '').trim() || base.badge,
        title: (row.title || '').trim() || base.title,
        subtitle: (row.subtitle || '').trim() || base.subtitle,
        image: row.image_url.trim(),
        ctaText: base.ctaText,
        ctaHref: base.ctaHref,
      };
    });
}

function resolveActiveSlideIndex(
  slides: HeroSlide[],
  rawActive: unknown,
  rawIndex?: number | null
): number {
  if (slides.length === 0) return 0;

  const candidate =
    rawActive !== undefined && rawActive !== null ? rawActive : rawIndex;

  if (candidate === undefined || candidate === null || candidate === '') {
    return 0;
  }

  const normalizedStr = String(candidate).trim().toLowerCase();

  const matchedByIdOrTitle = slides.findIndex(
    (s) =>
      s.id.trim().toLowerCase() === normalizedStr ||
      s.title.trim().toLowerCase() === normalizedStr
  );
  if (matchedByIdOrTitle >= 0) {
    return matchedByIdOrTitle;
  }

  const num = Number(candidate);
  if (!Number.isNaN(num) && Number.isFinite(num) && num >= 0) {
    const intVal = Math.floor(num);
    if (intVal === 0) return 0;

    const oneBasedIdx = intVal - 1;
    if (oneBasedIdx >= 0 && oneBasedIdx < slides.length) {
      return oneBasedIdx;
    }

    if (intVal < slides.length) {
      return intVal;
    }
  }

  return 0;
}

function parseSlidesFromRow(row: AppearanceSettingsRow | null): {
  slides: HeroSlide[];
  activeIndex: number;
} {
  if (!row) {
    return { slides: defaultHeroSlides, activeIndex: 0 };
  }

  const configuredTagline =
    (typeof row.tagline === 'string' && row.tagline.trim()) ||
    (typeof row.hero_tagline === 'string' && row.hero_tagline.trim()) ||
    '';

  let rawList: unknown =
    row.slides ?? row.hero_slides ?? row.slider_slides ?? null;

  if (typeof rawList === 'string') {
    try {
      rawList = JSON.parse(rawList);
    } catch {
      rawList = null;
    }
  }

  let slides: HeroSlide[] = defaultHeroSlides;

  if (Array.isArray(rawList) && rawList.length > 0) {
    slides = rawList.map((item, idx) => {
      const base = defaultHeroSlides[idx % defaultHeroSlides.length];
      if (typeof item === 'string') {
        const matchedPreset = defaultHeroSlides.find(
          (s) =>
            s.title.toLowerCase().includes(item.toLowerCase()) ||
            s.id.toLowerCase() === item.toLowerCase()
        );
        return matchedPreset
          ? { ...matchedPreset, title: item || matchedPreset.title }
          : {
              ...base,
              id: String(idx + 1),
              title: item || base.title,
            };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const title =
          (typeof obj.title === 'string' && obj.title.trim()) ||
          (typeof obj.name === 'string' && obj.name.trim()) ||
          (typeof obj.label === 'string' && obj.label.trim()) ||
          base.title;
        const subtitle =
          (typeof obj.subtitle === 'string' && obj.subtitle.trim()) ||
          (typeof obj.description === 'string' && obj.description.trim()) ||
          configuredTagline ||
          base.subtitle;
        const badge =
          (typeof obj.badge === 'string' && obj.badge.trim()) ||
          (typeof obj.tag === 'string' && obj.tag.trim()) ||
          base.badge;
        const rawImg =
          (typeof obj.image_url === 'string' && obj.image_url.trim()) ||
          (typeof obj.image === 'string' && obj.image.trim()) ||
          (typeof obj.url === 'string' && obj.url.trim()) ||
          '';
        const image = isSafeImageUrl(rawImg) ? rawImg : base.image;
        const ctaText =
          (typeof obj.ctaText === 'string' && obj.ctaText.trim()) ||
          (typeof obj.cta_text === 'string' && obj.cta_text.trim()) ||
          base.ctaText;
        const ctaHref =
          (typeof obj.ctaHref === 'string' && obj.ctaHref.trim()) ||
          (typeof obj.cta_href === 'string' && obj.cta_href.trim()) ||
          base.ctaHref;

        return {
          id:
            (typeof obj.id === 'string' && obj.id.trim()) ||
            (typeof obj.id === 'number' && String(obj.id)) ||
            String(idx + 1),
          title,
          subtitle,
          badge,
          image,
          ctaText,
          ctaHref,
        };
      }
      return base;
    });
  } else if (configuredTagline) {
    slides = defaultHeroSlides.map((s, idx) =>
      idx === 0 ? { ...s, subtitle: configuredTagline } : s
    );
  }

  const rawActive = row.active_slide ?? row.selected_slide;
  const activeIndex = resolveActiveSlideIndex(
    slides,
    rawActive,
    row.active_slide_index
  );

  return { slides, activeIndex };
}

function getInitials(name: string) {
  const parts = (name || 'HC').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function mapPortfolioRow(row: PortfolioRow): HomeProject {
  const safeImg = isSafeImageUrl(row.image_url)
    ? (row.image_url || '').trim()
    : '';
  return {
    id: row.id,
    title: row.title || 'Untitled Project',
    image: safeImg || defaultProjectImage,
  };
}

function mapTestimonialRow(row: TestimonialRow): HomeTestimonial {
  const clientName = (row.client_name || row.name || 'Happy Client').trim();
  const roleText = (
    row.designation ||
    row.role ||
    row.company ||
    'Client'
  ).trim();
  const quoteText = (
    row.review_text ||
    row.quote ||
    row.message ||
    row.testimonial ||
    row.feedback ||
    row.description ||
    row.comment ||
    'Great service and reliable support from Indian Soft Solution.'
  ).trim();
  const rawAvatar = (row.avatar_url || row.image_url || '').trim();
  const avatar = isSafeImageUrl(rawAvatar) ? rawAvatar : '';

  return {
    id: row.id,
    name: clientName,
    role: roleText,
    text: quoteText,
    image: avatar,
    rating: Math.min(5, Math.max(1, Number(row.rating) || 5)),
  };
}

function SectionHeading({
  first,
  highlight,
  subtitle,
}: {
  first: string;
  highlight: string;
  subtitle: string;
}) {
  return (
    <div className="mb-8 text-center">
      <div className="flex items-center justify-center gap-3">
        <span className="h-px w-14 bg-[#a20d26]" />
        <h2 className="text-2xl font-extrabold tracking-tight text-[#171116] sm:text-3xl">
          {first} <span className="text-[#9b1027]">{highlight}</span>
        </h2>
        <span className="h-px w-14 bg-[#a20d26]" />
      </div>
      <p className="mt-1 text-xs font-medium text-gray-600 sm:text-sm">
        {subtitle}
      </p>
    </div>
  );
}

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);

  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(defaultHeroSlides);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [teamImage, setTeamImage] = useState<string>(LOCAL_HOME_ABOUT_IMAGE);
  const [teamBadge, setTeamBadge] = useState<string>('Expert Development Team');
  const [teamImgFailed, setTeamImgFailed] = useState(false);

  const [latestProjects, setLatestProjects] =
    useState<HomeProject[]>(fallbackProjects);
  const [latestTestimonials, setLatestTestimonials] =
    useState<HomeTestimonial[]>(fallbackTestimonials);

  const currentSlide =
    heroSlides[activeSlideIndex] || heroSlides[0] || defaultHeroSlides[0];

  const loadHomeTeamSection = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'home-team')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(1);

    if (!error && Array.isArray(data) && data.length > 0) {
      const row = data[0] as PageSliderRow;
      if (isSafeImageUrl(row.image_url)) {
        setTeamImage(row.image_url.trim());
        setTeamImgFailed(false);
      } else {
        setTeamImage(LOCAL_HOME_ABOUT_IMAGE);
      }
      setTeamBadge(
        (row.badge_text || row.title || '').trim() || 'Expert Development Team'
      );
      return;
    }

    setTeamImage(LOCAL_HOME_ABOUT_IMAGE);
    setTeamBadge('Expert Development Team');
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const loadHomeSliders = async () => {
      const [pageSlidersRes, appearanceRes] = await Promise.all([
        supabase
          .from('page_sliders')
          .select('*')
          .eq('page_key', 'home')
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true }),
        supabase
          .from('appearance_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle(),
      ]);

      if (!active) return;

      const customSlides =
        !pageSlidersRes.error && Array.isArray(pageSlidersRes.data)
          ? mapPageSliderRows(pageSlidersRes.data as PageSliderRow[])
          : [];

      if (customSlides.length > 0) {
        setHeroSlides(customSlides);
        setHeroImgFailed(false);
        setActiveSlideIndex((prev) =>
          prev >= 0 && prev < customSlides.length ? prev : 0
        );
        return;
      }

      if (!appearanceRes.error && appearanceRes.data) {
        const parsed = parseSlidesFromRow(
          appearanceRes.data as AppearanceSettingsRow
        );
        setHeroSlides(parsed.slides);
        setHeroImgFailed(false);
        setActiveSlideIndex(parsed.activeIndex);
      } else {
        setHeroSlides(defaultHeroSlides);
        setHeroImgFailed(false);
        setActiveSlideIndex(0);
      }
    };

    const loadHomeData = async () => {
      const [, , projectsRes, testimonialsRes] = await Promise.all([
        loadHomeSliders(),
        loadHomeTeamSection(),
        supabase
          .from('portfolio_projects')
          .select('id, title, image_url, status, show_on_portfolio, created_at')
          .eq('status', 'Published')
          .eq('show_on_portfolio', true)
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('testimonials')
          .select('*')
          .eq('status', 'Active')
          .order('created_at', { ascending: false })
          .limit(3),
      ]);

      if (!active) return;

      if (
        !projectsRes.error &&
        Array.isArray(projectsRes.data) &&
        projectsRes.data.length > 0
      ) {
        setLatestProjects((projectsRes.data as PortfolioRow[]).map(mapPortfolioRow));
      } else {
        setLatestProjects(fallbackProjects);
      }

      if (
        !testimonialsRes.error &&
        Array.isArray(testimonialsRes.data) &&
        testimonialsRes.data.length > 0
      ) {
        setLatestTestimonials(
          (testimonialsRes.data as TestimonialRow[]).map(mapTestimonialRow)
        );
      } else {
        setLatestTestimonials(fallbackTestimonials);
      }
    };

    void loadHomeData();

    const channel = supabase
      .channel('home-page-sliders-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_sliders',
        },
        () => {
          void loadHomeSliders();
          void loadHomeTeamSection();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appearance_settings',
          filter: 'id=eq.1',
        },
        () => {
          void loadHomeSliders();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [loadHomeTeamSection, supabase]);

  return (
    <main className="min-h-screen overflow-hidden bg-white text-[#171116]">
      {/* Font Awesome CDN icons */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      {/* Hero Slider */}
      <section className="relative isolate min-h-[440px] overflow-hidden bg-gradient-to-r from-[#f7f3f2] via-[#fff8f6] to-[#f2e8ea]">
        {!heroImgFailed && currentSlide.image && (
          <img
            src={currentSlide.image}
            alt={currentSlide.title}
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-all duration-500"
          />
        )}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,.97) 0%, rgba(255,255,255,.93) 38%, rgba(255,255,255,.18) 72%, rgba(255,255,255,.04) 100%)',
          }}
        />
        <div className="absolute -right-20 top-0 -z-10 hidden h-full w-[48%] skew-x-[-19deg] border-l-[13px] border-[#f3bd48] bg-[#8f1025]/90 lg:block" />
        <div className="mx-auto grid min-h-[440px] max-w-[1440px] grid-cols-1 items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:px-14">
          <div className="max-w-[590px]">
            <span className="inline-flex rounded-full bg-[#790d20] px-4 py-1.5 text-[11px] font-bold text-white shadow">
              {currentSlide.badge}
            </span>
            <h1 className="mt-4 text-[38px] font-black leading-[1.08] tracking-tight text-[#101014] sm:text-5xl lg:text-[56px]">
              {currentSlide.title}
            </h1>
            <p className="mt-4 max-w-[500px] text-sm font-medium leading-relaxed text-[#28252a] sm:text-base">
              {currentSlide.subtitle}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={currentSlide.ctaHref}
                className="inline-flex items-center gap-3 rounded-full bg-[#970e25] px-6 py-3 text-xs font-extrabold text-white shadow-lg transition hover:-translate-y-1 hover:bg-[#72091b] sm:text-sm"
              >
                {currentSlide.ctaText} <i className="fa-solid fa-arrow-right" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-3 rounded-full border border-[#8d1427] bg-white/90 px-6 py-3 text-xs font-extrabold text-[#28151a] shadow-sm transition hover:bg-[#fff0f1] sm:text-sm"
              >
                <i className="fa-solid fa-headset" /> Get in Touch
              </Link>
            </div>

            {heroSlides.length > 1 && (
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {heroSlides.map((slide, idx) => {
                  const isActive = idx === activeSlideIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => {
                        setHeroImgFailed(false);
                        setActiveSlideIndex(idx);
                      }}
                      className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                        isActive
                          ? 'bg-[#8f1025] text-white shadow'
                          : 'border border-[#8d1427]/30 bg-white/85 text-[#28151a] hover:bg-white'
                      }`}
                    >
                      {slide.title}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="relative mx-auto w-full max-w-[540px] lg:ml-auto">
            <div className="absolute -left-3 top-5 h-4/5 w-3 rounded-full bg-[#f3bd48] sm:-left-5 sm:w-5" />
            <div className="relative rounded-[25px] border border-white/70 bg-white/25 p-3 shadow-2xl backdrop-blur-sm sm:p-5">
              <div className="absolute -top-5 left-5 rounded-xl bg-white px-4 py-3 text-xs font-bold text-[#0876bd] shadow-lg">
                <i className="fa-brands fa-react mr-2 text-xl" /> React
              </div>
              <div className="absolute -top-5 right-5 rounded-xl bg-white px-4 py-3 text-xs font-bold text-[#4a9b27] shadow-lg">
                <i className="fa-brands fa-node-js mr-2 text-xl" /> Node.js
              </div>
              <div className="overflow-hidden rounded-2xl border-[7px] border-[#171a28] bg-[#080d22] shadow-2xl">
                <div className="relative flex min-h-[245px] flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#080d22] to-[#171a28] px-5 py-8 text-center sm:min-h-[290px]">
                  {!heroImgFailed && currentSlide.image && (
                    <img
                      src={currentSlide.image}
                      alt=""
                      onError={() => setHeroImgFailed(true)}
                      className="absolute inset-0 h-full w-full object-cover opacity-30"
                    />
                  )}
                  <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#f5bd46] bg-[#080d22]/80 text-3xl font-black italic text-white shadow-[0_0_30px_rgba(245,189,70,.35)]">
                    ISS
                  </div>
                  <h3 className="relative z-10 mt-5 text-2xl font-extrabold text-white sm:text-3xl">
                    {currentSlide.title}
                  </h3>
                  <p className="relative z-10 mt-2 max-w-md text-xs text-gray-200 sm:text-sm">
                    {currentSlide.subtitle}
                  </p>
                  <span className="relative z-10 mt-5 rounded-md border border-[#e9b64b]/50 bg-[#080d22]/75 px-4 py-2 text-[9px] font-bold uppercase tracking-[.2em] text-[#f4c65d]">
                    Dream • Plan • Develop • Succeed
                  </span>
                </div>
              </div>
              <div className="absolute -bottom-5 right-6 rounded-xl bg-[#fff] px-4 py-3 text-xs font-bold text-[#0876bd] shadow-lg">
                <i className="fa-brands fa-python mr-2 text-xl" /> Python & More
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="bg-white px-4 py-8 sm:px-7 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <SectionHeading
            first="Our"
            highlight="Services"
            subtitle="Comprehensive IT Solutions for Your Business"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {services.map((service) => (
              <article
                key={service.title}
                className="group flex min-h-[172px] flex-col items-center rounded-xl border border-[#eee5e5] bg-gradient-to-b from-white to-[#fbf7f7] px-3 py-4 text-center shadow-[0_3px_12px_rgba(45,10,20,.08)] transition duration-300 hover:-translate-y-1 hover:border-[#a20d26]/40 hover:shadow-lg"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#8e1024] text-lg text-white shadow-md ring-4 ring-[#f8e9eb] transition group-hover:bg-[#e8ae34] group-hover:text-[#4b0c18]">
                  <i className={`fa-solid ${service.icon}`} />
                </div>
                <h3 className="mt-3 text-sm font-extrabold leading-tight text-[#171116]">
                  {service.title}
                </h3>
                <p className="mt-1.5 text-[11px] leading-snug text-gray-600">
                  {service.desc}
                </p>
                <Link
                  href="/services"
                  className="mt-auto pt-3 text-[11px] font-extrabold text-[#970e25] hover:underline"
                >
                  Learn More <i className="fa-solid fa-arrow-right ml-1" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* About and stats */}
      <section className="border-y border-[#f0e6e6] bg-[#fffdfd] px-4 py-10 sm:px-7 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <div className="flex h-[280px] w-full items-center justify-center overflow-hidden rounded-r-[90px] rounded-l-2xl border-[7px] border-white bg-gradient-to-br from-[#4b101c] via-[#8e1024] to-[#27151a] shadow-[0_8px_25px_rgba(60,10,20,.18)] sm:h-[340px]">
              {!teamImgFailed && teamImage && (
                <img
                  src={teamImage}
                  alt={teamBadge}
                  onError={() => setTeamImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
              {teamImgFailed && (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-2xl text-[#ffd15c]">
                  <i className="fa-solid fa-users" />
                </div>
              )}
            </div>
            <div className="absolute -bottom-3 left-5 rounded-lg bg-[#8e1024] px-4 py-2 text-xs font-bold text-white shadow-lg">
              <i className="fa-solid fa-users mr-2 text-[#ffd15c]" /> {teamBadge}
            </div>
          </div>

          <div className="lg:col-span-4">
            <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              About <span className="text-[#9b1027]">Indian Soft Solution</span>
            </h2>
            <p className="mt-4 text-xs leading-relaxed text-gray-700 sm:text-sm">
              We are a passionate team of developers, designers and innovators, dedicated to delivering high-quality software solutions. With a focus on creativity, technology and client satisfaction, we help businesses stay ahead in the competitive digital era.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 text-xs font-semibold sm:grid-cols-2 sm:text-sm">
              {[
                'Expert Team',
                'On-Time Delivery',
                'Innovative Solutions',
                'Client Satisfaction',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <i className="fa-solid fa-circle-check text-[#9b1027]" /> {item}
                </div>
              ))}
            </div>
            <Link
              href="/about"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#8e1024] px-5 py-3 text-xs font-bold text-white shadow-md transition hover:bg-[#6f0a1b]"
            >
              Know More About Us <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#eee3e4] bg-gradient-to-br from-white to-[#f7eeee] p-4 shadow-sm lg:col-span-3">
            {[
              ['fa-users', '500+', 'Happy Clients'],
              ['fa-rocket', '1000+', 'Projects Delivered'],
              ['fa-trophy', '5+', 'Years Experience'],
              ['fa-handshake', '99%', 'Client Satisfaction'],
            ].map(([icon, number, label]) => (
              <div
                key={label}
                className="flex min-h-[105px] flex-col items-center justify-center border-b border-[#e8d2d5] p-2 text-center even:border-l even:border-l-[#e8d2d5]"
              >
                <i className={`fa-solid ${icon} text-2xl text-[#970e25]`} />
                <p className="mt-1 text-2xl font-black text-[#720d20]">{number}</p>
                <p className="text-[10px] font-semibold text-gray-700 sm:text-xs">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Latest Work (Latest Portfolio) */}
      <section className="bg-[#fff] px-4 py-9 sm:px-7 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="sm:flex-1">
              <SectionHeading
                first="Our"
                highlight="Latest Work"
                subtitle="Some of our recent projects"
              />
            </div>
            <Link
              href="/portfolio"
              className="-mt-4 mb-7 inline-flex items-center gap-2 rounded-full bg-[#970e25] px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-[#70091c] sm:mt-0"
            >
              View All Projects <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
            {latestProjects.map((project) => (
              <Link
                href="/portfolio"
                key={project.id}
                className="group relative overflow-hidden rounded-xl border border-[#eee] bg-gradient-to-br from-[#21151a] via-[#6e1222] to-[#9b1027] shadow-md"
              >
                <img
                  src={project.image}
                  alt={project.title}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.src !== defaultProjectImage) {
                      target.src = defaultProjectImage;
                    } else {
                      target.style.display = 'none';
                    }
                  }}
                  className="h-36 w-full object-cover transition duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-x-2 bottom-2 rounded-md bg-white/95 px-3 py-2 text-center text-[11px] font-extrabold text-[#21151a] shadow">
                  {project.title}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* What Our Clients Say (Latest Testimonials) */}
      <section className="bg-[#fffdfd] px-4 py-8 sm:px-7 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <SectionHeading
            first="What Our"
            highlight="Clients Say"
            subtitle="Trusted by businesses across India"
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {latestTestimonials.map((item) => (
              <article
                key={item.id}
                className="flex gap-3 rounded-xl border border-[#eee4e5] bg-white p-4 shadow-[0_3px_12px_rgba(45,10,20,.07)]"
              >
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="h-14 w-14 shrink-0 rounded-full border-2 border-[#f1e1e3] object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#f1e1e3] bg-gradient-to-br from-[#8e1024] to-[#4b101c] text-sm font-black text-white">
                    {getInitials(item.name)}
                  </div>
                )}
                <div className="min-w-0">
                  <div
                    className="mb-1 text-[12px] tracking-[2px] text-[#f3b52d]"
                    aria-label={`${item.rating} out of 5 stars`}
                  >
                    {'★'.repeat(item.rating)}
                  </div>
                  <p className="text-xs leading-relaxed text-gray-700">
                    “{item.text}”
                  </p>
                  <p className="mt-2 text-xs font-extrabold text-[#21151a]">
                    — {item.name}
                  </p>
                  <p className="text-[10px] text-gray-500">{item.role}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="relative overflow-hidden bg-[#850d22] px-4 py-6 text-white">
        <div className="absolute -left-10 top-0 h-full w-24 -skew-x-12 bg-[#f2bd45]" />
        <div className="absolute -right-10 top-0 h-full w-24 skew-x-12 bg-[#f2bd45]" />
        <div className="relative mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-4">
            <i className="fa-solid fa-rocket text-4xl text-[#ffd15c]" />
            <div>
              <h2 className="text-xl font-black sm:text-2xl">
                Let&apos;s Build Something Great Together!
              </h2>
              <p className="text-xs text-white/90 sm:text-sm">
                Get in touch with us for your next project.
              </p>
            </div>
          </div>
          <Link
            href="/contact"
            className="inline-flex shrink-0 items-center gap-3 rounded-full bg-gradient-to-r from-[#ffdc70] to-[#e9a927] px-6 py-3 text-xs font-extrabold text-[#35100f] shadow-lg transition hover:-translate-y-1"
          >
            <i className="fa-solid fa-envelope" /> Contact Us Now{' '}
            <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
      </section>
    </main>
  );
}