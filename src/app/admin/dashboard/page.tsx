'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type ProjectRow = {
  id: string | number
  title?: string | null
  name?: string | null
  image_url?: string | null
  image?: string | null
  status?: string | null
  updated_at?: string | null
  created_at?: string | null
}

type ContactRow = {
  id: string | number
  name?: string | null
  full_name?: string | null
  email?: string | null
  message?: string | null
  created_at?: string | null
}

type TestimonialRow = {
  id: string | number
  name?: string | null
  client_name?: string | null
  role?: string | null
  company?: string | null
  image_url?: string | null
  image?: string | null
  avatar?: string | null
  photo_url?: string | null
  message?: string | null
  quote?: string | null
  review?: string | null
  rating?: number | null
}

type AnalyticsEventRow = {
  id: number
  page_path: string | null
  device_type: string | null
  created_at: string
}

const periods = ['7D', '30D', '90D', '1Y'] as const
type Period = (typeof periods)[number]

const quickActions = [
  { title: 'Add New Project', icon: 'fa-circle-plus', href: '/admin/projects' },
  { title: 'Write New Blog', icon: 'fa-file-lines', href: '/admin/blogs' },
  { title: 'Add Testimonial', icon: 'fa-star', href: '/admin/testimonials' },
  { title: 'View Contact Messages', icon: 'fa-envelope', href: '/admin/messages' },
  { title: 'Update Services', icon: 'fa-gear', href: '/admin/services' },
]

const dotColors = ['bg-green-500', 'bg-blue-500', 'bg-orange-500', 'bg-purple-500']

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function formatDateLabel(dateStr?: string | null): string {
  if (!dateStr) return 'Recently'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return 'Recently'
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

function buildInitialsAvatar(name: string): string {
  const clean = name.trim() || 'Client'
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    clean
  )}&background=8F1025&color=FFD52E&size=128&bold=true`
}

function resolveTestimonialImage(
  item: TestimonialRow,
  clientName: string,
  getPublicUrl: (bucket: string, path: string) => string
): string {
  const raw =
    item.image_url ||
    item.image ||
    item.avatar ||
    item.photo_url ||
    ''

  const trimmed = String(raw).trim()
  if (!trimmed) {
    return buildInitialsAvatar(clientName)
  }

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/')
  ) {
    return trimmed
  }

  const cleanPath = trimmed.replace(/^\/+/, '')
  if (cleanPath.startsWith('testimonials/')) {
    return getPublicUrl('testimonials', cleanPath.replace(/^testimonials\//, ''))
  }
  return getPublicUrl('testimonials', cleanPath)
}

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), [])

  const getPublicStorageUrl = useCallback(
    (bucket: string, path: string) => {
      const { data } = supabase.storage.from(bucket).getPublicUrl(path)
      return data.publicUrl || buildInitialsAvatar('Client')
    },
    [supabase]
  )

  const [period, setPeriod] = useState<Period>('30D')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [dbConnected, setDbConnected] = useState(true)

  const [counts, setCounts] = useState({
    projects: 0,
    blogs: 0,
    testimonials: 0,
    contacts: 0,
    visitors: 0,
    pageViews: 0,
    conversionRate: '0.0%',
    lastBackup: 'Not recorded',
  })

  const [projectList, setProjectList] = useState<ProjectRow[]>([])
  const [contacts, setContacts] = useState<ContactRow[]>([])
  const [testimonials, setTestimonials] = useState<TestimonialRow[]>([])
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEventRow[]>([])

  useEffect(() => {
    if (!document.querySelector('[data-fa-cdn]')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'
      link.setAttribute('data-fa-cdn', 'true')
      document.head.appendChild(link)
    }
  }, [])

  const loadDashboardData = useCallback(async () => {
    setLoading(true)
    try {
      const [
        projectsRes,
        blogsRes,
        testimonialsRes,
        contactsRes,
        eventsRes,
        settingsRes,
      ] = await Promise.all([
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('blogs').select('id', { count: 'exact', head: true }),
        supabase.from('testimonials').select('*').order('created_at', { ascending: false }),
        supabase.from('contact_messages').select('*').order('created_at', { ascending: false }),
        supabase.from('analytics_events').select('id, page_path, device_type, created_at').limit(1000),
        supabase.from('site_settings').select('last_backup_at').eq('id', 1).maybeSingle(),
      ])

      const hasAnyError =
        Boolean(projectsRes.error) &&
        Boolean(blogsRes.error) &&
        Boolean(testimonialsRes.error) &&
        Boolean(contactsRes.error)

      setDbConnected(!hasAnyError)

      const projRows = Array.isArray(projectsRes.data) ? (projectsRes.data as ProjectRow[]) : []
      const testRows = Array.isArray(testimonialsRes.data) ? (testimonialsRes.data as TestimonialRow[]) : []
      const contRows = Array.isArray(contactsRes.data) ? (contactsRes.data as ContactRow[]) : []
      const evRows = Array.isArray(eventsRes.data) ? (eventsRes.data as AnalyticsEventRow[]) : []

      const totalBlogs = blogsRes.count ?? 0
      const totalContacts = contRows.length
      const totalViews = evRows.length
      const uniqueVisitors =
        totalViews > 0
          ? Math.max(
              1,
              new Set(
                evRows.map(
                  (e) =>
                    `${e.page_path || '/'}|${e.device_type || 'Desktop'}|${e.created_at.slice(0, 13)}`
                )
              ).size
            )
          : 0

      const convRate =
        uniqueVisitors > 0
          ? `${Math.min(100, (totalContacts / uniqueVisitors) * 100).toFixed(1)}%`
          : '0.0%'

      const settingsRow = settingsRes.data as { last_backup_at?: string | null } | null

      setProjectList(projRows)
      setTestimonials(testRows.slice(0, 3))
      setContacts(contRows.slice(0, 5))
      setAnalyticsEvents(evRows)
      setCounts({
        projects: projRows.length,
        blogs: totalBlogs,
        testimonials: testRows.length,
        contacts: totalContacts,
        visitors: uniqueVisitors,
        pageViews: totalViews,
        conversionRate: convRate,
        lastBackup: settingsRow?.last_backup_at || 'Not recorded',
      })
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    void loadDashboardData()
  }, [loadDashboardData])

  const filteredProjects = useMemo(
    () =>
      projectList
        .filter((p) => {
          const title = (p.title || p.name || '').toLowerCase()
          return title.includes(search.trim().toLowerCase())
        })
        .slice(0, 4),
    [projectList, search]
  )

  const removeProject = async (project: ProjectRow) => {
    const label = project.title || project.name || 'this project'
    if (!window.confirm(`Delete "${label}" from projects?`)) return

    const { error } = await supabase.from('projects').delete().eq('id', project.id)
    if (!error) {
      setProjectList((current) => current.filter((p) => p.id !== project.id))
      setCounts((prev) => ({ ...prev, projects: Math.max(0, prev.projects - 1) }))
    }
  }

  const chartSeries = useMemo(() => {
    const days = period === '7D' ? 7 : period === '90D' ? 90 : period === '1Y' ? 365 : 30
    const bucketCount = period === '7D' ? 7 : period === '1Y' ? 12 : 9
    const now = Date.now()
    const spanMs = days * 24 * 60 * 60 * 1000
    const stepMs = spanMs / bucketCount
    const cutoff = now - spanMs

    const scoped = analyticsEvents.filter(
      (ev) => new Date(ev.created_at).getTime() >= cutoff
    )

    const labels: string[] = []
    const visitorsArr: number[] = []
    const viewsArr: number[] = []

    for (let i = 0; i < bucketCount; i++) {
      const start = now - spanMs + i * stepMs
      const end = i === bucketCount - 1 ? now + 1000 : start + stepMs
      const bucket = scoped.filter((ev) => {
        const t = new Date(ev.created_at).getTime()
        return t >= start && t < end
      })
      const mid = new Date(start + stepMs / 2)
      const lbl =
        period === '7D'
          ? mid.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : period === '1Y'
            ? mid.toLocaleDateString('en-US', { month: 'short' })
            : mid.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

      labels.push(lbl)
      viewsArr.push(bucket.length)
      visitorsArr.push(
        new Set(bucket.map((b) => `${b.page_path || '/'}|${b.device_type || 'Desktop'}`)).size
      )
    }

    const maxY = Math.max(10, ...visitorsArr, ...viewsArr)
    return { labels, visitorsArr, viewsArr, maxY }
  }, [analyticsEvents, period])

  const statsCards = useMemo(
    () => [
      {
        title: 'Total Projects',
        value: loading ? '...' : formatCompact(counts.projects),
        change: 'Live DB',
        icon: 'fa-globe',
        color: 'red',
      },
      {
        title: 'Total Blogs',
        value: loading ? '...' : formatCompact(counts.blogs),
        change: 'Live DB',
        icon: 'fa-newspaper',
        color: 'purple',
      },
      {
        title: 'Total Testimonials',
        value: loading ? '...' : formatCompact(counts.testimonials),
        change: 'Live DB',
        icon: 'fa-users',
        color: 'green',
      },
      {
        title: 'New Contacts',
        value: loading ? '...' : formatCompact(counts.contacts),
        change: 'Live DB',
        icon: 'fa-envelope',
        color: 'blue',
      },
      {
        title: 'Website Visitors',
        value: loading ? '...' : formatCompact(counts.visitors),
        change: 'Live DB',
        icon: 'fa-eye',
        color: 'orange',
      },
      {
        title: 'Conversion Rate',
        value: loading ? '...' : counts.conversionRate,
        change: 'Live DB',
        icon: 'fa-chart-line',
        color: 'green',
      },
    ],
    [counts, loading]
  )

  const colors: Record<string, string> = {
    red: 'bg-red-50 text-[#970D25]',
    purple: 'bg-purple-50 text-purple-600',
    green: 'bg-green-50 text-green-600',
    blue: 'bg-blue-50 text-blue-600',
    orange: 'bg-orange-50 text-orange-500',
  }

  const makeLine = (values: number[]) =>
    values
      .map((value, index) => {
        const x =
          values.length <= 1
            ? 45
            : 45 + (index / (values.length - 1)) * 648
        const y = 250 - (value / chartSeries.maxY) * 205
        return `${x},${y}`
      })
      .join(' ')

  const visitorLine = makeLine(chartSeries.visitorsArr)
  const viewsLine = makeLine(chartSeries.viewsArr)
  const makeArea = (line: string) => `45,250 ${line} 693,250`

  return (
    <div className="w-full space-y-4 text-[#202033]">
      {/* WELCOME BANNER */}
      <section
        className="relative min-h-[168px] overflow-hidden rounded-2xl bg-cover bg-center flex items-center shadow-sm"
        style={{
          backgroundImage: `
            linear-gradient(90deg, rgba(94,0,19,.98) 0%, rgba(116,0,27,.92) 45%, rgba(116,0,27,.10) 100%),
            url('https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1600&q=85')
          `,
        }}
      >
        <div className="relative z-10 p-6 md:p-8 max-w-2xl">
          <h1 className="text-2xl md:text-[29px] font-black text-white">
            Welcome Back, <span className="text-[#FFC52F]">Ranjit Kumar!</span>
          </h1>

          <p className="text-white/90 text-xs md:text-sm mt-2">
            Manage your website, projects and grow your business with Indian Soft Solution.
          </p>

          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-3 mt-5 px-6 py-3 rounded-full bg-gradient-to-r from-[#FFD65E] to-[#F3B72E] text-[#351018] font-black text-xs shadow-lg hover:-translate-y-1 transition"
          >
            View Website <i className="fa-solid fa-arrow-right" />
          </Link>
        </div>
      </section>

      {/* STATISTICS */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {statsCards.map((item) => (
          <div
            key={item.title}
            className="bg-white border border-gray-200 rounded-xl p-3 md:p-4 shadow-sm hover:shadow-md transition"
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center shrink-0 ${colors[item.color]}`}
              >
                <i className={`fa-solid ${item.icon} text-lg`} />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] md:text-xs text-gray-600 font-semibold leading-tight">
                  {item.title}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <h2 className="text-xl md:text-2xl font-black text-[#161629]">
                    {item.value}
                  </h2>

                  <span className="text-[9px] font-bold text-slate-500">
                    {item.change}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* MIDDLE SECTION */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* WEBSITE ANALYTICS */}
        <div className="xl:col-span-6 bg-white rounded-xl border border-gray-200 shadow-sm p-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <h2 className="font-black text-base flex items-center gap-2">
              <i className="fa-solid fa-chart-column text-[#A20F27]" />
              Website Analytics
            </h2>

            <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-xl">
              {periods.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setPeriod(item)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition ${
                    period === item
                      ? 'bg-[#8F1025] text-white shadow'
                      : 'text-gray-600 hover:bg-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-center gap-6 py-3 text-[11px] font-semibold">
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#970E27]" />
              Visitors
            </span>
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFB928]" />
              Page Views
            </span>
          </div>

          {/* ANALYTICS CHART */}
          <div className="w-full overflow-hidden">
            <svg
              viewBox="0 0 730 295"
              className="w-full h-auto"
              role="img"
              aria-label="Website analytics chart"
            >
              <defs>
                <linearGradient id="visitorFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#970E27" stopOpacity=".19" />
                  <stop offset="100%" stopColor="#970E27" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFB928" stopOpacity=".25" />
                  <stop offset="100%" stopColor="#FFB928" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                const y = 250 - ratio * 205
                const tickVal = Math.round(chartSeries.maxY * ratio)
                return (
                  <g key={`${ratio}-${i}`}>
                    <line
                      x1="45"
                      y1={y}
                      x2="693"
                      y2={y}
                      stroke="#E9EAF0"
                      strokeDasharray="4 4"
                    />
                    <text x="4" y={y + 4} fontSize="12" fill="#667085">
                      {tickVal}
                    </text>
                  </g>
                )
              })}

              {chartSeries.labels.map((_, index) => {
                const x =
                  chartSeries.labels.length <= 1
                    ? 45
                    : 45 + (index / (chartSeries.labels.length - 1)) * 648
                return (
                  <line
                    key={`grid-x-${index}`}
                    x1={x}
                    y1="45"
                    x2={x}
                    y2="250"
                    stroke="#F0F1F5"
                  />
                )
              })}

              {chartSeries.labels.length > 1 && (
                <>
                  <polygon points={makeArea(visitorLine)} fill="url(#visitorFill)" />
                  <polygon points={makeArea(viewsLine)} fill="url(#viewsFill)" />

                  <polyline
                    points={visitorLine}
                    fill="none"
                    stroke="#970E27"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <polyline
                    points={viewsLine}
                    fill="none"
                    stroke="#FFB928"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}

              {chartSeries.visitorsArr.map((value, index) => {
                const x =
                  chartSeries.visitorsArr.length <= 1
                    ? 45
                    : 45 + (index / (chartSeries.visitorsArr.length - 1)) * 648
                const y = 250 - (value / chartSeries.maxY) * 205
                return (
                  <circle
                    key={`v-${index}`}
                    cx={x}
                    cy={y}
                    r="5"
                    fill="#970E27"
                    stroke="white"
                    strokeWidth="2"
                  />
                )
              })}

              {chartSeries.viewsArr.map((value, index) => {
                const x =
                  chartSeries.viewsArr.length <= 1
                    ? 45
                    : 45 + (index / (chartSeries.viewsArr.length - 1)) * 648
                const y = 250 - (value / chartSeries.maxY) * 205
                return (
                  <circle
                    key={`p-${index}`}
                    cx={x}
                    cy={y}
                    r="5"
                    fill="#FFB928"
                    stroke="white"
                    strokeWidth="2"
                  />
                )
              })}

              {chartSeries.labels.map((label, index) => {
                const x =
                  chartSeries.labels.length <= 1
                    ? 45
                    : 45 + (648 / (chartSeries.labels.length - 1)) * index
                return (
                  <text
                    key={`${label}-${index}`}
                    x={x}
                    y="278"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#333"
                  >
                    {label}
                  </text>
                )
              })}
            </svg>
          </div>

          <div className="flex justify-end mt-1">
            <span className="text-[10px] text-gray-400">
              Selected period: {period} · Live DB
            </span>
          </div>
        </div>

        {/* RECENT PROJECTS */}
        <div className="xl:col-span-4 bg-white rounded-xl border border-gray-200 shadow-sm p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <h2 className="font-black text-base flex items-center gap-2">
              <i className="fa-solid fa-briefcase text-[#A20F27]" />
              Recent Projects
            </h2>

            <Link
              href="/admin/projects"
              className="text-xs font-bold text-[#A20F27] hover:underline whitespace-nowrap"
            >
              View All →
            </Link>
          </div>

          <div className="mt-3 mb-2">
            <input
              type="search"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs outline-none focus:border-[#A20F27]"
            />
          </div>

          <div className="divide-y divide-gray-100">
            {filteredProjects.map((project) => {
              const title = project.title || project.name || 'Untitled Project'
              const imgSrc =
                project.image_url ||
                project.image ||
                'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=180&h=120&fit=crop'
              return (
                <div key={project.id} className="flex items-center gap-3 py-3">
                  <img
                    src={imgSrc}
                    alt={title}
                    className="w-14 h-12 rounded-lg object-cover border border-gray-100 shrink-0"
                  />

                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-bold text-gray-800 truncate">
                      {title}
                    </h3>

                    <span className="inline-block bg-green-100 text-green-700 text-[9px] px-2 py-0.5 rounded-full font-bold mt-1">
                      ● {project.status || 'Live'}
                    </span>

                    <p className="text-[10px] text-gray-500 mt-1">
                      Updated: {formatDateLabel(project.updated_at || project.created_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Link
                      href="/admin/projects"
                      title="View"
                      className="w-8 h-8 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <i className="fa-regular fa-eye text-xs" />
                    </Link>

                    <Link
                      href="/admin/projects"
                      title="Edit"
                      className="w-8 h-8 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-yellow-50 hover:text-yellow-700"
                    >
                      <i className="fa-solid fa-pen text-xs" />
                    </Link>

                    <button
                      type="button"
                      title="Delete project"
                      onClick={() => void removeProject(project)}
                      className="w-8 h-8 flex items-center justify-center rounded-full border border-gray-200 text-red-600 hover:bg-red-50"
                    >
                      <i className="fa-regular fa-trash-can text-xs" />
                    </button>
                  </div>
                </div>
              )
            })}

            {filteredProjects.length === 0 && (
              <p className="text-center text-xs text-gray-400 py-8">
                {loading ? 'Loading projects...' : 'No projects found in database.'}
              </p>
            )}
          </div>
        </div>

        {/* QUICK ACTIONS */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <h2 className="font-black text-base flex items-center gap-2 border-b border-gray-100 pb-3">
            <i className="fa-solid fa-bolt text-[#F2B52D]" />
            Quick Actions
          </h2>

          <div className="space-y-2.5 mt-4">
            {quickActions.map((action) => (
              <Link
                key={action.title}
                href={action.href}
                className="flex items-center gap-2 justify-center bg-gradient-to-r from-[#850D22] to-[#A20F27] text-white rounded-xl py-3 px-2 text-xs font-bold hover:shadow-lg hover:-translate-y-0.5 transition"
              >
                <i className={`fa-solid ${action.icon}`} />
                {action.title}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM SECTION */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* LATEST CONTACT MESSAGES */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-4 flex items-center justify-between border-b border-gray-100">
            <h2 className="font-black text-base flex items-center gap-2">
              <i className="fa-solid fa-envelope text-[#A20F27]" />
              Latest Contact Messages
            </h2>

            <Link
              href="/admin/messages"
              className="text-xs font-bold text-[#A20F27] hover:underline"
            >
              View All →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[520px]">
              <thead className="bg-gray-50 text-gray-600 text-[10px] font-bold">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Message</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {contacts.map((contact, idx) => {
                  const senderName = contact.name || contact.full_name || 'Visitor'
                  return (
                    <tr key={contact.id} className="text-[10px] hover:bg-gray-50">
                      <td className="p-3 font-bold whitespace-nowrap">
                        <span
                          className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${
                            dotColors[idx % dotColors.length]
                          }`}
                        />
                        {senderName}
                      </td>

                      <td className="p-3 text-gray-600">
                        {contact.email || '—'}
                      </td>

                      <td className="p-3 text-gray-600 max-w-[130px] truncate">
                        {contact.message || '—'}
                      </td>

                      <td className="p-3 text-gray-600 whitespace-nowrap">
                        {formatDateLabel(contact.created_at)}
                      </td>

                      <td className="p-3">
                        <Link
                          href="/admin/messages"
                          className="bg-[#8F1025] text-white rounded-full px-3 py-1.5 font-bold"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  )
                })}

                {contacts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[10px] text-gray-400">
                      {loading ? 'Loading messages...' : 'No contact messages found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* TESTIMONIALS */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h2 className="font-black text-base flex items-center gap-2">
              <i className="fa-solid fa-star text-[#F3B52D]" />
              Testimonials
            </h2>

            <Link
              href="/admin/testimonials"
              className="text-xs font-bold text-[#A20F27] hover:underline"
            >
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
            {testimonials.map((item) => {
              const clientName = item.name || item.client_name || 'Client'
              const primaryAvatarUrl = resolveTestimonialImage(
                item,
                clientName,
                getPublicStorageUrl
              )
              const fallbackAvatarUrl = buildInitialsAvatar(clientName)
              const quoteText = item.message || item.quote || item.review || ''
              const starCount = Math.min(5, Math.max(1, Number(item.rating) || 5))

              return (
                <div
                  key={item.id}
                  className="border border-gray-200 rounded-xl p-3 text-center bg-[#FFFEFC] hover:shadow-md transition"
                >
                  <img
                    src={primaryAvatarUrl}
                    alt={clientName}
                    onError={(e) => {
                      const target = e.currentTarget
                      if (target.src !== fallbackAvatarUrl) {
                        target.src = fallbackAvatarUrl
                      }
                    }}
                    className="w-12 h-12 rounded-full object-cover mx-auto border-2 border-[#F2C45C] bg-slate-100"
                  />

                  <div className="text-[#F4B52C] text-sm mt-2 tracking-wider">
                    {'★'.repeat(starCount)}
                  </div>

                  <p className="text-[10px] text-gray-600 leading-relaxed mt-2 min-h-[40px]">
                    &quot;{quoteText}&quot;
                  </p>

                  <h3 className="text-xs font-black text-gray-800 mt-3">
                    {clientName}
                  </h3>

                  <p className="text-[10px] text-gray-500 mt-1">
                    {item.role || item.company || 'Verified Client'}
                  </p>
                </div>
              )
            })}

            {testimonials.length === 0 && (
              <p className="col-span-3 text-center text-xs text-gray-400 py-8">
                {loading ? 'Loading testimonials...' : 'No testimonials found.'}
              </p>
            )}
          </div>
        </div>

        {/* SYSTEM INFORMATION */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <h2 className="font-black text-base flex items-center gap-2 border-b border-gray-100 pb-3">
            <i className="fa-solid fa-circle-info text-blue-500" />
            System Info
          </h2>

          <div className="space-y-3 mt-4 text-[10px]">
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Website Version:</span>
              <strong>v1.0.0</strong>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Last Backup:</span>
              <strong className="truncate">{counts.lastBackup}</strong>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Server Status:</span>
              <strong className="text-green-600">● Online</strong>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Database:</span>
              {dbConnected ? (
                <strong className="text-green-600">● Connected</strong>
              ) : (
                <strong className="text-red-600">● Disconnected</strong>
              )}
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-gray-500">License:</span>
              <strong className="text-orange-500">
                <i className="fa-solid fa-crown mr-1" />
                Professional
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadDashboardData()}
            className="w-full mt-5 bg-[#8F1025] hover:bg-[#69091B] text-white py-2.5 rounded-full text-[10px] font-bold transition"
          >
            <i className="fa-solid fa-rotate mr-1" />
            Refresh Live Data
          </button>
        </div>
      </section>
    </div>
  )
}