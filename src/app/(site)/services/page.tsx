'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

type ServiceRow = {
  id: number;
  title: string;
  category: string | null;
  status: string | null;
  description: string | null;
  image_url: string | null;
  created_at?: string;
};

type SiteService = {
  id: number;
  title: string;
  category: string;
  description: string;
  image: string;
  icon: string;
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

type HeroSlide = {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
};

const DEFAULT_SERVICE_IMAGE = '/images/services-default.jpg';
const DEFAULT_HERO_IMAGE = '/images/services-hero.jpg';
const DEFAULT_TEAM_IMAGE = '/images/services-team.jpg';

const defaultHero: HeroSlide = {
  id: 'default-services',
  badge: 'Our Services',
  title: 'Our Services',
  subtitle:
    'Delivering innovative and reliable digital solutions to help your business grow and succeed.',
  description:
    'Explore our professional technology services, designed around your business goals.',
  image: DEFAULT_HERO_IMAGE,
};

function isSafeImageUrl(url?: string | null) {
  const value = (url || '').trim();
  if (!value) return false;
  const lower = value.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return false;
  }
  return (
    value.startsWith('/') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('data:image/')
  );
}

function getIcon(category: string, title: string) {
  const key = `${category} ${title}`.toLowerCase();
  if (key.includes('web')) return 'fa-code';
  if (
    key.includes('commerce') ||
    key.includes('store') ||
    key.includes('shop')
  )
    return 'fa-cart-shopping';
  if (key.includes('app') || key.includes('mobile'))
    return 'fa-mobile-screen-button';
  if (key.includes('market') || key.includes('social')) return 'fa-chart-column';
  if (key.includes('seo') || key.includes('search'))
    return 'fa-magnifying-glass';
  if (key.includes('cloud')) return 'fa-cloud';
  if (key.includes('support') || key.includes('maintenance'))
    return 'fa-headset';
  if (key.includes('erp') || key.includes('business')) return 'fa-gears';
  if (key.includes('school') || key.includes('education'))
    return 'fa-graduation-cap';
  if (key.includes('event') || key.includes('marriage'))
    return 'fa-calendar-check';
  if (key.includes('whatsapp') || key.includes('automat')) return 'fa-robot';
  if (key.includes('desktop')) return 'fa-desktop';
  return 'fa-layer-group';
}

function mapService(row: ServiceRow): SiteService {
  const category = row.category || 'Development';
  return {
    id: row.id,
    title: row.title,
    category,
    description:
      row.description?.trim() ||
      'A modern and reliable digital solution tailored to your business needs.',
    image: isSafeImageUrl(row.image_url)
      ? row.image_url!.trim()
      : DEFAULT_SERVICE_IMAGE,
    icon: getIcon(category, row.title),
  };
}

function mapHeroSlides(rows: PageSliderRow[]): HeroSlide[] {
  return rows
    .filter((row) => row.is_active && isSafeImageUrl(row.image_url))
    .map((row) => ({
      id: String(row.id),
      badge: row.badge_text?.trim() || 'Our Services',
      title: row.title?.trim() || 'Our Services',
      subtitle:
        'Delivering innovative and reliable digital solutions to help your business grow and succeed.',
      description: row.subtitle?.trim() || defaultHero.description,
      image: row.image_url.trim(),
    }));
}

const reasons = [
  'Experienced & Skilled Team',
  'Client-Centric Approach',
  'On-Time Delivery',
  'Affordable Pricing',
  'Reliable Support',
];

const technologies = [
  {
    name: 'React',
    icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
  },
  {
    name: 'Node.js',
    icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg',
  },
  {
    name: 'Python',
    icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg',
  },
];

const stats = [
  { icon: 'fa-users', value: '500+', label: 'Happy Clients' },
  { icon: 'fa-trophy', value: '5+', label: 'Years Experience' },
  { icon: 'fa-handshake', value: '1000+', label: 'Projects Delivered' },
  { icon: 'fa-headset', value: '99%', label: 'Client Satisfaction' },
];

export default function ServicesPage() {
  const supabase = useMemo(() => createClient(), []);
  const [services, setServices] = useState<SiteService[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([defaultHero]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const [advantageImage, setAdvantageImage] = useState(DEFAULT_TEAM_IMAGE);
  const [advantageCaption, setAdvantageCaption] = useState(
    'Technology with a human touch'
  );
  const [advantageImageFailed, setAdvantageImageFailed] = useState(false);

  const loadServices = useCallback(async () => {
    const { data, error } = await supabase
      .from('services')
      .select('id, title, category, status, description, image_url, created_at')
      .eq('status', 'Active')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      const mapped = (data as ServiceRow[]).map(mapService);
      setServices(mapped);
      setSelectedId((current) =>
        current !== null && mapped.some((item) => item.id === current)
          ? current
          : mapped[0]?.id ?? null
      );
    } else {
      setServices([]);
      setSelectedId(null);
    }
    setLoading(false);
  }, [supabase]);

  const loadHero = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'services')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    const mapped =
      !error && Array.isArray(data)
        ? mapHeroSlides(data as PageSliderRow[])
        : [];
    const finalSlides = mapped.length ? mapped : [defaultHero];

    setHeroSlides(finalSlides);
    setActiveSlide((current) =>
      current >= 0 && current < finalSlides.length ? current : 0
    );
    setHeroImageFailed(false);
  }, [supabase]);

  const loadAdvantage = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'services-advantage')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(1);

    if (!error && Array.isArray(data) && data.length) {
      const row = data[0] as PageSliderRow;
      setAdvantageImage(
        isSafeImageUrl(row.image_url)
          ? row.image_url.trim()
          : DEFAULT_TEAM_IMAGE
      );
      setAdvantageCaption(row.title?.trim() || 'Technology with a human touch');
    } else {
      setAdvantageImage(DEFAULT_TEAM_IMAGE);
      setAdvantageCaption('Technology with a human touch');
    }
    setAdvantageImageFailed(false);
  }, [supabase]);

  useEffect(() => {
    void loadServices();
    void loadHero();
    void loadAdvantage();

    const serviceChannel = supabase
      .channel('services-public-page-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'services' },
        () => void loadServices()
      )
      .subscribe();

    const sliderChannel = supabase
      .channel('services-public-slider-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'page_sliders' },
        () => {
          void loadHero();
          void loadAdvantage();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(serviceChannel);
      void supabase.removeChannel(sliderChannel);
    };
  }, [supabase, loadServices, loadHero, loadAdvantage]);

  const selectedService =
    services.find((service) => service.id === selectedId) || services[0];
  const currentHero = heroSlides[activeSlide] || defaultHero;

  const goPrevSlide = () => {
    if (heroSlides.length <= 1) return;
    setHeroImageFailed(false);
    setActiveSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const goNextSlide = () => {
    if (heroSlides.length <= 1) return;
    setHeroImageFailed(false);
    setActiveSlide((prev) => (prev + 1) % heroSlides.length);
  };

  return (
    <main className="w-full overflow-hidden bg-[#fff9f3] text-[#28151a]">
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      {/* HERO BANNER */}
      <section className="relative isolate min-h-[250px] overflow-hidden bg-gradient-to-r from-[#4b0715] via-[#810d27] to-[#4b0715] sm:min-h-[290px] lg:min-h-[320px]">
        {!heroImageFailed && currentHero.image && (
          <img
            key={currentHero.id}
            src={currentHero.image}
            alt={currentHero.title}
            onError={() => setHeroImageFailed(true)}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-all duration-500"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#4b0715]/92 via-[#810d27]/75 to-[#4b0715]/30" />
        <div className="absolute -right-10 top-0 -z-10 h-full w-[42%] skew-x-[-25deg] border-l-[8px] border-[#f4bd43]/70 bg-[#8d1028]/15" />

        <div className="mx-auto flex min-h-[250px] max-w-[1440px] items-center px-5 py-7 sm:min-h-[290px] sm:px-8 lg:min-h-[320px] lg:px-12">
          <div className="max-w-2xl text-white">
            <div className="mb-4 flex items-center gap-2 text-[10px] font-semibold text-white/80 sm:text-xs">
              <Link href="/" className="transition hover:text-[#ffd36c]">
                <i className="fa-solid fa-house mr-1.5" /> Home
              </Link>
              <i className="fa-solid fa-chevron-right text-[8px]" />
              <span className="text-[#ffd36c]">Services</span>
            </div>
            <span className="inline-flex rounded-full border border-[#f1bd4c]/40 bg-white/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#ffd36b] sm:text-[10px]">
              {currentHero.badge}
            </span>
            <h1 className="mt-2 text-4xl font-black leading-tight sm:text-5xl">
              {currentHero.title === 'Our Services' ? (
                <>
                  Our <span className="text-[#ffd12f]">Services</span>
                </>
              ) : (
                currentHero.title
              )}
            </h1>
            <p className="mt-2 max-w-xl text-xs font-semibold leading-5 text-white/90 sm:text-sm">
              {currentHero.subtitle}
            </p>
            <p className="mt-1 max-w-lg text-[10px] leading-5 text-white/75 sm:text-xs">
              {currentHero.description}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ffdc70] to-[#e9a927] px-5 py-2.5 text-[10px] font-extrabold text-[#35100f] shadow-lg transition hover:-translate-y-0.5 sm:text-xs"
              >
                Get a Free Consultation <i className="fa-solid fa-arrow-right" />
              </Link>

              {heroSlides.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrevSlide}
                    aria-label="Previous slide"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/30 text-xs text-white transition hover:bg-black/50"
                  >
                    <i className="fa-solid fa-chevron-left" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextSlide}
                    aria-label="Next slide"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/30 text-xs text-white transition hover:bg-black/50"
                  >
                    <i className="fa-solid fa-chevron-right" />
                  </button>
                </div>
              )}
            </div>

            {heroSlides.length > 1 && (
              <div className="mt-3 flex gap-2">
                {heroSlides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`Show slide ${index + 1}`}
                    onClick={() => {
                      setHeroImageFailed(false);
                      setActiveSlide(index);
                    }}
                    className={`h-2 rounded-full transition-all ${
                      index === activeSlide
                        ? 'w-7 bg-[#ffd36c]'
                        : 'w-2 bg-white/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* DYNAMIC SERVICE SIDEBAR + SERVICE DETAIL */}
      <section className="px-3 py-5 sm:px-5 sm:py-7 lg:px-7">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch gap-4 lg:grid-cols-[265px_minmax(0,1fr)] lg:gap-5">
          <aside className="overflow-hidden rounded-xl border border-[#eadbd4] bg-white shadow-[0_5px_20px_rgba(70,15,28,0.07)]">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#760d25] to-[#a31332] px-4 py-3 text-white">
              <i className="fa-solid fa-gear text-[#ffd36c]" />
              <h2 className="text-sm font-extrabold">Our Services</h2>
            </div>
            {loading ? (
              <div className="px-4 py-8 text-center text-xs text-gray-500">
                Loading services...
              </div>
            ) : services.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs leading-5 text-gray-500">
                No active services found. Add and activate services from your
                admin panel.
              </div>
            ) : (
              <nav
                className="max-h-[470px] overflow-y-auto p-1.5"
                aria-label="Available services"
              >
                {services.map((service) => {
                  const active = service.id === selectedService?.id;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => setSelectedId(service.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left text-[11px] font-bold transition sm:text-xs ${
                        active
                          ? 'bg-gradient-to-r from-[#ffd84f] to-[#f5b928] text-[#3c1a10] shadow-sm'
                          : 'text-[#33252a] hover:bg-[#fff2e9] hover:text-[#941027]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <i
                          className={`fa-solid ${service.icon} w-4 shrink-0 text-sm`}
                        />
                        <span className="truncate">{service.title}</span>
                      </span>
                      <i className="fa-solid fa-chevron-right shrink-0 text-[9px]" />
                    </button>
                  );
                })}
              </nav>
            )}
            <div className="m-2 mt-3 rounded-lg bg-gradient-to-br from-[#69091d] to-[#a31332] p-4 text-center text-white">
              <i className="fa-solid fa-headset text-2xl text-[#ffd36c]" />
              <h3 className="mt-2 text-sm font-extrabold">Need Help?</h3>
              <p className="mt-1 text-[10px] text-white/80">
                Our team is here to help!
              </p>
              <Link
                href="/contact"
                className="mt-3 inline-flex rounded-full bg-[#ffd044] px-5 py-2 text-[10px] font-extrabold text-[#42111a] transition hover:bg-white"
              >
                Contact Us <i className="fa-solid fa-arrow-right ml-1" />
              </Link>
            </div>
          </aside>

          <div className="flex min-h-[440px] flex-col overflow-hidden rounded-xl border border-[#f0e3dc] bg-white shadow-[0_5px_22px_rgba(70,15,28,0.06)]">
            {loading ? (
              <div className="flex flex-1 items-center justify-center p-10 text-sm font-semibold text-gray-500">
                Loading our services...
              </div>
            ) : selectedService ? (
              <>
                <div className="grid flex-1 items-center gap-5 p-4 sm:p-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-7 lg:p-7">
                  <div className="order-2 lg:order-1">
                    <span className="inline-flex rounded-full bg-[#fff0e9] px-3 py-1.5 text-[9px] font-extrabold text-[#941027] sm:text-[10px]">
                      {selectedService.category}
                    </span>
                    <h2 className="mt-3 text-xl font-black leading-tight text-[#171b2c] sm:text-2xl lg:text-[27px]">
                      {selectedService.title}{' '}
                      <span className="text-[#941027]">
                        for Your Business Growth
                      </span>
                    </h2>
                    <p className="mt-3 text-[11px] leading-5 text-[#55494d] sm:text-xs sm:leading-6">
                      {selectedService.description}
                    </p>
                    <ul className="mt-4 space-y-2">
                      {[
                        'Professional & User-Friendly Solution',
                        'Responsive and Easy to Use',
                        'Reliable Performance',
                        'Affordable Pricing',
                      ].map((feature) => (
                        <li
                          key={feature}
                          className="flex items-center gap-2 text-[10px] font-semibold text-[#3c3035] sm:text-xs"
                        >
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#9b102b] text-[8px] text-white">
                            <i className="fa-solid fa-check" />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`/contact?service=${encodeURIComponent(
                        selectedService.title
                      )}`}
                      className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8e1024] to-[#5b0b19] px-5 py-2.5 text-[10px] font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg sm:text-xs"
                    >
                      Get a Free Quote <i className="fa-solid fa-arrow-right" />
                    </Link>
                  </div>

                  <div className="relative order-1 flex aspect-[16/10] min-h-[210px] items-center justify-center overflow-hidden rounded-xl border border-[#e7dcd6] bg-[#06183a] lg:order-2 lg:min-h-[290px]">
                    {selectedService.image !== DEFAULT_SERVICE_IMAGE ? (
                      <img
                        key={selectedService.id}
                        src={selectedService.image}
                        alt={selectedService.title}
                        className="h-full w-full object-contain p-1.5"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center px-5 text-center text-white">
                        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/10 text-4xl text-[#ffd36c] shadow-lg">
                          <i className={`fa-solid ${selectedService.icon}`} />
                        </div>
                        <p className="mt-4 text-sm font-black">
                          {selectedService.title}
                        </p>
                        <p className="mt-1 text-[10px] text-white/75">
                          Indian Soft Solution
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-[#f2e3dc] bg-[#fff8f4] p-3 sm:grid-cols-4 sm:gap-0 sm:p-4">
                  {[
                    {
                      icon: 'fa-laptop-code',
                      title: 'Modern Solutions',
                      text: 'Built for your needs',
                    },
                    {
                      icon: 'fa-shield-halved',
                      title: 'Reliable Quality',
                      text: 'Secure & dependable',
                    },
                    {
                      icon: 'fa-chart-line',
                      title: 'Business Growth',
                      text: 'Designed to scale',
                    },
                    {
                      icon: 'fa-headset',
                      title: 'Dedicated Support',
                      text: 'Here when you need us',
                    },
                  ].map((item, index) => (
                    <div
                      key={item.title}
                      className={`flex items-center justify-center gap-2 px-2 text-center sm:flex-col sm:border-r sm:border-[#e4c8bd] sm:py-1 ${
                        index === 3 ? 'sm:border-r-0' : ''
                      }`}
                    >
                      <i
                        className={`fa-solid ${item.icon} text-base text-[#a20e29] sm:text-lg`}
                      />
                      <div>
                        <p className="text-[9px] font-extrabold text-[#4b101c] sm:text-[10px]">
                          {item.title}
                        </p>
                        <p className="text-[8px] text-[#766365] sm:text-[9px]">
                          {item.text}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <i className="fa-solid fa-layer-group text-4xl text-[#a20e29]" />
                <h2 className="mt-4 text-lg font-extrabold text-[#4b101c]">
                  Our Services
                </h2>
                <p className="mt-2 max-w-sm text-xs leading-5 text-gray-500">
                  Active services added from your admin panel will appear here
                  automatically.
                </p>
                <Link
                  href="/contact"
                  className="mt-4 rounded-full bg-[#941027] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Contact Us
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE INDIAN SOFT SOLUTION */}
      <section className="px-4 pb-8 sm:px-6 sm:pb-10">
        <div className="mx-auto grid max-w-6xl items-center gap-6 rounded-2xl bg-[#fff1e6] p-3 sm:gap-8 sm:p-5 lg:grid-cols-2 lg:p-6">
          <div className="relative flex aspect-[10/7] w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#4b101c] via-[#8e1024] to-[#28151a]">
            {!advantageImageFailed && advantageImage && (
              <img
                src={advantageImage}
                alt={advantageCaption}
                onError={() => setAdvantageImageFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#3d0f19]/35 via-transparent to-transparent" />
            {advantageImageFailed && (
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-xl text-[#ffd36c] backdrop-blur-md">
                <i className="fa-solid fa-people-group" />
              </div>
            )}
            {advantageCaption.trim().toLowerCase() !==
              'technology with a human touch' && (
              <div className="absolute bottom-3 left-3 z-10 rounded-lg border border-white/50 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
                <p className="text-[10px] font-extrabold text-[#32141b] sm:text-xs">
                  {advantageCaption}
                </p>
              </div>
            )}
          </div>

          <div className="px-1 py-2 sm:px-2">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#a20e29] sm:text-[10px]">
              The ISS advantage
            </span>
            <h2 className="mt-1 text-xl font-black text-[#4b101c] sm:text-2xl">
              Why Choose{' '}
              <span className="text-[#a20e29]">Indian Soft Solution?</span>
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {reasons.map((reason) => (
                <div
                  key={reason}
                  className="flex items-center gap-2 text-[10px] font-semibold text-[#4d3c40] sm:text-xs"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#8e1024] text-[9px] text-white">
                    <i className="fa-solid fa-check" />
                  </span>
                  {reason}
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {technologies.map((technology) => (
                <div
                  key={technology.name}
                  className="flex items-center gap-2 rounded-lg border border-[#f0dfd2] bg-white px-3 py-2"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#f7f7f7]">
                    <img
                      src={technology.icon}
                      alt={technology.name}
                      className="h-5 w-5"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#4d3c40]">
                    {technology.name}
                  </span>
                </div>
              ))}
            </div>
            <Link
              href="/contact"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8e1024] to-[#5b0b19] px-5 py-2.5 text-[10px] font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg sm:text-xs"
            >
              Talk to Our Experts <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
        </div>
      </section>

      {/* STATISTICS STRIP */}
      <section className="bg-gradient-to-r from-[#4b0917] via-[#850f27] to-[#4b0917] px-3 py-6 text-white sm:px-6 sm:py-8">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-y-6 sm:grid-cols-4 sm:gap-0">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`flex flex-col items-center justify-center text-center ${
                index > 0 ? 'sm:border-l sm:border-white/25' : ''
              }`}
            >
              <i
                className={`fa-solid ${stat.icon} text-lg text-[#ffd36c] sm:text-xl`}
              />
              <p className="mt-1 text-xl font-black leading-none sm:text-2xl">
                {stat.value}
              </p>
              <p className="mt-1 text-[9px] font-medium text-white/80 sm:text-[10px]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="h-8 bg-[#fff9f3] sm:h-10" />
    </main>
  );
}