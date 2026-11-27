'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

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

type AboutHeroSlide = {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
};

const LOCAL_ABOUT_HERO_IMAGE = '/images/about-hero.jpg';
const LOCAL_ABOUT_STORY_IMAGE = '/images/about-story.jpg';

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  if (clean.includes('images.unsplash.com')) return false;
  return true;
}

const defaultAboutHero: AboutHeroSlide = {
  id: 'default-about',
  badge: 'Who We Are',
  title: 'About Us',
  subtitle: 'Turning Ideas into Digital Success',
  description:
    'We are a passionate team of developers, designers and innovators, dedicated to delivering high-quality software solutions for a better tomorrow.',
  image: LOCAL_ABOUT_HERO_IMAGE,
};

const values = [
  {
    icon: 'fa-handshake',
    title: 'Integrity',
    description: 'We believe in honesty and transparency.',
  },
  {
    icon: 'fa-lightbulb',
    title: 'Innovation',
    description: 'We embrace new ideas and technologies.',
  },
  {
    icon: 'fa-award',
    title: 'Excellence',
    description: 'We strive for the highest quality in everything we do.',
  },
  {
    icon: 'fa-users',
    title: 'Customer First',
    description: 'Your success is our top priority.',
  },
];

const technologies = [
  {
    name: 'React',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
  },
  {
    name: 'Node.js',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg',
  },
  {
    name: 'Python',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg',
  },
  {
    name: 'Java',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/java/java-original.svg',
  },
  {
    name: 'Next.js',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg',
  },
  {
    name: 'MongoDB',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mongodb/mongodb-original.svg',
  },
  {
    name: 'PostgreSQL',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg',
  },
  {
    name: 'MySQL',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/mysql/mysql-original.svg',
  },
  {
    name: 'SQL',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/azuresqldatabase/azuresqldatabase-original.svg',
  },
  {
    name: 'Docker',
    image:
      'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/docker/docker-original.svg',
  },
];

function mapAboutSliders(rows: PageSliderRow[]): AboutHeroSlide[] {
  return rows
    .filter((row) => row.is_active && isSafeImageUrl(row.image_url))
    .map((row) => ({
      id: String(row.id),
      badge: (row.badge_text || '').trim() || defaultAboutHero.badge,
      title: (row.title || '').trim() || defaultAboutHero.title,
      subtitle: defaultAboutHero.subtitle,
      description: (row.subtitle || '').trim() || defaultAboutHero.description,
      image: row.image_url.trim(),
    }));
}

export default function AboutPage() {
  const supabase = useMemo(() => createClient(), []);
  const [slides, setSlides] = useState<AboutHeroSlide[]>([defaultAboutHero]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [storyImage, setStoryImage] = useState<string>(LOCAL_ABOUT_STORY_IMAGE);
  const [storyAlt, setStoryAlt] = useState<string>(
    'Indian Soft Solution team collaborating'
  );
  const [storyImgFailed, setStoryImgFailed] = useState(false);

  const loadAboutStoryImage = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'about-story')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(1);

    if (!error && Array.isArray(data) && data.length > 0) {
      const row = data[0] as PageSliderRow;
      if (isSafeImageUrl(row.image_url)) {
        setStoryImage(row.image_url.trim());
        setStoryImgFailed(false);
      } else {
        setStoryImage(LOCAL_ABOUT_STORY_IMAGE);
      }
      if ((row.title || '').trim()) {
        setStoryAlt(row.title.trim());
      } else {
        setStoryAlt('Indian Soft Solution team collaborating');
      }
      return;
    }

    setStoryImage(LOCAL_ABOUT_STORY_IMAGE);
    setStoryAlt('Indian Soft Solution team collaborating');
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const loadAboutSliders = async () => {
      const { data, error } = await supabase
        .from('page_sliders')
        .select('*')
        .ilike('page_key', 'about')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });

      if (!active) return;

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = mapAboutSliders(data as PageSliderRow[]);
        if (mapped.length > 0) {
          setSlides(mapped);
          setHeroImgFailed(false);
          setActiveIndex((prev) => (prev < mapped.length ? prev : 0));
          return;
        }
      }

      setSlides([defaultAboutHero]);
      setHeroImgFailed(false);
      setActiveIndex(0);
    };

    void loadAboutSliders();
    void loadAboutStoryImage();

    const channel = supabase
      .channel('about-page-sliders-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_sliders',
        },
        () => {
          void loadAboutSliders();
          void loadAboutStoryImage();
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [loadAboutStoryImage, supabase]);

  const currentHero = slides[activeIndex] || slides[0] || defaultAboutHero;

  return (
    <main className="w-full overflow-hidden bg-[#fffaf5] text-[#27151a]">
      {/* Font Awesome icons */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      {/* Hero / About banner */}
      <section className="relative min-h-[270px] overflow-hidden bg-gradient-to-r from-[#3d0f19] via-[#5e1425] to-[#26080f] sm:min-h-[310px] lg:min-h-[350px]">
        <div className="absolute inset-0">
          {!heroImgFailed && currentHero.image && (
            <img
              src={currentHero.image}
              alt={currentHero.title}
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover object-center transition-all duration-500"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#3d0f19] via-[#3d0f19]/95 to-[#3d0f19]/15" />
          <div className="absolute inset-y-0 left-[38%] hidden w-40 -skew-x-[24deg] border-r-[10px] border-[#f0b83f] bg-[#8d1429]/90 lg:block" />
        </div>

        <div className="relative mx-auto flex min-h-[270px] max-w-[1440px] items-center px-5 py-10 sm:min-h-[310px] sm:px-8 lg:min-h-[350px] lg:px-12">
          <div className="max-w-xl text-white">
            <div className="mb-5 flex items-center gap-2 text-[11px] font-medium text-white/75">
              <Link href="/" className="transition hover:text-[#ffd36c]">
                <i className="fa-solid fa-house mr-1.5" /> Home
              </Link>
              <i className="fa-solid fa-chevron-right text-[8px]" />
              <span className="text-[#ffd36c]">About Us</span>
            </div>

            <span className="inline-flex rounded-full border border-[#f1bd4c]/40 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#ffd36c]">
              {currentHero.badge}
            </span>
            <h1 className="mt-3 text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">
              {currentHero.title}
            </h1>
            <p className="mt-2 text-lg font-extrabold leading-tight text-[#ffd36c] sm:text-2xl">
              Turning Ideas into
              <br />
              Digital Success
            </p>
            <p className="mt-3 max-w-md text-xs leading-5 text-white/85 sm:text-sm sm:leading-6">
              {currentHero.description}
            </p>

            {slides.length > 1 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {slides.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setHeroImgFailed(false);
                      setActiveIndex(idx);
                    }}
                    className={`rounded-full px-3 py-1 text-[10px] font-bold transition ${
                      idx === activeIndex
                        ? 'bg-[#ffd36c] text-[#3d0f19]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Our story */}
      <section className="px-4 py-10 sm:px-6 lg:py-14">
        <div className="mx-auto grid max-w-6xl items-start gap-7 md:grid-cols-[0.95fr_1.05fr] md:gap-10">
          <div className="relative md:sticky md:top-24">
            <div className="absolute -bottom-3 -left-3 h-24 w-24 rounded-bl-[28px] border-b-4 border-l-4 border-[#e9ae35]" />
            <div className="relative z-10 flex h-[220px] w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#4b101c] via-[#8e1024] to-[#27151a] shadow-lg sm:h-[280px] lg:h-[320px]">
              {!storyImgFailed && storyImage && (
                <img
                  src={storyImage}
                  alt={storyAlt}
                  onError={() => setStoryImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
              {storyImgFailed && (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-2xl text-[#ffd36c]">
                  <i className="fa-solid fa-building" />
                </div>
              )}
            </div>
            <div className="absolute -right-2 -top-2 z-20 rounded-xl bg-[#8b1025] px-4 py-2 text-white shadow-lg">
              <p className="text-lg font-black leading-none">ISS</p>
              <p className="mt-1 text-[8px] text-[#ffe1a0]">Smart Solutions</p>
            </div>
          </div>

          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#a20e29]">
              Get to know us
            </span>
            <h2 className="mt-2 text-3xl font-black text-[#4b101c] sm:text-4xl">
              Our <span className="text-[#a20e29]">Story</span>
            </h2>
            <h3 className="mt-2 text-base font-extrabold text-[#27151a] sm:text-lg">
              Building Ideas. Creating Digital Success.
            </h3>
            <div className="mt-3 h-1 w-16 rounded-full bg-[#eab13b]" />

            <p className="mt-4 text-sm leading-7 text-[#594b4d]">
              Indian Soft Solution was founded by{' '}
              <strong className="font-bold text-[#27151a]">
                Ranjit Kumar Chauhan
              </strong>{' '}
              with a clear vision — to help businesses grow through innovative,
              reliable, and affordable digital solutions.
            </p>
            <p className="mt-3 text-sm leading-7 text-[#594b4d]">
              What started as a passion for technology and innovation has grown
              into a digital solutions company dedicated to helping businesses
              establish their online presence, simplify their operations, and
              achieve long-term success.
            </p>
            <p className="mt-3 text-sm leading-7 text-[#594b4d]">
              Under the leadership of Ranjit Kumar Chauhan, Indian Soft Solution
              focuses on delivering modern website development, desktop
              applications, ERP solutions, business management software, and
              customized digital services that solve real-world business
              challenges.
            </p>
            <p className="mt-3 text-sm leading-7 text-[#594b4d]">
              We believe every business deserves the opportunity to grow with
              technology. That&apos;s why we combine creativity, technical
              expertise, and a customer-first approach to turn ideas into
              practical digital solutions.
            </p>
            <p className="mt-3 text-sm leading-7 text-[#27151a]">
              <strong>
                Our mission is simple: Your Ideas, Our Technology, Your Success.
              </strong>
            </p>
            <p className="mt-3 text-sm leading-7 text-[#594b4d]">
              At Indian Soft Solution, we don&apos;t just build software and
              websites — we build lasting relationships and digital
              opportunities for a better tomorrow.
            </p>

            <div className="mt-4 border-t border-[#f0e3dc] pt-3">
              <p className="text-sm font-black text-[#27151a]">
                Ranjit Kumar Chauhan
              </p>
              <p className="text-xs italic text-[#746568]">
                Founder &amp; Owner – Indian Soft Solution
              </p>
            </div>

            <Link
              href="/contact"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8d1025] to-[#5a0b19] px-5 py-3 text-xs font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              Know More About Us <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-[#fff3e7] px-4 py-10 sm:px-6 lg:py-12">
        <div className="mx-auto max-w-6xl">
          <div className="mb-7 text-center">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#a20e29]">
              What guides us
            </span>
            <h2 className="mt-1 text-3xl font-black text-[#4b101c]">
              Our <span className="text-[#a20e29]">Values</span>
            </h2>
            <p className="mt-1 text-xs text-[#766365]">
              The principles that drive us
            </p>
            <div className="mx-auto mt-3 h-1 w-14 rounded-full bg-[#eab13b]" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((value) => (
              <article
                key={value.title}
                className="group rounded-2xl border border-[#f0dfd2] bg-white px-5 py-6 text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#e9bd67] hover:shadow-lg"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#fff0e9] text-xl text-[#8e1024] transition group-hover:bg-[#8e1024] group-hover:text-[#ffd36c]">
                  <i className={`fa-solid ${value.icon}`} />
                </div>
                <h3 className="mt-4 text-base font-extrabold text-[#4b101c]">
                  {value.title}
                </h3>
                <p className="mt-2 text-xs leading-5 text-[#746568]">
                  {value.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Expertise and CTA */}
      <section className="px-4 py-10 sm:px-6 lg:py-14">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#a20e29]">
              What we work with
            </span>
            <h2 className="mt-1 text-3xl font-black text-[#4b101c]">
              Our <span className="text-[#a20e29]">Expertise</span>
            </h2>
            <p className="mt-1 text-xs text-[#766365]">
              Technologies &amp; Skills We Work With
            </p>

            <div className="mt-5 grid grid-cols-5 gap-2 sm:gap-3">
              {technologies.map((technology) => (
                <div
                  key={technology.name}
                  title={technology.name}
                  className="flex min-h-[66px] flex-col items-center justify-center gap-2 rounded-xl border border-[#f0e3dc] bg-white p-2 shadow-sm transition hover:-translate-y-1 hover:border-[#e8bd67] hover:shadow-md"
                >
                  <img
                    src={technology.image}
                    alt={technology.name}
                    loading="lazy"
                    className="h-7 w-7 object-contain"
                  />
                  <span className="text-[9px] font-bold text-[#57464a] sm:text-[10px]">
                    {technology.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#8e1024] via-[#680c1c] to-[#3d0f19] px-6 py-8 text-white shadow-xl sm:px-9 sm:py-10">
            <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full border-[22px] border-[#f5c34e]/15" />
            <div className="absolute -bottom-20 -left-12 h-48 w-48 rounded-full border-[18px] border-[#f5c34e]/15" />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ffd36c]">
                  Your next big idea starts here
                </span>
                <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">
                  Let&apos;s Grow
                  <br />
                  Together
                </h2>
                <p className="mt-3 max-w-xs text-xs leading-5 text-white/80 sm:text-sm">
                  Partner with us for innovative, scalable and result-driven
                  digital solutions.
                </p>
                <Link
                  href="/contact"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ffdc70] to-[#e9a927] px-5 py-3 text-[11px] font-extrabold text-[#35100f] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
                >
                  Contact Us Now <i className="fa-solid fa-arrow-right" />
                </Link>
              </div>
              <div className="mt-10 hidden h-20 w-20 shrink-0 items-center justify-center rounded-full border border-[#ffd36c]/40 bg-white/10 text-4xl text-[#ffd36c] sm:flex">
                <i className="fa-solid fa-rocket" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}