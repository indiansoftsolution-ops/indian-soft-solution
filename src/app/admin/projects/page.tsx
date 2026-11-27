'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  CalendarDays,
  Check,
  Code2,
  Edit3,
  Eye,
  ExternalLink,
  FolderKanban,
  Globe,
  LayoutGrid,
  Plus,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type ProjectStatus = 'Live' | 'In Progress' | 'Draft'

type DbProjectRow = {
  id: number
  title: string
  description: string | null
  category: string | null
  client: string
  website_url: string | null
  status: ProjectStatus | null
  technologies: string[] | null
  image_url: string | null
  views_count: number | null
  created_at: string
  updated_at: string | null
}

type Project = {
  id: number
  title: string
  description: string
  category: string
  client: string
  websiteUrl: string
  status: ProjectStatus
  technologies: string[]
  date: string
  views: string
  image: string
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function formatDate(iso?: string | null): string {
  if (!iso) return 'Just now'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Just now'
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatViews(count?: number | null): string {
  const n = Number(count || 0)
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function mapRowToProject(row: DbProjectRow): Project {
  const status: ProjectStatus =
    row.status === 'Live' || row.status === 'Draft' ? row.status : 'In Progress'
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    category: row.category || 'Website Development',
    client: row.client,
    websiteUrl: row.website_url || '',
    status,
    technologies:
      Array.isArray(row.technologies) && row.technologies.length > 0
        ? row.technologies
        : ['React', 'Tailwind'],
    date: formatDate(row.updated_at || row.created_at),
    views: formatViews(row.views_count),
    image: row.image_url || '',
  }
}

export default function AdminProjectsPage() {
  const supabase = useMemo(() => createClient(), [])

  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState('All')
  const [sortBy, setSortBy] = useState('Newest')

  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('Website Development')
  const [newClient, setNewClient] = useState('')
  const [newWebsiteUrl, setNewWebsiteUrl] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newStatus, setNewStatus] = useState<ProjectStatus>('In Progress')
  const [newTechInput, setNewTechInput] = useState('React, Next.js, Tailwind')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // FONT AWESOME CDN
  useEffect(() => {
    const existing = document.querySelector('link[data-font-awesome="true"]')
    if (!existing) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href =
        'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'
      link.crossOrigin = 'anonymous'
      link.setAttribute('data-font-awesome', 'true')
      document.head.appendChild(link)
    }
  }, [])

  const loadProjects = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })

    if (!error && Array.isArray(data)) {
      setProjects((data as DbProjectRow[]).map(mapRowToProject))
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  const filteredProjects = useMemo(() => {
    const data = projects.filter((project) =>
      statusFilter === 'All' ? true : project.status === statusFilter
    )

    if (sortBy === 'A-Z') {
      return [...data].sort((a, b) => a.title.localeCompare(b.title))
    }

    if (sortBy === 'Oldest') {
      return [...data].reverse()
    }

    return data
  }, [projects, statusFilter, sortBy])

  const liveProjects = projects.filter((p) => p.status === 'Live').length

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setImageFile(file)
    if (!file) {
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const resetForm = () => {
    setEditingId(null)
    setNewTitle('')
    setNewClient('')
    setNewWebsiteUrl('')
    setNewDescription('')
    setNewCategory('Website Development')
    setNewStatus('In Progress')
    setNewTechInput('React, Next.js, Tailwind')
    setImageFile(null)
    setImagePreview('')
    setErrorMsg('')
  }

  const openEditModal = (project: Project) => {
    setEditingId(project.id)
    setNewTitle(project.title)
    setNewClient(project.client)
    setNewWebsiteUrl(project.websiteUrl)
    setNewDescription(project.description)
    setNewCategory(project.category)
    setNewStatus(project.status)
    setNewTechInput(project.technologies.join(', '))
    setImageFile(null)
    setImagePreview(project.image)
    setErrorMsg('')
    setIsOpen(true)
  }

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newTitle.trim() || !newClient.trim()) {
      setErrorMsg('Project title and client name are required.')
      return
    }

    setSaving(true)
    setErrorMsg('')

    let finalImageUrl = imagePreview

    try {
      if (imageFile) {
        const ext = imageFile.name.split('.').pop() || 'png'
        const filePath = `client-projects/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`

        const { error: uploadError } = await supabase.storage
          .from('projects')
          .upload(filePath, imageFile, { upsert: false })

        if (uploadError) {
          setErrorMsg(`Image upload failed: ${uploadError.message}`)
          setSaving(false)
          return
        }

        const { data: urlData } = supabase.storage
          .from('projects')
          .getPublicUrl(filePath)

        finalImageUrl = urlData?.publicUrl || imagePreview
      }

      const formattedUrl = normalizeUrl(newWebsiteUrl)
      const techArray = newTechInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)

      const payload = {
        title: newTitle.trim(),
        description: newDescription.trim(),
        category: newCategory,
        client: newClient.trim(),
        website_url: formattedUrl,
        status: newStatus,
        technologies: techArray.length > 0 ? techArray : ['React', 'Tailwind'],
        image_url: finalImageUrl,
      }

      if (editingId !== null) {
        const { error: updateError } = await (
          supabase.from('projects') as unknown as {
            update: (values: typeof payload) => {
              eq: (
                col: string,
                val: number
              ) => Promise<{ error: { message: string } | null }>
            }
          }
        )
          .update(payload)
          .eq('id', editingId)

        if (updateError) {
          setErrorMsg(updateError.message)
          setSaving(false)
          return
        }
      } else {
        const { error: insertError } = await (
          supabase.from('projects') as unknown as {
            insert: (
              values: typeof payload
            ) => Promise<{ error: { message: string } | null }>
          }
        ).insert(payload)

        if (insertError) {
          setErrorMsg(insertError.message)
          setSaving(false)
          return
        }
      }

      await loadProjects()
      resetForm()
      setIsOpen(false)
    } catch {
      setErrorMsg('Failed to save project in database.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    const { error } = await supabase.from('projects').delete().eq('id', id)
    if (!error) {
      setProjects((prev) => prev.filter((project) => project.id !== id))
    }
  }

  const statusClasses = (status: ProjectStatus) => {
    if (status === 'Live') {
      return 'bg-emerald-100 text-emerald-700'
    }

    if (status === 'In Progress') {
      return 'bg-blue-100 text-blue-700'
    }

    return 'bg-slate-100 text-slate-600'
  }

  return (
    <div className="min-h-screen bg-[#f6f7fb] p-3 sm:p-5 lg:p-6">
      {/* Hero Banner */}
      <section className="relative mb-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#72000b] via-[#a4001a] to-[#6f0010] px-6 py-7 text-white sm:px-9">
        <div className="absolute right-0 top-0 h-full w-1/2 bg-[radial-gradient(circle_at_70%_50%,rgba(236,72,153,.4),transparent_45%)]" />

        <div className="relative z-10">
          <h1 className="text-3xl font-black sm:text-4xl">
            Website <span className="text-amber-400">Projects</span>
          </h1>

          <p className="mt-2 max-w-xl text-sm text-white/90 sm:text-base">
            Manage client projects you are working on, upload previews, and track live links.
          </p>

          <button
            type="button"
            onClick={() => {
              resetForm()
              setIsOpen(true)
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-amber-300"
          >
            <Plus size={18} />
            Add New Project
          </button>
        </div>

        <div className="absolute bottom-0 right-8 hidden opacity-90 lg:block">
          <Code2 size={160} strokeWidth={1.2} />
        </div>
      </section>

      {/* Compact Statistics with Font Awesome Graph Icons */}
      <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Projects"
          value={loading ? '...' : projects.length.toString()}
          badge="Live DB"
          icon={<FolderKanban size={20} />}
          iconClass="bg-violet-100 text-violet-600"
          faGraphIcon="fa-solid fa-chart-simple"
          graphClass="bg-violet-50 text-violet-600 border-violet-100"
        />

        <StatCard
          title="Active Projects"
          value={loading ? '...' : liveProjects.toString()}
          badge="Live"
          icon={<Check size={20} />}
          iconClass="bg-emerald-100 text-emerald-600"
          faGraphIcon="fa-solid fa-chart-line"
          graphClass="bg-emerald-50 text-emerald-600 border-emerald-100"
        />

        <StatCard
          title="In Progress"
          value={
            loading
              ? '...'
              : projects.filter((p) => p.status === 'In Progress').length.toString()
          }
          badge="Active"
          icon={<Eye size={20} />}
          iconClass="bg-blue-100 text-blue-600"
          faGraphIcon="fa-solid fa-chart-column"
          graphClass="bg-blue-50 text-blue-600 border-blue-100"
        />

        <StatCard
          title="Draft Projects"
          value={
            loading
              ? '...'
              : projects.filter((p) => p.status === 'Draft').length.toString()
          }
          badge="Pending"
          icon={<TrendingUp size={20} />}
          iconClass="bg-orange-100 text-orange-500"
          faGraphIcon="fa-solid fa-chart-area"
          graphClass="bg-orange-50 text-orange-500 border-orange-100"
        />
      </section>

      {/* Projects Section with Image Top + Details Below */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-red-50 p-2 text-red-600">
              <LayoutGrid size={22} />
            </div>

            <div>
              <h2 className="font-bold text-slate-900">Our Website Projects</h2>
              <p className="text-xs text-slate-500">
                Real client projects stored in Supabase database
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
            >
              <option value="All">All Projects</option>
              <option value="Live">Live</option>
              <option value="In Progress">In Progress</option>
              <option value="Draft">Draft</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
            >
              <option value="Newest">Sort By: Newest</option>
              <option value="Oldest">Sort By: Oldest</option>
              <option value="A-Z">Sort By: A-Z</option>
            </select>

            <button
              type="button"
              onClick={() => {
                resetForm()
                setIsOpen(true)
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-red-800"
            >
              <Plus size={16} />
              Add Project
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Loading projects from database...
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            No projects in database yet. Click &quot;Add New Project&quot; to add a client project.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => (
              <article
                key={project.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                {/* Top Project Image */}
                <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                  {project.image ? (
                    <img
                      src={project.image}
                      alt={project.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-400">
                      No Preview Image
                    </div>
                  )}

                  <span
                    className={`absolute left-3 top-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ${statusClasses(
                      project.status
                    )}`}
                  >
                    {project.status}
                  </span>

                  {project.websiteUrl && (
                    <a
                      href={project.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Visit ${project.websiteUrl}`}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm transition hover:bg-red-700 hover:text-white"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>

                {/* Below Image: Project Information */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {project.title}
                      </h3>
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {project.category}
                      </span>
                    </div>

                    <p className="mt-1 text-xs font-semibold text-slate-600">
                      Client: <span className="text-slate-800">{project.client}</span>
                    </p>

                    {project.websiteUrl && (
                      <a
                        href={project.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-red-700 hover:underline"
                      >
                        <Globe size={13} className="shrink-0" />
                        <span className="truncate">{project.websiteUrl}</span>
                      </a>
                    )}

                    <p className="mt-2.5 line-clamp-2 text-xs leading-5 text-slate-500">
                      {project.description || 'No project description provided.'}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {project.technologies.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-md bg-red-50 px-2 py-1 text-[10px] font-bold text-red-700"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <CalendarDays size={12} />
                        {project.date}
                      </span>

                      <span className="flex items-center gap-1">
                        <Eye size={12} />
                        {project.views} Views
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(project)}
                        title="Edit project"
                        className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                      >
                        <Edit3 size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(project.id)}
                        title="Delete project"
                        className="rounded-lg bg-red-50 p-2 text-red-600 transition hover:bg-red-100"
                        aria-label={`Delete ${project.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Dashboard */}
      <section className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_.9fr]">
        {/* Project Overview Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 size={21} className="text-red-600" />
              <h3 className="font-bold text-slate-900">Project Status Breakdown</h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {projects.length} Total in DB
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
              <p className="text-xs font-semibold text-emerald-800">Live</p>
              <p className="mt-1 text-2xl font-black text-emerald-700">
                {projects.filter((p) => p.status === 'Live').length}
              </p>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <p className="text-xs font-semibold text-blue-800">In Progress</p>
              <p className="mt-1 text-2xl font-black text-blue-700">
                {projects.filter((p) => p.status === 'In Progress').length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-700">Draft</p>
              <p className="mt-1 text-2xl font-black text-slate-800">
                {projects.filter((p) => p.status === 'Draft').length}
              </p>
            </div>
          </div>
        </div>

        {/* Recent Projects Log */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap size={21} className="text-red-600" />
              <h3 className="font-bold text-slate-900">Latest Added Projects</h3>
            </div>
          </div>

          {projects.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No project records yet.
            </p>
          ) : (
            <div className="space-y-4">
              {projects.slice(0, 4).map((item) => (
                <ActivityItem
                  key={item.id}
                  color={
                    item.status === 'Live'
                      ? 'bg-emerald-500'
                      : item.status === 'In Progress'
                        ? 'bg-blue-500'
                        : 'bg-amber-500'
                  }
                  title={`${item.title} (${item.client}) — ${item.status}`}
                  time={item.date}
                />
              ))}
            </div>
          )}

          <div className="mt-6 rounded-xl bg-gradient-to-r from-red-50 to-orange-50 p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-red-600 p-2 text-white">
                <Users size={18} />
              </div>

              <div>
                <p className="text-sm font-bold text-slate-900">
                  Client Project Tracker
                </p>
                <p className="text-xs text-slate-500">
                  Every project is persisted directly in Supabase.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Add / Edit Project Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
            <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  {editingId !== null ? 'Edit Project' : 'Add New Project'}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Upload project image first, add client website link, and save to database.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  resetForm()
                  setIsOpen(false)
                }}
                className="rounded-full p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <X size={20} />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => void handleSaveProject(e)}
              className="space-y-4 text-slate-900"
            >
              {/* 1. PROJECT IMAGE UPLOAD FIRST */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Project Image Upload
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-red-500 hover:bg-red-50/40">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Project preview"
                      className="mb-2 h-32 w-full rounded-lg object-cover"
                    />
                  ) : (
                    <Upload size={22} className="mb-2 text-red-700" />
                  )}

                  <span className="text-xs font-bold text-slate-800">
                    {imageFile
                      ? imageFile.name
                      : 'Click to upload project image (PNG, JPG, WEBP)'}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500">
                    Uploaded to Supabase Storage bucket &quot;projects&quot;
                  </span>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              </div>

              {/* 2. CLIENT WEBSITE LINK */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Client Website Link
                </label>

                <input
                  type="text"
                  value={newWebsiteUrl}
                  onChange={(e) => setNewWebsiteUrl(e.target.value)}
                  placeholder="https://client-website.com"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-600 focus:ring-4 focus:ring-red-100"
                />
              </div>

              {/* PROJECT TITLE */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Project Title *
                </label>

                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Enter client project title"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-600 focus:ring-4 focus:ring-red-100"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    Category *
                  </label>

                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none focus:border-red-600"
                  >
                    <option value="Website Development">Website Development</option>
                    <option value="E-Commerce">E-Commerce</option>
                    <option value="Business Website">Business Website</option>
                    <option value="Software Development">Software Development</option>
                    <option value="ERP Solutions">ERP Solutions</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    Status
                  </label>

                  <select
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as ProjectStatus)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none focus:border-red-600"
                  >
                    <option value="Live">Live</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Client Name *
                </label>

                <input
                  type="text"
                  required
                  value={newClient}
                  onChange={(e) => setNewClient(e.target.value)}
                  placeholder="Enter client name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-600 focus:ring-4 focus:ring-red-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Technologies (comma separated)
                </label>

                <input
                  type="text"
                  value={newTechInput}
                  onChange={(e) => setNewTechInput(e.target.value)}
                  placeholder="React, Next.js, Tailwind, Supabase"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-600 focus:ring-4 focus:ring-red-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Project Description
                </label>

                <textarea
                  rows={4}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Write details about the client project you are working on..."
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-600 focus:ring-4 focus:ring-red-100"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    resetForm()
                    setIsOpen(false)
                  }}
                  className="rounded-xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-200 hover:bg-red-800 disabled:opacity-60"
                >
                  <Plus size={17} />
                  {saving ? 'Saving...' : editingId !== null ? 'Update Project' : 'Save Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  title,
  value,
  badge,
  icon,
  iconClass,
  faGraphIcon,
  graphClass,
}: {
  title: string
  value: string
  badge: string
  icon: React.ReactNode
  iconClass: string
  faGraphIcon: string
  graphClass: string
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`rounded-lg p-2.5 shrink-0 ${iconClass}`}>{icon}</div>
          <p className="truncate text-xs font-semibold text-slate-600">{title}</p>
        </div>

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${graphClass}`}
          aria-hidden="true"
        >
          <i className={`${faGraphIcon} text-sm`} />
        </div>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <h3 className="text-xl font-black text-slate-900">{value}</h3>
        <span className="text-[11px] font-bold text-emerald-600">{badge}</span>
      </div>
    </div>
  )
}

function ActivityItem({
  color,
  title,
  time,
}: {
  color: string
  title: string
  time: string
}) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <span className={`mt-1.5 h-2.5 w-2.5 rounded-full ${color}`} />
        <span className="mt-1 h-full w-px bg-slate-100" />
      </div>

      <div className="flex flex-1 justify-between gap-3">
        <p className="text-xs font-medium leading-5 text-slate-700">{title}</p>
        <span className="whitespace-nowrap text-[10px] text-slate-400">
          {time}
        </span>
      </div>
    </div>
  )
}