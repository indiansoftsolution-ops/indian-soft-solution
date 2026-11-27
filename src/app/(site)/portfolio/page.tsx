'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

type Project = {
  id: number | string;
  title: string;
  category: string;
  description: string;
  image: string;
  imageAlt: string;
  link: string;
};

type PortfolioRow = {
  id: number;
  title: string;
  category: string | null;
  description: string | null;
  project_link: string | null;
  status: string | null;
  image_url: string | null;
  show_on_portfolio: boolean | null;
  created_at: string;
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

type PortfolioHeroSlide = {
  id: string;
  badge: string;
  headingPrefix: string;
  highlightTitle: string;
  description: string;
  image: string;
};

const LOCAL_PORTFOLIO_HERO_IMAGE = '/images/portfolio-hero.jpg';
const LOCAL_PORTFOLIO_DEFAULT_IMAGE = '/images/portfolio-default.jpg';
const LOCAL_PORTFOLIO_CTA_IMAGE = '/images/portfolio-cta.jpg';

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  if (clean.includes('images.unsplash.com')) return false;
  return true;
}

const fallbackProjects: Project[] = [
  {
    id: 'fallback-1',
    title: 'Suraj Pharmacy ERP',
    category: 'ERP Solutions',
    description: 'Complete inventory & billing system for pharmacy businesses.',
    image: '/images/portfolio-project-1.jpg',
    imageAlt: 'Modern business inventory and billing dashboard',
    link: '',
  },
  {
    id: 'fallback-2',
    title: 'CCTV Management System',
    category: 'Others',
    description: 'Centralized camera management with live monitoring.',
    image: '/images/portfolio-project-2.jpg',
    imageAlt: 'CCTV security camera monitoring system',
    link: '',
  },
  {
    id: 'fallback-3',
    title: 'Ananya Vastrayalam',
    category: 'Web Development',
    description: 'Premium e-commerce website for ethnic wear.',
    image: '/images/portfolio-project-3.jpg',
    imageAlt: 'Elegant Indian ethnic fashion collection',
    link: '',
  },
  {
    id: 'fallback-4',
    title: 'Shree Ganesh Steel',
    category: 'Business Websites',
    description: 'Corporate website for steel business.',
    image: '/images/portfolio-project-4.jpg',
    imageAlt: 'Modern commercial office building',
    link: '',
  },
  {
    id: 'fallback-5',
    title: 'IT Inventory System',
    category: 'ERP Solutions',
    description: 'Track & manage IT assets efficiently.',
    image: '/images/portfolio-project-5.jpg',
    imageAlt: 'Team working on an IT asset management project',
    link: '',
  },
  {
    id: 'fallback-6',
    title: 'Marriage Hall Website',
    category: 'Business Websites',
    description: 'Elegant website for marriage hall.',
    image: '/images/portfolio-project-6.jpg',
    imageAlt: 'Beautiful wedding venue decorated for an event',
    link: '',
  },
  {
    id: 'fallback-7',
    title: 'Nexoria E-Commerce',
    category: 'Web Development',
    description: 'Modern online shopping platform.',
    image: '/images/portfolio-project-7.jpg',
    imageAlt: 'Modern online retail shopping experience',
    link: '',
  },
  {
    id: 'fallback-8',
    title: 'Company Portfolio Website',
    category: 'Business Websites',
    description: 'Professional company profile website.',
    image: '/images/portfolio-project-8.jpg',
    imageAlt: 'Professional company office interior',
    link: '',
  },
  {
    id: 'fallback-9',
    title: 'Pharmacy POS System',
    category: 'ERP Solutions',
    description: 'Fast & reliable billing system for pharmacy.',
    image: '/images/portfolio-project-9.jpg',
    imageAlt: 'Pharmacy and healthcare workspace',
    link: '',
  },
];

const defaultProjectImage = LOCAL_PORTFOLIO_DEFAULT_IMAGE;

const defaultPortfolioHero: PortfolioHeroSlide = {
  id: 'default-portfolio',
  badge: 'Our Portfolio',
  headingPrefix: 'Our Recent',
  highlightTitle: 'Projects',
  description:
    'Explore some of our successful projects that showcase our expertise and innovation.',
  image: LOCAL_PORTFOLIO_HERO_IMAGE,
};

const filters = [
  'All Projects',
  'Web Development',
  'Mobile Apps',
  'Software Development',
  'ERP Solutions',
  'E-Commerce',
  'Business Websites',
  'Others',
];

function mapRowToProject(row: PortfolioRow): Project {
  const cleanTitle = row.title || 'Untitled Project';
  const safeUrl = isSafeImageUrl(row.image_url) ? (row.image_url || '').trim() : '';
  return {
    id: row.id,
    title: cleanTitle,
    category: row.category || 'Web Development',
    description: row.description || '',
    image: safeUrl || defaultProjectImage,
    imageAlt: `${cleanTitle} project preview`,
    link: (row.project_link || '').trim(),
  };
}

function mapPortfolioSliders(rows: PageSliderRow[]): PortfolioHeroSlide[] {
  return rows
    .filter((row) => row.is_active && isSafeImageUrl(row.image_url))
    .map((row) => {
      const rawTitle = (row.title || '').trim();
      const words = rawTitle.split(/\s+/).filter(Boolean);
      const highlightTitle =
        words.length > 1
          ? words[words.length - 1]
          : rawTitle || defaultPortfolioHero.highlightTitle;
      const headingPrefix =
        words.length > 1
          ? words.slice(0, -1).join(' ')
          : defaultPortfolioHero.headingPrefix;

      return {
        id: String(row.id),
        badge: (row.badge_text || '').trim() || defaultPortfolioHero.badge,
        headingPrefix,
        highlightTitle,
        description:
          (row.subtitle || '').trim() || defaultPortfolioHero.description,
        image: row.image_url.trim(),
      };
    });
}

export default function PortfolioPage() {
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<Project[]>(fallbackProjects);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('All Projects');
  const [heroSlides, setHeroSlides] = useState<PortfolioHeroSlide[]>([
    defaultPortfolioHero,
  ]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [ctaImgFailed, setCtaImgFailed] = useState(false);

  useEffect(() => {
    let active = true;

    const loadPortfolioSliders = async () => {
      const { data, error } = await supabase
        .from('page_sliders')
        .select('*')
        .eq('page_key', 'portfolio')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });

      if (!active) return;

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = mapPortfolioSliders(data as PageSliderRow[]);
        if (mapped.length > 0) {
          setHeroSlides(mapped);
          setHeroImgFailed(false);
          setActiveSlideIndex((prev) => (prev < mapped.length ? prev : 0));
          return;
        }
      }

      setHeroSlides([defaultPortfolioHero]);
      setHeroImgFailed(false);
      setActiveSlideIndex(0);
    };

    const loadPortfolio = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('portfolio_projects')
        .select(
          'id, title, category, description, project_link, status, image_url, show_on_portfolio, created_at'
        )
        .eq('status', 'Published')
        .eq('show_on_portfolio', true)
        .order('created_at', { ascending: false });

      if (!active) return;

      if (!error && Array.isArray(data) && data.length > 0) {
        setProjects((data as PortfolioRow[]).map(mapRowToProject));
      } else {
        setProjects(fallbackProjects);
      }

      setLoading(false);
    };

    void loadPortfolioSliders();
    void loadPortfolio();

    const channel = supabase
      .channel('portfolio-page-sliders-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_sliders',
        },
        () => {
          void loadPortfolioSliders();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase]);

  const filteredProjects = useMemo(() => {
    if (activeFilter === 'All Projects') return projects;
    return projects.filter((project) => project.category === activeFilter);
  }, [projects, activeFilter]);

  const currentHero =
    heroSlides[activeSlideIndex] || heroSlides[0] || defaultPortfolioHero;

  return (
    <main className="w-full overflow-hidden bg-[#fff9f4] text-[#26151a]">
      {/* Font Awesome icon CDN */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      {/* Portfolio hero */}
      <section className="relative isolate min-h-[275px] overflow-hidden rounded-b-xl bg-gradient-to-r from-[#06132d] via-[#071a3a] to-[#16315a] sm:min-h-[320px] lg:min-h-[355px]">
        {!heroImgFailed && currentHero.image && (
          <img
            src={currentHero.image}
            alt={`${currentHero.headingPrefix} ${currentHero.highlightTitle}`}
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-all duration-500"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06132d] via-[#071a3a]/95 to-[#071a3a]/35" />
        <div className="absolute -bottom-28 right-[10%] -z-10 h-60 w-[58%] rotate-[-13deg] rounded-[50%] border-t-2 border-[#e8ad35]/80" />
        <div className="absolute bottom-0 right-0 -z-10 h-1.5 w-2/3 bg-gradient-to-r from-transparent via-[#a20e2b] to-[#f4bd43]" />

        <div className="mx-auto flex min-h-[275px] max-w-[1440px] items-center px-5 py-9 sm:min-h-[320px] sm:px-8 lg:min-h-[355px] lg:px-12">
          <div className="max-w-xl text-white">
            <div className="mb-4 flex items-center gap-2 text-[10px] font-medium text-white/75 sm:text-xs">
              <Link href="/" className="transition hover:text-[#ffd36c]">
                <i className="fa-solid fa-house mr-1.5" /> Home
              </Link>
              <i className="fa-solid fa-chevron-right text-[8px]" />
              <span className="text-[#ffd36c]">Our Portfolio</span>
            </div>

            <span className="text-[10px] font-bold text-[#ffcf5e] sm:text-xs">
              <i className="fa-solid fa-circle text-[6px] align-middle" />{' '}
              {currentHero.badge}
            </span>
            <h1 className="mt-2 text-4xl font-black leading-[0.98] sm:text-5xl lg:text-6xl">
              {currentHero.headingPrefix}
              <span className="block text-[#ff3048]">
                {currentHero.highlightTitle}
              </span>
            </h1>
            <p className="mt-3 max-w-md text-[11px] leading-5 text-white/85 sm:text-sm sm:leading-6">
              {currentHero.description}
            </p>
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f52c42] to-[#b80e2b] px-5 py-2.5 text-[10px] font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:text-xs"
            >
              Let&apos;s Discuss Your Project
              <i className="fa-solid fa-arrow-right" />
            </Link>

            {heroSlides.length > 1 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => {
                      setHeroImgFailed(false);
                      setActiveSlideIndex(idx);
                    }}
                    className={`rounded-full px-3 py-1 text-[10px] font-bold transition ${
                      idx === activeSlideIndex
                        ? 'bg-[#ffd36c] text-[#26151a]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {slide.highlightTitle}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pointer-events-none absolute right-[7%] top-[22%] hidden -rotate-6 text-right font-serif text-xl italic leading-tight text-white/90 drop-shadow-lg sm:block lg:right-[10%] lg:text-2xl">
          Build
          <br />
          Grow
          <br />
          Succeed
        </div>
      </section>

      {/* Filter tabs */}
      <section className="px-3 pb-2 pt-5 sm:px-5 sm:pt-7">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-center gap-1.5 sm:gap-2">
          {filters.map((filter) => {
            const isActive = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                aria-pressed={isActive}
                className={`rounded-full px-3 py-2 text-[9px] font-extrabold transition-all duration-200 sm:px-4 sm:text-[10px] ${
                  isActive
                    ? 'bg-[#a20e2b] text-white shadow-md shadow-[#a20e2b]/20'
                    : 'border border-[#eee3df] bg-white text-[#49383d] hover:border-[#a20e2b]/30 hover:bg-[#fff0ed] hover:text-[#a20e2b]'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </section>

      {/* Projects grid */}
      <section className="px-3 pb-8 pt-3 sm:px-5 sm:pb-10 sm:pt-4 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          {loading ? (
            <div className="rounded-2xl border border-[#eee4df] bg-white px-5 py-12 text-center text-xs font-semibold text-[#74666a]">
              Loading portfolio projects...
            </div>
          ) : filteredProjects.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
              {filteredProjects.map((project) => (
                <article
                  key={project.id}
                  className="group overflow-hidden rounded-xl border border-[#eee4df] bg-white p-2 shadow-[0_3px_12px_rgba(55,24,29,0.06)] transition duration-300 hover:-translate-y-1 hover:border-[#e5c17d] hover:shadow-[0_12px_28px_rgba(55,24,29,0.13)] sm:rounded-2xl sm:p-2.5"
                >
                  <div className="relative h-[145px] overflow-hidden rounded-lg bg-gradient-to-br from-[#28151a] via-[#5a1827] to-[#a20e2b] sm:h-[165px] lg:h-[175px]">
                    <img
                      src={project.image}
                      alt={project.imageAlt}
                      loading="lazy"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src !== defaultProjectImage) {
                          target.src = defaultProjectImage;
                        } else {
                          target.style.display = 'none';
                        }
                      }}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#170b13]/45 via-transparent to-transparent opacity-70" />
                    <span className="absolute left-2.5 top-2.5 rounded-full border border-white/30 bg-white/90 px-2.5 py-1 text-[8px] font-extrabold text-[#861027] shadow-sm">
                      {project.category}
                    </span>
                  </div>

                  <div className="px-1.5 pb-1 pt-3 sm:px-2 sm:pb-2">
                    <h2 className="text-[12px] font-extrabold leading-tight text-[#28151a] sm:text-sm">
                      {project.title}
                    </h2>
                    <p className="mt-1.5 min-h-[30px] text-[9px] leading-4 text-[#74666a] sm:text-[10px]">
                      {project.description}
                    </p>
                    {project.link ? (
                      <a
                        href={project.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[9px] font-extrabold text-[#a20e2b] transition hover:gap-2 hover:text-[#d39a25] sm:text-[10px]"
                      >
                        View Project{' '}
                        <i className="fa-solid fa-arrow-right text-[8px]" />
                      </a>
                    ) : (
                      <Link
                        href="/contact"
                        className="mt-2 inline-flex items-center gap-1 text-[9px] font-extrabold text-[#a20e2b] transition hover:gap-2 hover:text-[#d39a25] sm:text-[10px]"
                      >
                        View Project{' '}
                        <i className="fa-solid fa-arrow-right text-[8px]" />
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#e6d6d0] bg-white px-5 py-12 text-center">
              <i className="fa-regular fa-folder-open text-3xl text-[#a20e2b]" />
              <p className="mt-3 text-sm font-bold text-[#4b101c]">
                No projects in this category yet
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Please check another category.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Bottom CTA banner */}
      <section className="px-3 pb-7 sm:px-5 sm:pb-10 lg:px-8">
        <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-xl bg-gradient-to-r from-[#07152e] via-[#102b58] to-[#1c3f78] shadow-lg sm:rounded-2xl">
          {!ctaImgFailed && (
            <img
              src={LOCAL_PORTFOLIO_CTA_IMAGE}
              alt="Start your project with us"
              onError={() => setCtaImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center opacity-60"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#07152e] via-[#102b58]/90 to-[#102b58]/30" />
          <div className="relative flex min-h-[125px] items-center justify-between gap-3 px-5 py-6 sm:min-h-[155px] sm:px-8 lg:px-12">
            <div className="max-w-lg text-white">
              <h2 className="text-lg font-black sm:text-2xl">
                Have a Project in Mind?
              </h2>
              <p className="mt-1 text-[9px] leading-4 text-white/80 sm:text-xs">
                Let&apos;s turn your ideas into a powerful digital solution.
              </p>
              <Link
                href="/contact"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f52c42] to-[#b80e2b] px-4 py-2 text-[9px] font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg sm:text-[10px]"
              >
                Contact Us Now <i className="fa-solid fa-arrow-right" />
              </Link>
            </div>
            <div className="mr-2 hidden h-20 w-20 items-center justify-center rounded-full border border-[#ffd36c]/40 bg-white/10 text-4xl text-[#ffd36c] sm:flex lg:mr-8 lg:h-24 lg:w-24 lg:text-5xl">
              <i className="fa-solid fa-rocket" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
