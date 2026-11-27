'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type BlogSection = {
  heading: string
  content: string
  images?: string[]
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
  views: number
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

type ContentBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'code'; code: string; language?: string }

type ArticleItem = {
  id: number
  slug: string
  title: string
  category: string
  excerpt: string
  blocks: ContentBlock[]
  sections: {
    heading: string
    blocks: ContentBlock[]
    images: string[]
  }[]
  date: string
  author: string
  readTime: string
  image: string
  cardImage: string
}

function isSafeImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim()
  if (!clean) return false
  if (clean.includes('images.unsplash.com')) return false
  return true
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

function estimateReadTime(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.ceil(words / 200))
  return `${minutes} Min Read`
}

function parseContentBlocks(rawText: string): ContentBlock[] {
  const clean = (rawText || '').trim()
  if (!clean) return []

  const blocks: ContentBlock[] = []
  const lines = clean.split('\n')

  let inCodeFence = false
  let fenceLang = ''
  let codeLines: string[] = []
  let paraBuffer: string[] = []

  const flushParagraph = () => {
    const joined = paraBuffer.join('\n').trim()
    if (joined) {
      blocks.push({ type: 'paragraph', text: joined })
    }
    paraBuffer = []
  }

  const flushCode = () => {
    const joined = codeLines.join('\n').trim()
    if (joined) {
      blocks.push({
        type: 'code',
        code: joined,
        language: fenceLang || undefined,
      })
    }
    codeLines = []
    fenceLang = ''
  }

  for (const line of lines) {
    const trimmed = line.trim()

    if (trimmed.startsWith('```')) {
      if (!inCodeFence) {
        flushParagraph()
        inCodeFence = true
        fenceLang = trimmed.replace(/^```/, '').trim()
      } else {
        inCodeFence = false
        flushCode()
      }
      continue
    }

    if (inCodeFence) {
      codeLines.push(line)
      continue
    }

    if (trimmed === '') {
      flushParagraph()
    } else {
      paraBuffer.push(line)
    }
  }

  if (inCodeFence) {
    flushCode()
  } else {
    flushParagraph()
  }

  return blocks
}

function mapRowToArticle(row: BlogRow): ArticleItem {
  const rawText = (row.description || '').trim()
  const blocks = parseContentBlocks(rawText)

  const rawSections = Array.isArray(row.sections) ? row.sections : []
  const legacyGallery = Array.isArray(row.gallery_images)
    ? row.gallery_images.filter((img) => isSafeImageUrl(img))
    : []
  const hasAnySectionImages = rawSections.some(
    (s) => Array.isArray(s.images) && s.images.some((img) => isSafeImageUrl(img))
  )

  const sections = rawSections.map((sec, idx) => {
    const secImgs = Array.isArray(sec.images)
      ? sec.images.map((img) => img.trim()).filter((img) => isSafeImageUrl(img))
      : []
    const resolvedImages =
      secImgs.length > 0
        ? secImgs
        : !hasAnySectionImages && idx === 0 && legacyGallery.length > 0
          ? legacyGallery
          : []

    return {
      heading: sec.heading || '',
      blocks: parseContentBlocks(sec.content || ''),
      images: resolvedImages,
    }
  })

  const rawCover = (row.image_url || '').trim()
  const coverImage = isSafeImageUrl(rawCover) ? rawCover : ''

  const totalTextForTime = [
    rawText,
    ...rawSections.map((s) => `${s.heading} ${s.content}`),
  ].join(' ')

  const plainForExcerpt = rawText.replace(/```[\s\S]*?```/g, '').trim()
  const firstSentence =
    plainForExcerpt.split(/(?<=[.!?])\s+/)[0] || plainForExcerpt
  const excerpt =
    firstSentence.length > 180
      ? `${firstSentence.slice(0, 177)}...`
      : firstSentence

  return {
    id: row.id,
    slug: makeSlug(row.id, row.title),
    title: row.title,
    category: row.category || 'General',
    excerpt,
    blocks,
    sections,
    date: formatDate(row.created_at),
    author: row.author || 'Admin',
    readTime: estimateReadTime(totalTextForTime),
    image: coverImage,
    cardImage: coverImage,
  }
}

export default function SingleBlogPage() {
  const params = useParams<{ slug: string }>()
  const slug = params?.slug || ''
  const supabase = useMemo(() => createClient(), [])

  const [blog, setBlog] = useState<ArticleItem | null>(null)
  const [relatedBlogs, setRelatedBlogs] = useState<ArticleItem[]>([])
  const [categories, setCategories] = useState<
    Array<{ name: string; count: number }>
  >([])
  const [slugHeroImage, setSlugHeroImage] = useState<string>('')
  const [slugHeroBadge, setSlugHeroBadge] = useState<string>('Our Blog')
  const [heroImgFailed, setHeroImgFailed] = useState(false)
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadSlugSlider = useCallback(async () => {
    const { data, error } = await supabase
      .from('page_sliders')
      .select('*')
      .ilike('page_key', 'slug')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .limit(1)

    if (!error && Array.isArray(data) && data.length > 0) {
      const row = data[0] as PageSliderRow
      if (isSafeImageUrl(row.image_url)) {
        setSlugHeroImage(row.image_url.trim())
        setHeroImgFailed(false)
      } else {
        setSlugHeroImage('')
      }
      if ((row.badge_text || '').trim()) {
        setSlugHeroBadge(row.badge_text!.trim())
      }
    } else {
      setSlugHeroImage('')
    }
  }, [supabase])

  useEffect(() => {
    void loadSlugSlider()
  }, [loadSlugSlider])

  useEffect(() => {
    let active = true

    const loadBlogDetail = async () => {
      setLoading(true)

      const { data, error } = await supabase
        .from('blogs')
        .select(
          'id, title, description, category, author, status, published, image_url, gallery_images, sections, views, created_at'
        )
        .eq('published', true)
        .order('created_at', { ascending: false })

      if (!active) return

      if (!error && data) {
        const rows = data as BlogRow[]
        const mappedList = rows.map(mapRowToArticle)

        const categoryMap = new Map<string, number>()
        for (const item of mappedList) {
          const cat = item.category.trim() || 'General'
          categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1)
        }
        setCategories(
          Array.from(categoryMap.entries()).map(([name, count]) => ({
            name,
            count,
          }))
        )

        const trailingIdMatch = slug.match(/(\d+)$/)
        const trailingId = trailingIdMatch ? Number(trailingIdMatch[1]) : NaN
        const numericSlug = /^\d+$/.test(slug) ? Number(slug) : NaN

        const matched =
          mappedList.find((item) => item.slug === slug) ||
          mappedList.find(
            (item) =>
              (!Number.isNaN(trailingId) && item.id === trailingId) ||
              (!Number.isNaN(numericSlug) && item.id === numericSlug)
          ) ||
          null

        setBlog(matched)

        if (matched) {
          setRelatedBlogs(
            mappedList.filter((item) => item.id !== matched.id).slice(0, 4)
          )
        } else {
          setRelatedBlogs(mappedList.slice(0, 4))
        }
      } else {
        setBlog(null)
        setRelatedBlogs([])
        setCategories([])
      }

      setLoading(false)
    }

    void loadBlogDetail()

    return () => {
      active = false
    }
  }, [slug, supabase])

  const handleCopyCode = async (key: string, codeText: string) => {
    try {
      await navigator.clipboard.writeText(codeText)
      setCopiedCodeKey(key)
      setTimeout(() => {
        setCopiedCodeKey((prev) => (prev === key ? null : prev))
      }, 1800)
    } catch {
      // Ignore clipboard error
    }
  }

  const handleCopyShareLink = async () => {
    if (typeof window === 'undefined') return
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      // Ignore clipboard error
    }
  }

  const renderBlocks = (blocks: ContentBlock[], prefix: string) =>
    blocks.map((block, idx) => {
      const key = `${prefix}-block-${idx}`
      if (block.type === 'code') {
        const isCopied = copiedCodeKey === key
        return (
          <div
            key={key}
            className="my-5 overflow-hidden rounded-xl border border-[#2d141b] bg-[#190b10] text-left shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-[#251017] px-4 py-2 text-[11px] font-semibold text-amber-200">
              <span>{block.language || 'Prompt / Code'}</span>
              <button
                type="button"
                onClick={() => void handleCopyCode(key, block.code)}
                className="rounded bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white transition hover:bg-white/20"
              >
                {isCopied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-amber-50 sm:text-[13px]">
              <code>{block.code}</code>
            </pre>
          </div>
        )
      }

      const isLeadIntro = prefix === 'intro' && idx === 0
      return (
        <p
          key={key}
          className={
            isLeadIntro
              ? 'border-l-4 border-[#A20F27] pl-5 text-base font-semibold leading-8 text-gray-800 md:text-lg'
              : 'whitespace-pre-line text-sm leading-8 text-gray-600 md:text-base'
          }
        >
          {block.text}
        </p>
      )
    })

  if (loading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-gray-50 px-5">
        <div className="max-w-lg rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-semibold text-gray-500">
            Loading article...
          </p>
        </div>
      </main>
    )
  }

  if (!blog) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-gray-50 px-5">
        <div className="max-w-lg rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
          <div className="mb-5 text-6xl">📄</div>

          <h1 className="text-3xl font-black text-[#5A1827]">
            Blog Not Found
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-gray-500">
            Sorry, the article you are looking for does not exist or may have
            been moved.
          </p>

          <Link
            href="/blog"
            className="mt-6 inline-block rounded-full bg-[#A20F27] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#7F1023]"
          >
            ← Back to Blogs
          </Link>
        </div>
      </main>
    )
  }

  const shareUrl =
    typeof window !== 'undefined' ? encodeURIComponent(window.location.href) : ''
  const shareText = encodeURIComponent(blog.title)

  return (
    <main className="bg-white">
      {/* 1. BLOG HERO / BANNER */}
      <section className="relative flex min-h-[270px] items-center overflow-hidden bg-gradient-to-r from-[#4C0C1D] via-[#6B1229] to-[#290710] md:min-h-[320px]">
        {!heroImgFailed && slugHeroImage && (
          <img
            src={slugHeroImage}
            alt={blog.title}
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-r from-[#4C0C1D]/95 via-[#4C0C1D]/85 to-[#4C0C1D]/45" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-12 md:px-8 md:py-14">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#A20F27] px-4 py-1.5 text-xs font-bold text-white">
            ✎ {slugHeroBadge}
          </span>

          <h1 className="max-w-3xl text-3xl font-black leading-tight text-white md:text-5xl">
            Insights, Tips &amp; Ideas for a{' '}
            <span className="text-[#FFC34D]">Smarter World</span>
          </h1>

          <p className="mt-3 max-w-xl text-sm text-white/80 md:text-base">
            Explore technology trends, practical guides, and smart digital
            solutions for modern teams.
          </p>

          {/* BREADCRUMB */}
          <nav
            aria-label="Breadcrumb"
            className="mt-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/90"
          >
            <Link href="/" className="transition hover:text-[#FFC34D]">
              Home
            </Link>
            <span>&gt;</span>
            <Link href="/blog" className="transition hover:text-[#FFC34D]">
              Blog
            </Link>
            <span>&gt;</span>
            <span className="text-[#FFC34D]">Article</span>
          </nav>
        </div>
      </section>

      {/* 2. MAIN TWO-COLUMN CONTENT */}
      <section className="px-4 py-12 md:px-6 md:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            {/* LEFT COLUMN: ARTICLE BODY */}
            <article className="min-w-0 lg:col-span-8">
              <Link
                href="/blog"
                className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-[#A20F27] transition hover:text-[#7F1023]"
              >
                ← Back to Blog List
              </Link>

              {/* Category Badge + Blog Article Title + Author | Date | Read Time */}
              <header className="border-b border-gray-100 pb-7">
                <span className="inline-block rounded-md bg-[#FFF5E3] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#A20F27]">
                  {blog.category}
                </span>

                <h2 className="mt-4 text-3xl font-black leading-tight text-[#5A1827] md:text-4xl lg:text-[40px]">
                  {blog.title}
                </h2>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-gray-500">
                  <span>👤 {blog.author}</span>
                  <span>|</span>
                  <span>📅 {blog.date}</span>
                  <span>|</span>
                  <span>⏱ {blog.readTime}</span>
                </div>
              </header>

              {/* Featured Image */}
              {blog.image && (
                <div className="mt-7 overflow-hidden rounded-2xl border border-gray-100 bg-gray-100 shadow-sm">
                  <img
                    src={blog.image}
                    alt={blog.title}
                    className="h-[240px] w-full object-cover md:h-[420px]"
                  />
                </div>
              )}

              {/* Article Introduction */}
              {blog.blocks.length > 0 && (
                <div className="mt-8 space-y-5">
                  {renderBlocks(blog.blocks, 'intro')}
                </div>
              )}

              {/* Table of Contents */}
              {blog.sections.length > 0 && (
                <div className="mt-9 rounded-2xl border border-[#F4E5CF] bg-[#FFF9F2] p-6">
                  <h3 className="mb-3 text-base font-black text-[#5A1827] md:text-lg">
                    Table of Contents
                  </h3>
                  <ul className="space-y-2.5">
                    {blog.sections.map((section, idx) =>
                      section.heading ? (
                        <li key={idx} className="flex gap-3 text-sm">
                          <span className="font-bold text-[#A20F27]">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <a
                            href={`#section-${idx + 1}`}
                            className="font-medium text-gray-700 transition hover:text-[#A20F27] hover:underline"
                          >
                            {section.heading}
                          </a>
                        </li>
                      ) : null
                    )}
                  </ul>
                </div>
              )}

              {/* Section 1, Section 2, Section 3... + Prompt / Code Blocks */}
              {blog.sections.length > 0 && (
                <div className="mt-10 space-y-10">
                  {blog.sections.map((section, idx) => (
                    <section
                      key={idx}
                      id={`section-${idx + 1}`}
                      className="scroll-mt-24 border-t border-gray-100 pt-8 first:border-t-0 first:pt-0"
                    >
                      {section.heading && (
                        <div className="mb-4 flex items-start gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#A20F27] text-xs font-extrabold text-white">
                            {idx + 1}
                          </span>
                          <h3 className="pt-0.5 text-xl font-black leading-snug text-[#5A1827] md:text-2xl">
                            {section.heading}
                          </h3>
                        </div>
                      )}

                      {section.blocks.length > 0 && (
                        <div className="space-y-4">
                          {renderBlocks(section.blocks, `sec-${idx + 1}`)}
                        </div>
                      )}

                      {section.images.length > 0 && (
                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {section.images.map((imgUrl, imgIdx) => (
                            <div
                              key={imgIdx}
                              className="overflow-hidden rounded-xl border border-gray-200 bg-gray-100 shadow-xs"
                            >
                              <img
                                src={imgUrl}
                                alt={
                                  section.heading
                                    ? `${section.heading} - image ${imgIdx + 1}`
                                    : `Section ${idx + 1} image ${imgIdx + 1}`
                                }
                                className="h-56 w-full object-cover transition-transform duration-300 hover:scale-105"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              )}

              {/* Author & Quick Navigation */}
              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-gray-100 py-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    Written by
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#5A1827]">
                    {blog.author}
                  </p>
                </div>

                <Link
                  href="/blog"
                  className="rounded-full bg-[#A20F27] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#7F1023]"
                >
                  ← All Articles
                </Link>
              </div>
            </article>

            {/* RIGHT COLUMN: SIDEBAR */}
            <aside className="space-y-7 lg:col-span-4">
              {/* About Our Blog */}
              <div className="rounded-2xl border border-[#F3E6D7] bg-[#FFF9F2] p-6">
                <h3 className="mb-3 text-lg font-black text-[#5A1827]">
                  About Our Blog
                </h3>
                <p className="text-sm leading-7 text-gray-600">
                  Explore technology trends, software development insights, and
                  practical digital solutions from Indian Soft Solution.
                </p>
                <Link
                  href="/about"
                  className="mt-4 inline-block text-xs font-bold text-[#A20F27] transition hover:text-[#7F1023]"
                >
                  Learn More About Us →
                </Link>
              </div>

              {/* Related Articles */}
              {relatedBlogs.length > 0 && (
                <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
                  <h3 className="mb-5 text-lg font-black text-[#5A1827]">
                    Related Articles
                  </h3>
                  <div className="space-y-4">
                    {relatedBlogs.map((item) => (
                      <Link
                        key={item.id}
                        href={`/blog/${item.slug}`}
                        className="group flex items-start gap-3.5"
                      >
                        {item.cardImage ? (
                          <img
                            src={item.cardImage}
                            alt={item.title}
                            className="h-16 w-20 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-[#FFF5E3] text-base font-black text-[#A20F27]">
                            {item.title.charAt(0).toUpperCase()}
                          </div>
                        )}

                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-[#A20F27]">
                            {item.category}
                          </span>
                          <h4 className="mt-0.5 line-clamp-2 text-xs font-bold leading-5 text-gray-800 transition group-hover:text-[#A20F27]">
                            {item.title}
                          </h4>
                          <span className="mt-1 block text-[10px] text-gray-400">
                            {item.date}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Categories */}
              {categories.length > 0 && (
                <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
                  <h3 className="mb-4 text-lg font-black text-[#5A1827]">
                    Categories
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <Link
                        key={cat.name}
                        href={`/blog?category=${encodeURIComponent(cat.name)}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#F3E3C9] bg-[#FFF9F2] px-3.5 py-1.5 text-xs font-bold text-[#5A1827] transition hover:border-[#A20F27] hover:bg-[#A20F27] hover:text-white"
                      >
                        <span>{cat.name}</span>
                        <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] text-[#A20F27]">
                          {cat.count}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Project CTA */}
              <div className="rounded-2xl bg-gradient-to-br from-[#5A1827] to-[#A20F27] p-7 text-center text-white shadow-sm">
                <div className="mb-3 text-4xl">🚀</div>
                <h3 className="text-xl font-black">Have a Project in Mind?</h3>
                <p className="mt-2.5 text-sm leading-6 text-white/85">
                  Let&apos;s discuss your requirements and build a smart
                  digital solution for your business.
                </p>
                <Link
                  href="/contact"
                  className="mt-6 inline-block rounded-full bg-[#FFC34D] px-6 py-3 text-xs font-black text-[#5A1827] transition hover:bg-amber-300"
                >
                  Start a Project →
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 3. BOTTOM BAR: Related Blogs | Share Article | CTA */}
      <section className="px-4 pb-12 md:px-6">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 rounded-2xl border border-[#F3E3C9] bg-[#FFF5E3] p-6 md:grid-cols-3 md:items-center md:p-8">
          {/* Related Blogs */}
          <div className="text-center md:text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A20F27]">
              Related Blogs
            </p>
            <h3 className="mt-1 text-base font-black text-[#5A1827]">
              Read More Insights
            </h3>
            <Link
              href="/blog"
              className="mt-2 inline-block text-xs font-bold text-[#5A1827] underline decoration-[#A20F27] underline-offset-4 hover:text-[#A20F27]"
            >
              Browse All Articles →
            </Link>
          </div>

          {/* Share Article */}
          <div className="flex flex-col items-center justify-center border-y border-[#E9D5B5] py-4 md:border-x md:border-y-0 md:px-4 md:py-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A20F27]">
              Share Article
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#5A1827] shadow-2xs transition hover:bg-[#5A1827] hover:text-white"
              >
                {copiedLink ? 'Link Copied!' : 'Copy Link'}
              </button>
              <a
                href={`[https://wa.me/?text=$](https://wa.me/?text=$){shareText}%20${shareUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#5A1827] shadow-2xs transition hover:bg-[#5A1827] hover:text-white"
              >
                WhatsApp
              </a>
              <a
                href={`[https://twitter.com/intent/tweet?text=$](https://twitter.com/intent/tweet?text=$){shareText}&url=${shareUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#5A1827] shadow-2xs transition hover:bg-[#5A1827] hover:text-white"
              >
                Share
              </a>
            </div>
          </div>

          {/* CTA */}
          <div className="text-center md:text-right">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A20F27]">
              Need Custom Help?
            </p>
            <div className="mt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-[#A20F27] px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#7F1023]"
              >
                Get a Free Quote →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
