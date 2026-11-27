'use client';

import React, {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createClient } from '@/lib/supabase/client';

type PageKey =
  | 'home'
  | 'home-team'
  | 'about'
  | 'about-story'
  | 'services'
  | 'services-advantage'
  | 'portfolio'
  | 'testimonials'
  | 'blog'
  | 'slug'
  | 'contact';

type SliderItem = {
  id: number;
  page_key: string;
  badge_text: string | null;
  title: string;
  subtitle: string | null;
  image_url: string;
  sort_order: number;
  is_active: boolean;
};

const PAGE_OPTIONS: Array<{
  key: PageKey;
  label: string;
  group: 'Page Sliders' | 'Section Images';
}> = [
  { key: 'home', label: 'Home', group: 'Page Sliders' },
  { key: 'about', label: 'About Us', group: 'Page Sliders' },
  { key: 'services', label: 'Services', group: 'Page Sliders' },
  { key: 'portfolio', label: 'Portfolio', group: 'Page Sliders' },
  { key: 'testimonials', label: 'Testimonials', group: 'Page Sliders' },
  { key: 'blog', label: 'Blog', group: 'Page Sliders' },
  { key: 'slug', label: 'Slug (Blog Detail)', group: 'Page Sliders' },
  { key: 'contact', label: 'Contact', group: 'Page Sliders' },
  {
    key: 'home-team',
    label: 'Home — Expert Development Team',
    group: 'Section Images',
  },
  {
    key: 'services-advantage',
    label: 'Technology with a Human Touch (Services)',
    group: 'Section Images',
  },
  {
    key: 'about-story',
    label: 'About Us Story / Section Image',
    group: 'Section Images',
  },
];

function getDefaultTitleForPageKey(key: string): string {
  if (key === 'home-team') return 'Expert Development Team';
  if (key === 'services-advantage') return 'Technology with a human touch';
  if (key === 'about-story') return 'Our Story & Vision';
  if (key === 'slug') return 'Blog Article Hero';
  return '';
}

export default function AdminSlidersPage() {
  const supabase = useMemo(() => createClient(), []);
  const formRef = useRef<HTMLFormElement | null>(null);

  const [selectedPage, setSelectedPage] = useState<string>('home');
  const [slides, setSlides] = useState<SliderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [badgeText, setBadgeText] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);

  const resetForm = useCallback(
    (nextOrder?: number, keyOverride?: string) => {
      const activeKey = keyOverride ?? selectedPage;
      setEditingId(null);
      setBadgeText('');
      setTitle(getDefaultTitleForPageKey(activeKey));
      setSubtitle('');
      setImageUrl('');
      setSortOrder(nextOrder ?? slides.length + 1);
      setIsActive(true);
    },
    [selectedPage, slides.length]
  );

  const loadSlides = useCallback(async () => {
    const cleanKey = selectedPage.trim();
    if (!cleanKey) {
      setSlides([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', cleanKey)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    if (error) {
      setToast(`Failed to load sliders: ${error.message}`);
    } else {
      const list = (data as SliderItem[]) || [];
      setSlides(list);
      if (editingId === null) {
        setSortOrder(list.length + 1);
      }
    }
    setLoading(false);
  }, [editingId, selectedPage, supabase]);

  useEffect(() => {
    setEditingId(null);
    setTitle(getDefaultTitleForPageKey(selectedPage));
    void loadSlides();
  }, [loadSlides, selectedPage]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const ext = file.name.split('.').pop() || 'jpg';
    const folder = (selectedPage.trim() || 'general').replace(
      /[^a-zA-Z0-9_-]/g,
      '-'
    );
    const filePath = `${folder}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${ext}`;

    // 1. Primary bucket: site-media
    const { error: siteMediaError } = await supabase.storage
      .from('site-media')
      .upload(filePath, file, { cacheControl: '31536000', upsert: false });

    if (!siteMediaError) {
      const { data: publicData } = supabase.storage
        .from('site-media')
        .getPublicUrl(filePath);

      if (publicData?.publicUrl) {
        setImageUrl(publicData.publicUrl);
        setToast('Image uploaded to Supabase Storage (site-media).');
        setUploading(false);
        return;
      }
    }

    // 2. Secondary fallback bucket: sliders
    const { error: slidersBucketError } = await supabase.storage
      .from('sliders')
      .upload(filePath, file, { upsert: false });

    if (!slidersBucketError) {
      const { data: publicData } = supabase.storage
        .from('sliders')
        .getPublicUrl(filePath);

      if (publicData?.publicUrl) {
        setImageUrl(publicData.publicUrl);
        setToast('Image uploaded to Supabase Storage (sliders).');
        setUploading(false);
        return;
      }
    }

    // 3. Last fallback: Data URL preview
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setToast(
          `Storage upload error (${
            siteMediaError?.message ||
            slidersBucketError?.message ||
            'check bucket policies'
          }) — preview URL load ho gaya hai.`
        );
      }
      setUploading(false);
    };
    reader.onerror = () => {
      setToast(
        `Upload failed: ${
          siteMediaError?.message ||
          slidersBucketError?.message ||
          'Could not read file'
        }`
      );
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanPageKey = selectedPage.trim();
    const effectiveTitle =
      title.trim() || getDefaultTitleForPageKey(cleanPageKey) || 'Page Image';

    if (!cleanPageKey || !imageUrl.trim()) {
      setToast('Page key aur Image URL / File dono mein se image zaroori hai.');
      return;
    }

    setSaving(true);
    const payload = {
      page_key: cleanPageKey,
      badge_text: badgeText.trim(),
      title: effectiveTitle,
      subtitle: subtitle.trim(),
      image_url: imageUrl.trim(),
      sort_order: Number(sortOrder) || 1,
      is_active: isActive,
      updated_at: new Date().toISOString(),
    };

    if (editingId !== null) {
      const { error } = await supabase
        .from('page_sliders')
        .update(payload)
        .eq('id', editingId);

      setSaving(false);
      if (error) {
        setToast(`Update failed: ${error.message}`);
        return;
      }
      setToast('Slide / image updated successfully.');
      resetForm(slides.length + 1, cleanPageKey);
      void loadSlides();
      return;
    }

    const { error } = await supabase.from('page_sliders').insert(payload);
    setSaving(false);
    if (error) {
      setToast(`Save failed: ${error.message}`);
      return;
    }
    setToast('New slide / image added.');
    resetForm(slides.length + 2, cleanPageKey);
    void loadSlides();
  };

  const startEdit = (slide: SliderItem) => {
    setEditingId(slide.id);
    setSelectedPage(slide.page_key);
    setBadgeText(slide.badge_text || '');
    setTitle(slide.title);
    setSubtitle(slide.subtitle || '');
    setImageUrl(slide.image_url);
    setSortOrder(slide.sort_order);
    setIsActive(slide.is_active);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleSlideActive = async (slide: SliderItem) => {
    setBusyId(slide.id);
    const { error } = await supabase
      .from('page_sliders')
      .update({
        is_active: !slide.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', slide.id);
    setBusyId(null);

    if (error) {
      setToast(`Status update failed: ${error.message}`);
      return;
    }
    setToast(`Slide ${!slide.is_active ? 'activated' : 'deactivated'}.`);
    void loadSlides();
  };

  const deleteSlide = async (id: number) => {
    setBusyId(id);
    const { error } = await supabase.from('page_sliders').delete().eq('id', id);
    setBusyId(null);

    if (error) {
      setToast(`Delete failed: ${error.message}`);
      return;
    }

    if (editingId === id) {
      resetForm(Math.max(1, slides.length));
    }
    setToast('Slide deleted.');
    void loadSlides();
  };

  return (
    <main className="min-h-screen w-full bg-[#f7f8fc] p-3 text-[#171b2b] sm:p-5">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-[#e6e9f1] bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-black text-[#171b2b]">
                Page Slider &amp; Section Image Manager
              </h1>
              <p className="text-xs text-[#58617b]">
                Har page ke hero slider, blog slug banner aur special sections (Home Team, Technology with a human touch &amp; About Us) ki images add/update karein.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="custom-page-key"
                className="text-xs font-bold text-[#303750]"
              >
                Page / Section Key:
              </label>
              <input
                id="custom-page-key"
                value={selectedPage}
                onChange={(e) => setSelectedPage(e.target.value)}
                placeholder="e.g. slug or home-team"
                className="w-44 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#171b2b]"
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Pages:
              </span>
              {PAGE_OPTIONS.filter((p) => p.group === 'Page Sliders').map(
                (p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setSelectedPage(p.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      selectedPage === p.key
                        ? 'bg-[#a40b21] text-white'
                        : 'bg-[#f1f3f8] text-[#303750] hover:bg-[#e5e9f2]'
                    }`}
                  >
                    {p.label}
                  </button>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-extrabold uppercase tracking-wider text-[#a40b21]">
                Special Sections:
              </span>
              {PAGE_OPTIONS.filter((p) => p.group === 'Section Images').map(
                (p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setSelectedPage(p.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      selectedPage === p.key
                        ? 'bg-[#171b2b] text-[#ffd36c]'
                        : 'border border-[#e6e9f1] bg-[#fff9f4] text-[#a40b21] hover:bg-[#ffefe6]'
                    }`}
                  >
                    {p.label}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.05fr_1.45fr]">
          {/* Add / Edit Form */}
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-[#e6e9f1] bg-white p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#171b2b]">
                {editingId !== null
                  ? `Update Item #${editingId}`
                  : `Add Image (${selectedPage})`}
              </h2>
              {editingId !== null && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                  Editing Mode
                </span>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">Badge Text</label>
              <input
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="Our Blog / Expert Development Team / ISS Advantage"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Heading / Title *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Blog Article Hero"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">Subtitle</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Trusted by businesses across India..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Image URL ya Local Path *
              </label>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://.../site-media/... ya /images/..."
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                Ya File Upload Karein (Supabase: site-media)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                disabled={uploading}
                className="w-full text-xs"
              />
              <p className="mt-1 text-[10px] text-slate-500">
                Recommended: Hero / Slug ke liye 1600×500 – 1920×650 px, Section/Team ke liye 1000×750 px (WebP/JPG).
              </p>
              {uploading && (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  Uploading image...
                </p>
              )}
            </div>

            {imageUrl && (
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="h-36 w-full object-cover"
                />
              </div>
            )}

            <div className="flex items-center gap-4">
              <div className="w-28">
                <label className="mb-1 block text-xs font-bold">Order</label>
                <input
                  type="number"
                  min={1}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <label className="mt-5 flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="submit"
                disabled={saving || uploading}
                className="rounded-lg bg-[#a40b21] px-4 py-2 text-xs font-bold text-white hover:bg-[#84081a] disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Update Slide'
                    : 'Save Slide'}
              </button>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={() => resetForm(slides.length + 1, selectedPage)}
                  className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {/* Saved Slides List */}
          <div className="min-w-0 space-y-3 rounded-xl border border-[#e6e9f1] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#171b2b]">
                Saved Items for &quot;{selectedPage}&quot; ({slides.length})
              </h2>
              <button
                type="button"
                onClick={() => void loadSlides()}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
              >
                ↻ Refresh
              </button>
            </div>

            {loading ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Loading items...
              </p>
            ) : slides.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Is page/section ke liye abhi koi image nahi hai. Left form se add karein.
              </p>
            ) : (
              <div className="space-y-3">
                {slides.map((s) => {
                  const isBusy = busyId === s.id;
                  return (
                    <div
                      key={s.id}
                      className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                        <img
                          src={s.image_url}
                          alt={s.title}
                          className="h-20 w-full shrink-0 rounded-md object-cover sm:w-32"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                              #{s.sort_order}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void toggleSlideActive(s)}
                              className={`rounded px-2 py-0.5 text-[10px] font-bold transition ${
                                s.is_active
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                              }`}
                            >
                              {s.is_active ? 'Active' : 'Inactive'}
                            </button>
                          </div>
                          <p className="mt-1 truncate text-xs font-extrabold">
                            {s.title}
                          </p>
                          {s.subtitle && (
                            <p className="truncate text-[11px] text-slate-500">
                              {s.subtitle}
                            </p>
                          )}
                          <p className="mt-0.5 truncate text-[10px] text-blue-600">
                            {s.image_url.startsWith('data:')
                              ? 'Uploaded Image (Data URL)'
                              : s.image_url}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(s)}
                          className="rounded-md bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void deleteSlide(s.id)}
                          className="rounded-md bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                        >
                          {isBusy ? '...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {toast && (
          <div className="fixed bottom-4 right-4 z-50 rounded-lg bg-[#171b2b] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast('')}
              className="ml-3 text-white/70 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
