'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutGrid,
  Mail,
  Search,
  UserRound,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type PageSliderRow = {
  id: number
  page_key?: string | null
  badge_text?: string | null
  badge?: string | null
  title?: string | null
  subtitle?: string | null
  description?: string | null
  image_url?: string | null
  image?: string | null
  url?: string | null
  sort_order?: number | null
  is_active?: boolean | null
}

type BlogHeroSlide = {
  id: string
  badge: string
  headingLine1: string
  highlightText: string
  description: string
  image: string
}

type BlogSection = {
  heading: string
  content: string
}

type PublicBlog = {
  id: number
  slug: string
  title: string
  excerpt: string
  searchText: string
  date: string
  author: string
  category: string
  image: string
  sectionsCount: number
  totalPhotos: number
}

type BlogRow = {
  id: number
  title: string
  description: string
  category: string
  author: string
  status: string
  published: boolean
  image_url: string | null
  gallery_images?: string[] | null
  sections?: BlogSection[] | null
  created_at: string
}

const LOCAL_BLOG_CARD_IMAGE = '/images/blog-default.jpg'
const LOCAL_BLOG_HERO_IMAGE = '/images/blog-hero.jpg'

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim()
  if (!clean) return false
  const lower = clean.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return false
  }
  return (
    clean.startsWith('/') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('data:image/')
  )
}

const defaultBlogHero: BlogHeroSlide = {
  id: 'default-blog-hero',
  badge: 'Our Blog',
  headingLine1: 'Insights, Tips & Ideas for a',
  highlightText: 'Smarter Digital World',
  description:
    'Stay updated with the latest trends in technology, software development and digital business.',
  image: LOCAL_BLOG_HERO_IMAGE,
}

function mapBlogSliders(rows: PageSliderRow[]): BlogHeroSlide[] {
  return rows
    .filter((row) => row.is_active !== false)
    .map((row) => {
      const rawImg =
        row.image_url || row.image || row.url || LOCAL_BLOG_HERO_IMAGE
      if (!isSafeImageUrl(rawImg)) return null

      const cleanTitle = (row.title || '').trim()
      const words = cleanTitle.split(/\s+/).filter(Boolean)
      const highlightText =
        words.length > 2
          ? words.slice(-2).join(' ')
          : cleanTitle || defaultBlogHero.highlightText
      const headingLine1 =
        words.length > 2
          ? words.slice(0, -2).join(' ')
          : defaultBlogHero.headingLine1

      return {
        id: String(row.id),
        badge:
          (row.badge_text || row.badge || '').trim() || defaultBlogHero.badge,
        headingLine1,
        highlightText,
        description:
          (row.subtitle || row.description || '').trim() ||
          defaultBlogHero.description,
        image: rawImg.trim(),
      }
    })
    .filter((item): item is BlogHeroSlide => item !== null)
}

function formatDate(isoString?: string) {
  if (!isoString) return 'Today'
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return 'Today'
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

function makeSlug(id: number, title: string) {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
  return base ? `${base}-${id}` : String(id)
}

function getMatchedSnippet(
  blog: PublicBlog,
  query: string
): string | null {
  const q = query.trim().toLowerCase()
  if (!q) return null

  const source = blog.searchText
  const idx = source.toLowerCase().indexOf(q)
  if (idx === -1) return null

  const start = Math.max(0, idx - 45)
  const end = Math.min(source.length, idx + q.length + 85)
  const snippet = source.slice(start, end).trim()
  return `${start > 0 ? '...' : ''}${snippet}${end < source.length ? '...' : ''}`
}

export default function BlogListPage() {
  const supabase = useMemo(() => createClient(), [])
  const resultsSectionRef = useRef<HTMLDivElement | null>(null)

  const [heroSlides, setHeroSlides] = useState<BlogHeroSlide[]>([
    defaultBlogHero,
  ])
  const [activeSlideIndex, setActiveSlideIndex] = useState(0)
  const [heroImgFailed, setHeroImgFailed] = useState(false)

  const [blogs, setBlogs] = useState<PublicBlog[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)

  const scrollToResults = useCallback(() => {
    requestAnimationFrame(() => {
      resultsSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    })
  }, [])

  const loadBlogSliders = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .in('page_key', ['blog', 'Blog', 'blogs', 'Blogs'])
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })

    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = mapBlogSliders(data as PageSliderRow[])
      if (mapped.length > 0) {
        setHeroSlides(mapped)
        setHeroImgFailed(false)
        setActiveSlideIndex((prev) => (prev < mapped.length ? prev : 0))
        return
      }
    }

    setHeroSlides([defaultBlogHero])
    setHeroImgFailed(false)
    setActiveSlideIndex(0)
  }, [supabase])

  useEffect(() => {
    let active = true

    const fetchPublishedBlogs = async () => {
      setLoading(true)

      const { data, error } = await supabase
        .from('blogs')
        .select(
          'id, title, description, category, author, status, published, image_url, gallery_images, sections, created_at'
        )
        .eq('published', true)
        .order('created_at', { ascending: false })

      if (!active) return

      if (!error && data) {
        const mapped: PublicBlog[] = (data as BlogRow[]).map((row) => {
          const gallery = Array.isArray(row.gallery_images)
            ? row.gallery_images.filter((img) => isSafeImageUrl(img))
            : []
          const sections = Array.isArray(row.sections) ? row.sections : []
          const coverUrl = isSafeImageUrl(row.image_url)
            ? (row.image_url || '').trim()
            : ''
          const sectionsCombined = sections
            .map((sec) => `${sec?.heading || ''} ${sec?.content || ''}`.trim())
            .filter(Boolean)
            .join(' — ')

          return {
            id: row.id,
            slug: makeSlug(row.id, row.title),
            title: row.title,
            excerpt: row.description,
            searchText: [
              row.title,
              row.description,
              row.category,
              row.author,
              sectionsCombined,
            ]
              .filter(Boolean)
              .join(' — '),
            date: formatDate(row.created_at),
            author: row.author || 'Admin',
            category: row.category || 'General',
            image: coverUrl || LOCAL_BLOG_CARD_IMAGE,
            sectionsCount: sections.length,
            totalPhotos: gallery.length + (coverUrl ? 1 : 0),
          }
        })
        setBlogs(mapped)
      } else {
        setBlogs([])
      }

      setLoading(false)
    }

    void loadBlogSliders()
    void fetchPublishedBlogs()

    const channel = supabase
      .channel('public-blog-page-sliders')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'page_sliders',
        },
        () => {
          void loadBlogSliders()
        }
      )
      .subscribe()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [loadBlogSliders, supabase])

  const currentHero =
    heroSlides[activeSlideIndex] || heroSlides[0] || defaultBlogHero

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    blogs.forEach((blog) => {
      counts.set(blog.category, (counts.get(blog.category) || 0) + 1)
    })
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
  }, [blogs])

  const filteredBlogs = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return blogs.filter((blog) => {
      const matchesCategory =
        activeCategory === 'All' || blog.category === activeCategory
      const matchesSearch =
        !query || blog.searchText.toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
  }, [blogs, searchTerm, activeCategory])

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

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    scrollToResults()
  }

  const handleSubscribe = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!email.trim()) return
    setSubscribed(true)
    setEmail('')
  }

  const clearFilters = () => {
    setSearchTerm('')
    setActiveCategory('All')
  }

  const trimmedSearch = searchTerm.trim()

  return (
    <main className="min-h-screen bg-[#f7f7f9]">
      {/* COMPACT HERO SLIDER */}
      <section className="relative flex min-h-[230px] items-center overflow-hidden bg-gradient-to-r from-[#350713] via-[#5b1025] to-[#8e1024] md:min-h-[265px]">
        {!heroImgFailed && currentHero.image && (
          <img
            key={currentHero.id}
            src={currentHero.image}
            alt={currentHero.highlightText}
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-500"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#350713]/92 via-[#5b1025]/80 to-[#5b1025]/35" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-9 md:px-8 md:py-11">
          <div className="max-w-2xl">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#a20f27] px-3 py-1 text-[11px] font-bold text-white shadow">
              <BookOpen size={12} />
              {currentHero.badge}
            </span>

            <h1 className="text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl md:text-4xl">
              {currentHero.headingLine1}{' '}
              <span className="text-[#ffc34d]">
                {currentHero.highlightText}
              </span>
            </h1>

            <p className="mt-2.5 max-w-xl text-xs leading-6 text-white/80 sm:text-sm">
              {currentHero.description}
            </p>

            <div className="mt-4 flex items-center gap-2 text-[11px] font-medium text-white/80">
              <Link href="/" className="transition hover:text-[#ffc34d]">
                Home
              </Link>
              <ChevronRight size={13} />
              <span className="font-bold text-[#ffc34d]">Blog</span>
            </div>
          </div>
        </div>

        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="absolute left-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/60"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="absolute right-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/60"
            >
              <ChevronRight size={16} />
            </button>
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5">
              {heroSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => {
                    setHeroImgFailed(false)
                    setActiveSlideIndex(idx)
                  }}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeSlideIndex
                      ? 'w-6 bg-[#ffc34d]'
                      : 'w-1.5 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* PAGE INTRO & LIVE SEARCH BAR */}
      <section className="border-b border-gray-100 bg-white px-4 pb-6 pt-7 md:pb-7 md:pt-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-4 text-center">
            <div className="mb-1.5 flex items-center justify-center gap-3">
              <span className="h-[2px] w-8 bg-[#a20f27]" />
              <h2 className="text-xl font-black tracking-tight text-[#172033] md:text-2xl">
                Our <span className="text-[#a20f27]">Latest Blogs</span>
              </h2>
              <span className="h-[2px] w-8 bg-[#a20f27]" />
            </div>
            <p className="text-xs text-gray-500 sm:text-sm">
              Explore our latest articles, tutorials and industry insights.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto flex max-w-xl items-center gap-1.5 rounded-full border border-gray-200 bg-[#fcfcfd] p-1 shadow-xs focus-within:border-[#a20f27]/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#a20f27]/10"
          >
            <Search className="ml-3 shrink-0 text-gray-500" size={16} />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Type to search live content..."
              aria-label="Search blogs"
              className="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-xs text-gray-800 outline-none placeholder:text-gray-400 sm:text-sm"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="rounded-full p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#a20f27] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#7f1023]"
            >
              <Search size={13} />
              <span>Search</span>
            </button>
          </form>

          {/* LIVE SEARCH CONTENT PREVIEW BELOW SEARCH BAR */}
          {trimmedSearch && (
            <div className="mx-auto mt-4 max-w-4xl rounded-2xl border border-[#a20f27]/15 bg-[#fff9f7] p-3.5 shadow-xs">
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#a20f27]">
                  Live Matches for &ldquo;{trimmedSearch}&rdquo; ({filteredBlogs.length})
                </span>
                <button
                  type="button"
                  onClick={scrollToResults}
                  className="text-[11px] font-bold text-[#172033] underline hover:text-[#a20f27]"
                >
                  Jump to cards ↓
                </button>
              </div>

              {filteredBlogs.length === 0 ? (
                <p className="px-1 py-2 text-xs text-gray-500">
                  No matching blog content found for &ldquo;{trimmedSearch}&rdquo;.
                </p>
              ) : (
                <div className="divide-y divide-[#a20f27]/10">
                  {filteredBlogs.slice(0, 4).map((blog) => {
                    const snippet = getMatchedSnippet(blog, trimmedSearch)
                    return (
                      <Link
                        key={`live-${blog.id}`}
                        href={`/blog/${blog.slug}`}
                        className="flex flex-col gap-1 rounded-xl px-2.5 py-2 transition hover:bg-white sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[#a20f27]/10 px-2 py-0.5 text-[10px] font-bold text-[#a20f27]">
                              {blog.category}
                            </span>
                            <p className="truncate text-xs font-extrabold text-[#172033]">
                              {blog.title}
                            </p>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-gray-600">
                            {snippet || blog.excerpt}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[#a20f27]">
                          Read <ArrowRight size={12} />
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* BLOG CONTENT */}
      <section
        ref={resultsSectionRef}
        className="scroll-mt-20 px-4 pb-14 pt-7 md:px-6 md:pt-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_295px] xl:grid-cols-[minmax(0,1fr)_315px]">
            {/* MAIN BLOG LIST */}
            <div className="min-w-0">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-7 w-1 rounded-full bg-[#a20f27]" />
                  <h2 className="text-xl font-extrabold text-[#172033] md:text-2xl">
                    {activeCategory === 'All' ? 'Latest Blogs' : activeCategory}
                  </h2>
                  <span className="rounded-full bg-[#a20f27]/10 px-2.5 py-1 text-xs font-bold text-[#a20f27]">
                    {filteredBlogs.length}
                  </span>
                </div>
                <span className="text-xs font-medium text-gray-500">
                  {trimmedSearch
                    ? `Live filtered for "${trimmedSearch}"`
                    : 'Fresh stories & ideas'}
                </span>
              </div>

              {/* CATEGORY FILTERS */}
              <div className="mb-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                    activeCategory === 'All'
                      ? 'bg-[#a20f27] text-white shadow-md shadow-[#a20f27]/15'
                      : 'border border-gray-200 bg-white text-gray-600 hover:border-[#a20f27]/40 hover:text-[#a20f27]'
                  }`}
                >
                  All Blogs
                </button>
                {categories.map((category) => (
                  <button
                    type="button"
                    key={category.name}
                    onClick={() => setActiveCategory(category.name)}
                    className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                      activeCategory === category.name
                        ? 'bg-[#a20f27] text-white shadow-md shadow-[#a20f27]/15'
                        : 'border border-gray-200 bg-white text-gray-600 hover:border-[#a20f27]/40 hover:text-[#a20f27]'
                    }`}
                  >
                    {category.name}
                    <span className="ml-1.5 opacity-70">({category.count})</span>
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center text-sm font-medium text-gray-500 shadow-sm">
                  <span className="mx-auto mb-3 block h-8 w-8 animate-spin rounded-full border-2 border-[#a20f27]/20 border-t-[#a20f27]" />
                  Loading published blogs...
                </div>
              ) : filteredBlogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-5 py-16 text-center shadow-sm">
                  <Search className="mx-auto mb-3 text-gray-300" size={34} />
                  <h3 className="text-lg font-bold text-gray-800">
                    No blogs found
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Try another keyword or choose a different category.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-5 rounded-full bg-[#a20f27] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#7f1023]"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:gap-6">
                  {filteredBlogs.map((blog, index) => {
                    const matchedSnippet = getMatchedSnippet(blog, trimmedSearch)

                    return (
                      <article
                        key={blog.id}
                        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_3px_14px_rgba(15,23,42,0.045)] transition duration-300 hover:-translate-y-1 hover:border-[#a20f27]/20 hover:shadow-[0_15px_35px_rgba(15,23,42,0.11)]"
                      >
                        <Link
                          href={`/blog/${blog.slug}`}
                          className="relative block h-[190px] overflow-hidden bg-gradient-to-br from-[#5a1827] to-[#2b0b14] sm:h-[175px] xl:h-[195px]"
                          aria-label={`Read ${blog.title}`}
                        >
                          <img
                            src={blog.image}
                            alt={blog.title}
                            loading="lazy"
                            onError={(e) => {
                              const target = e.currentTarget
                              if (target.src !== LOCAL_BLOG_CARD_IMAGE) {
                                target.src = LOCAL_BLOG_CARD_IMAGE
                              } else {
                                target.style.display = 'none'
                              }
                            }}
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/5" />
                          {index === 0 &&
                            activeCategory === 'All' &&
                            !trimmedSearch && (
                              <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#a20f27] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-lg">
                                <Flame size={12} fill="currentColor" />
                                Featured
                              </span>
                            )}
                          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-black/65 px-2.5 py-1.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                            <CalendarDays size={12} />
                            {blog.date}
                          </span>
                        </Link>

                        <div className="flex flex-1 flex-col p-4 md:p-5">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="rounded-full bg-[#a20f27]/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#a20f27]">
                              {blog.category}
                            </span>
                            {(blog.sectionsCount > 0 || blog.totalPhotos > 1) && (
                              <span className="text-[10px] font-medium text-gray-400">
                                {blog.sectionsCount > 0 &&
                                  `${blog.sectionsCount} Sections`}
                                {blog.sectionsCount > 0 &&
                                  blog.totalPhotos > 1 &&
                                  ' · '}
                                {blog.totalPhotos > 1 &&
                                  `${blog.totalPhotos} Photos`}
                              </span>
                            )}
                          </div>

                          <Link href={`/blog/${blog.slug}`}>
                            <h3 className="line-clamp-2 min-h-[48px] text-base font-extrabold leading-snug text-[#172033] transition-colors group-hover:text-[#a20f27] md:text-lg">
                              {blog.title}
                            </h3>
                          </Link>

                          <p className="mt-2 line-clamp-3 text-xs leading-5 text-gray-600 md:text-[13px]">
                            {blog.excerpt}
                          </p>

                          {matchedSnippet && (
                            <div className="mt-2.5 rounded-lg border border-[#a20f27]/15 bg-[#fff8f6] px-3 py-2 text-[11px] leading-relaxed text-[#4b1e29]">
                              <span className="font-bold text-[#a20f27]">
                                Matched content:{' '}
                              </span>
                              {matchedSnippet}
                            </div>
                          )}

                          <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 pt-4">
                            <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold text-gray-500">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f4e8eb] text-[#a20f27]">
                                <UserRound size={14} />
                              </span>
                              <span className="truncate">By {blog.author}</span>
                            </span>
                            <Link
                              href={`/blog/${blog.slug}`}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#a20f27] px-3.5 py-2 text-[10px] font-bold text-white transition hover:bg-[#7f1023] sm:text-xs"
                            >
                              Read More
                              <ArrowRight size={13} />
                            </Link>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>

            {/* RIGHT SIDEBAR */}
            <aside className="space-y-5">
              {/* RECENT POSTS */}
              <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 bg-gradient-to-r from-[#870f28] to-[#a20f27] px-4 py-3 text-white">
                  <Flame size={17} />
                  <h3 className="text-sm font-extrabold">Recent Posts</h3>
                </div>
                <div className="divide-y divide-gray-100 px-3">
                  {blogs.slice(0, 5).length > 0 ? (
                    blogs.slice(0, 5).map((blog) => (
                      <Link
                        href={`/blog/${blog.slug}`}
                        key={blog.id}
                        className="group flex gap-3 py-3"
                      >
                        <div className="h-[62px] w-[82px] shrink-0 overflow-hidden rounded-lg bg-gray-100">
                          <img
                            src={blog.image}
                            alt={blog.title}
                            loading="lazy"
                            onError={(e) => {
                              const target = e.currentTarget
                              if (target.src !== LOCAL_BLOG_CARD_IMAGE) {
                                target.src = LOCAL_BLOG_CARD_IMAGE
                              } else {
                                target.style.display = 'none'
                              }
                            }}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0">
                          <h4 className="line-clamp-2 text-xs font-extrabold leading-snug text-[#172033] transition-colors group-hover:text-[#a20f27]">
                            {blog.title}
                          </h4>
                          <p className="mt-2 flex items-center gap-1 text-[10px] font-medium text-gray-400">
                            <CalendarDays size={11} />
                            {blog.date}
                          </p>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <p className="py-5 text-center text-xs text-gray-400">
                      No posts available yet.
                    </p>
                  )}
                </div>
              </section>

              {/* CATEGORIES */}
              <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 bg-gradient-to-r from-[#870f28] to-[#a20f27] px-4 py-3 text-white">
                  <LayoutGrid size={17} />
                  <h3 className="text-sm font-extrabold">Categories</h3>
                </div>
                <div className="grid grid-cols-2 gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('All')}
                    className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-[11px] font-bold transition ${
                      activeCategory === 'All'
                        ? 'bg-[#a20f27]/10 text-[#a20f27]'
                        : 'bg-gray-50 text-gray-700 hover:bg-[#a20f27]/5 hover:text-[#a20f27]'
                    }`}
                  >
                    All Blogs
                    <span>{blogs.length}</span>
                  </button>
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category.name}
                      onClick={() => setActiveCategory(category.name)}
                      className={`flex items-center justify-between gap-1 rounded-lg px-3 py-2.5 text-left text-[11px] font-bold transition ${
                        activeCategory === category.name
                          ? 'bg-[#a20f27]/10 text-[#a20f27]'
                          : 'bg-gray-50 text-gray-700 hover:bg-[#a20f27]/5 hover:text-[#a20f27]'
                      }`}
                    >
                      <span className="truncate">{category.name}</span>
                      <span>{category.count}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* NEWSLETTER */}
              <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#6e1026] via-[#8b102b] to-[#b10f32] p-5 text-white shadow-lg shadow-[#6e1026]/10">
                <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full border-[18px] border-white/5" />
                <div className="absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-white/5" />
                <div className="relative z-10">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                      <Mail size={19} />
                    </span>
                    <h3 className="text-sm font-extrabold">
                      Subscribe to Our Newsletter
                    </h3>
                  </div>
                  <p className="mb-4 text-[11px] leading-5 text-white/80">
                    Get the latest blogs and updates directly in your inbox.
                  </p>
                  <form onSubmit={handleSubscribe} className="space-y-2">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setSubscribed(false)
                      }}
                      placeholder="Enter your email..."
                      aria-label="Your email address"
                      className="w-full rounded-full border border-white/20 bg-white px-4 py-3 text-xs text-gray-800 outline-none placeholder:text-gray-400 focus:ring-2 focus:ring-[#ffc34d]"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-full bg-[#ffc34d] px-4 py-3 text-xs font-extrabold text-[#5a1827] transition hover:bg-yellow-300"
                    >
                      Subscribe <ArrowRight className="ml-1 inline" size={14} />
                    </button>
                  </form>
                  {subscribed && (
                    <p className="mt-3 text-center text-[11px] font-semibold text-white">
                      Thank you for subscribing!
                    </p>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </section>
    </main>
  )
}
