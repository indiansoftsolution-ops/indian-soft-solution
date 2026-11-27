'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export type SliderRecord = {
  id?: number;
  badge_text?: string | null;
  title: string;
  subtitle?: string | null;
  image_url: string;
};

export default function PageSlider({
  pageKey,
  fallbackSlides,
}: {
  pageKey: string;
  fallbackSlides: SliderRecord[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [slides, setSlides] = useState<SliderRecord[]>(fallbackSlides);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    const fetchSlides = async () => {
      const { data, error } = await supabase
        .from('page_sliders')
        .select('id, badge_text, title, subtitle, image_url')
        .eq('page_key', pageKey)
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });

      if (!mounted) return;
      if (!error && Array.isArray(data) && data.length > 0) {
        setSlides(data as SliderRecord[]);
        setActiveIndex(0);
      } else {
        setSlides(fallbackSlides);
        setActiveIndex(0);
      }
    };

    void fetchSlides();
    return () => {
      mounted = false;
    };
  }, [pageKey, fallbackSlides, supabase]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const current = slides[activeIndex] || fallbackSlides[0];
  if (!current) return null;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 text-white shadow-md">
      <img
        src={current.image_url}
        alt={current.title}
        className="h-[340px] w-full object-cover opacity-75 sm:h-[420px]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#4b0510]/90 via-[#4b0510]/60 to-transparent" />
      <div className="relative z-10 -mt-[340px] flex h-[340px] flex-col justify-center p-6 sm:-mt-[420px] sm:h-[420px] sm:p-10">
        {current.badge_text && (
          <span className="w-fit rounded-full bg-[#a40b21] px-3 py-1 text-xs font-bold text-white">
            {current.badge_text}
          </span>
        )}
        <h2 className="mt-3 max-w-xl text-3xl font-black sm:text-4xl">
          {current.title}
        </h2>
        {current.subtitle && (
          <p className="mt-2 max-w-lg text-sm text-white/90">
            {current.subtitle}
          </p>
        )}

        {slides.length > 1 && (
          <div className="mt-6 flex gap-2">
            {slides.map((s, idx) => (
              <button
                key={`${s.title}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2.5 rounded-full transition-all ${
                  idx === activeIndex ? 'w-7 bg-[#ffd52c]' : 'w-2.5 bg-white/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}