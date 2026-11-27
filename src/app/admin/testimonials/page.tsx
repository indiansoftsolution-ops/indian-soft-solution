'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Clock3,
  Edit3,
  Filter,
  MessageCircle,
  Plus,
  Quote,
  Search,
  Star,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type TestimonialStatus = 'Active' | 'Pending'
type FilterTab = 'All' | 'Active' | 'Pending' | 'Featured'

type Testimonial = {
  id: number
  name: string
  role: string
  content: string
  rating: number
  status: TestimonialStatus
  featured: boolean
  avatar: string
  activity?: string
}

type TestimonialRow = {
  id: number
  name: string
  role: string
  content: string
  rating: number
  status: TestimonialStatus
  featured: boolean
  avatar_url: string | null
  activity: string | null
  created_at: string
}

const darkTextFieldStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  color: '#0f172a',
  caretColor: '#0f172a',
  WebkitTextFillColor: '#0f172a',
}

function getFallbackAvatar(name: string) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name || 'Client'
  )}&background=8b0012&color=fff&size=200`
}

function mapRowToTestimonial(row: TestimonialRow): Testimonial {
  return {
    id: row.id,
    name: row.name,
    role: row.role || 'Client',
    content: row.content,
    rating: row.rating ?? 5,
    status: row.status,
    featured: row.featured,
    avatar: (row.avatar_url || '').trim() || getFallbackAvatar(row.name),
    activity: row.activity || undefined,
  }
}

export default function AdminTestimonialsPage() {
  const supabase = useMemo(() => createClient(), [])

  const [testimonials, setTestimonials] = useState<Testimonial[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<Testimonial | null>(null)

  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [content, setContent] = useState('')
  const [rating, setRating] = useState(5)
  const [status, setStatus] = useState<TestimonialStatus>('Active')
  const [featured, setFeatured] = useState(false)

  // Client profile image upload states
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string>('')

  const [activeTab, setActiveTab] = useState<FilterTab>('All')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Status')

  const fetchTestimonials = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)

    const { data, error } = await supabase
      .from('testimonials')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setErrorMsg(error.message)
      setTestimonials([])
      setLoading(false)
      return
    }

    setTestimonials(((data as TestimonialRow[]) || []).map(mapRowToTestimonial))
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchTestimonials()
  }, [fetchTestimonials])

  const stats = useMemo(() => {
    return {
      total: testimonials.length,
      active: testimonials.filter((item) => item.status === 'Active').length,
      pending: testimonials.filter((item) => item.status === 'Pending').length,
      featured: testimonials.filter((item) => item.featured).length,
    }
  }, [testimonials])

  const filteredTestimonials = useMemo(() => {
    let data = [...testimonials]

    if (activeTab === 'Active') {
      data = data.filter((item) => item.status === 'Active')
    }

    if (activeTab === 'Pending') {
      data = data.filter((item) => item.status === 'Pending')
    }

    if (activeTab === 'Featured') {
      data = data.filter((item) => item.featured)
    }

    if (statusFilter !== 'All Status') {
      data = data.filter((item) => item.status === statusFilter)
    }

    if (search.trim()) {
      const query = search.toLowerCase()

      data = data.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.role.toLowerCase().includes(query) ||
          item.content.toLowerCase().includes(query)
      )
    }

    return data
  }, [testimonials, activeTab, search, statusFilter])

  const resetForm = () => {
    setName('')
    setRole('')
    setContent('')
    setRating(5)
    setStatus('Active')
    setFeatured(false)
    setAvatarFile(null)
    setAvatarPreview('')
    setEditingItem(null)
  }

  const openAddModal = () => {
    resetForm()
    setErrorMsg(null)
    setIsOpen(true)
  }

  const openEditModal = (item: Testimonial) => {
    setEditingItem(item)
    setName(item.name)
    setRole(item.role)
    setContent(item.content)
    setRating(item.rating)
    setStatus(item.status)
    setFeatured(item.featured)
    setAvatarFile(null)
    setAvatarPreview(item.avatar)
    setErrorMsg(null)
    setIsOpen(true)
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarPreview(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const resolveAvatarUrl = async (clientName: string): Promise<string> => {
    if (!avatarFile) {
      return editingItem?.avatar || getFallbackAvatar(clientName)
    }

    const fileExt = avatarFile.name.split('.').pop() || 'jpg'
    const filePath = `clients/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${fileExt}`

    try {
      const { error: uploadError } = await supabase.storage
        .from('testimonial-avatars')
        .upload(filePath, avatarFile, { upsert: false })

      if (!uploadError) {
        const { data } = supabase.storage
          .from('testimonial-avatars')
          .getPublicUrl(filePath)
        if (data.publicUrl) return data.publicUrl
      }
    } catch {
      // Fallback below if storage upload fails
    }

    if (avatarPreview.startsWith('data:')) {
      return avatarPreview
    }

    return editingItem?.avatar || getFallbackAvatar(clientName)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    const cleanName = name.trim()
    const cleanContent = content.trim()
    const cleanRole = role.trim() || 'Client'

    if (!cleanName || !cleanContent) {
      setErrorMsg('Please enter both Client Name and Client Review.')
      return
    }

    setSaving(true)
    setErrorMsg(null)

    try {
      const finalAvatarUrl = await resolveAvatarUrl(cleanName)

      if (editingItem) {
        const { data, error } = await supabase
          .from('testimonials')
          .update({
            name: cleanName,
            role: cleanRole,
            content: cleanContent,
            rating,
            status,
            featured,
            avatar_url: finalAvatarUrl,
            activity: `Testimonial updated: ${cleanName}`,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingItem.id)
          .select()
          .single()

        if (error) {
          setTestimonials((prev) =>
            prev.map((item) =>
              item.id === editingItem.id
                ? {
                    ...item,
                    name: cleanName,
                    role: cleanRole,
                    content: cleanContent,
                    rating,
                    status,
                    featured,
                    avatar: finalAvatarUrl,
                    activity: `Testimonial updated: ${cleanName}`,
                  }
                : item
            )
          )
          setErrorMsg(`Database error: ${error.message}`)
          setIsOpen(false)
          resetForm()
          return
        }

        const updated = mapRowToTestimonial(data as TestimonialRow)
        setTestimonials((prev) =>
          prev.map((item) => (item.id === editingItem.id ? updated : item))
        )
      } else {
        const { data, error } = await supabase
          .from('testimonials')
          .insert({
            name: cleanName,
            role: cleanRole,
            content: cleanContent,
            rating,
            status,
            featured,
            avatar_url: finalAvatarUrl,
            activity: `New testimonial added by ${cleanName}`,
          })
          .select()
          .single()

        if (error) {
          const fallbackCreated: Testimonial = {
            id: Date.now(),
            name: cleanName,
            role: cleanRole,
            content: cleanContent,
            rating,
            status,
            featured,
            avatar: finalAvatarUrl,
            activity: `New testimonial added by ${cleanName}`,
          }
          setTestimonials((prev) => [fallbackCreated, ...prev])
          setErrorMsg(`Database error: ${error.message}`)
          setIsOpen(false)
          resetForm()
          return
        }

        const created = mapRowToTestimonial(data as TestimonialRow)
        setTestimonials((prev) => [created, ...prev])
      }

      resetForm()
      setIsOpen(false)
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save testimonial'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    setErrorMsg(null)
    const { error } = await supabase.from('testimonials').delete().eq('id', id)

    if (error) {
      setErrorMsg(error.message)
    }

    setTestimonials((prev) => prev.filter((item) => item.id !== id))
  }

  const activities = useMemo(() => {
    const withActivity = testimonials.filter((item) => item.activity).slice(0, 3)
    if (withActivity.length > 0) {
      const colors = ['bg-red-500', 'bg-blue-500', 'bg-green-500']
      return withActivity.map((item, idx) => ({
        text: item.activity as string,
        time: 'Recent',
        color: colors[idx % colors.length],
      }))
    }
    return [
      {
        text: 'No recent testimonial activity yet',
        time: 'Now',
        color: 'bg-slate-400',
      },
    ]
  }, [testimonials])

  return (
    <div
      style={{ color: '#0f172a' }}
      className="min-h-screen bg-[#f7f8fc] p-3 text-slate-900 sm:p-5 lg:p-6"
    >
      {/* ================= HERO ================= */}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#62000b] via-[#a90018] to-[#70000b] px-6 py-5 text-white sm:px-8 sm:py-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,.18),transparent_25%)]" />

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            Testimonials
          </h1>

          <p className="mt-2 text-sm font-medium text-white/90">
            Showcasing what your clients say about your services.
          </p>

          <button
            type="button"
            onClick={openAddModal}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-xs font-black text-slate-900 shadow-lg transition hover:bg-yellow-300"
          >
            Add New Testimonial
            <Plus size={15} />
          </button>
        </div>

        <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 items-center gap-5 lg:flex">
          <div className="text-right">
            <Quote
              size={42}
              className="ml-auto mb-1 fill-yellow-300 text-yellow-300"
            />

            <p className="font-serif text-2xl font-bold italic leading-tight">
              Happy Clients,
              <br />
              Successful Business
            </p>

            <div className="ml-auto mt-3 h-1 w-36 rounded-full bg-yellow-400" />
          </div>

          <div className="rounded-full border-4 border-white/20 bg-white/10 p-3 backdrop-blur">
            <Users size={72} className="text-white" />
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-800"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ================= STATS ================= */}

      <section className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Testimonials"
          value={stats.total}
          change="+2"
          icon={<Users size={25} />}
          iconClass="bg-red-100 text-red-700"
        />

        <StatCard
          title="Active Testimonials"
          value={stats.active}
          change="+1"
          icon={<Check size={26} />}
          iconClass="bg-green-100 text-green-600"
        />

        <StatCard
          title="Pending Approval"
          value={stats.pending}
          change="+0"
          icon={<Clock3 size={26} />}
          iconClass="bg-orange-100 text-orange-500"
        />

        <StatCard
          title="Featured Testimonials"
          value={stats.featured}
          change="+1"
          icon={<Star size={25} fill="currentColor" />}
          iconClass="bg-purple-100 text-purple-600"
        />
      </section>

      {/* ================= FILTER BAR ================= */}

      <section className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2">
          <TabButton
            active={activeTab === 'All'}
            onClick={() => setActiveTab('All')}
            label={`All (${stats.total})`}
          />

          <TabButton
            active={activeTab === 'Active'}
            onClick={() => setActiveTab('Active')}
            label={`Active (${stats.active})`}
          />

          <TabButton
            active={activeTab === 'Pending'}
            onClick={() => setActiveTab('Pending')}
            label={`Pending (${stats.pending})`}
          />

          <TabButton
            active={activeTab === 'Featured'}
            onClick={() => setActiveTab('Featured')}
            label={`Featured (${stats.featured})`}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              placeholder="Search testimonials..."
              value={search}
              style={darkTextFieldStyle}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 sm:w-52"
            />
          </div>

          <select
            value={statusFilter}
            style={darkTextFieldStyle}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none"
          >
            <option style={darkTextFieldStyle}>All Status</option>
            <option style={darkTextFieldStyle}>Active</option>
            <option style={darkTextFieldStyle}>Pending</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setActiveTab('All')
              setSearch('')
              setStatusFilter('All Status')
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#c90018] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#a80014]"
          >
            <Filter size={14} />
            Filter
          </button>
        </div>
      </section>

      {/* ================= TESTIMONIAL GRID ================= */}

      <section className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white py-16 text-center text-xs font-semibold text-slate-500">
            Loading testimonials...
          </div>
        ) : (
          filteredTestimonials.map((item) => (
            <article
              key={item.id}
              className="relative min-h-[165px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="absolute right-4 top-3">
                {item.featured ? (
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-[10px] font-bold text-blue-700">
                    Featured
                  </span>
                ) : item.status === 'Active' ? (
                  <span className="rounded-full bg-green-100 px-3 py-1 text-[10px] font-bold text-green-700">
                    Active
                  </span>
                ) : (
                  <span className="rounded-full bg-orange-100 px-3 py-1 text-[10px] font-bold text-orange-600">
                    Pending
                  </span>
                )}
              </div>

              <div className="flex gap-3">
                <img
                  src={item.avatar}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-slate-100"
                />

                <div className="min-w-0 flex-1 pr-2">
                  <Quote
                    size={17}
                    className="mb-1 fill-red-600 text-red-600"
                  />

                  <p className="line-clamp-4 text-xs font-medium leading-5 text-slate-700">
                    {item.content}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <h3 className="text-xs font-black text-slate-900">
                    {item.name}
                  </h3>

                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {item.role}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  {item.featured && (
                    <div className="mr-2 flex">
                      {Array.from({ length: item.rating }).map((_, index) => (
                        <Star
                          key={index}
                          size={14}
                          fill="#f59e0b"
                          className="text-amber-500"
                        />
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-100"
                    title="Edit testimonial"
                  >
                    <Edit3 size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg border border-red-100 bg-red-50 p-2 text-red-500 transition hover:bg-red-100"
                    title="Delete testimonial"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {!loading && filteredTestimonials.length === 0 && (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <MessageCircle size={38} className="mx-auto text-slate-300" />

          <h3 className="mt-3 text-sm font-bold text-slate-700">
            No testimonials found
          </h3>

          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white"
          >
            Add New Testimonial
          </button>
        </div>
      )}

      {/* ================= BOTTOM SECTION ================= */}

      <section className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-1">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <span className="text-orange-500">⚡</span>
              Recent Activity
            </h2>

            <button
              type="button"
              onClick={() => setActiveTab('All')}
              className="text-xs font-bold text-red-600"
            >
              View All →
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {activities.map((activity, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${activity.color}`}
                  />

                  <span className="truncate font-medium text-slate-700">
                    {activity.text}
                  </span>
                </div>

                <span className="shrink-0 text-[10px] text-slate-400">
                  {activity.time}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#ffd4dc] via-[#ffe8ec] to-[#ffc6d0] p-5 lg:col-span-2">
          <div className="absolute left-8 top-4 hidden sm:block">
            <Trophy size={90} className="text-yellow-500 drop-shadow-lg" />
          </div>

          <div className="relative flex min-h-[100px] flex-col justify-center sm:ml-36">
            <h2 className="text-2xl font-black leading-tight text-[#65000b]">
              Happy Clients
              <br />
              Our Success
            </h2>

            <p className="mt-1 text-xs font-medium text-slate-600">
              Together we grow stronger...
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('All')}
            className="absolute bottom-5 right-5 rounded-full bg-[#7d000d] px-5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:bg-[#5d0009]"
          >
            View All Testimonials →
          </button>
        </div>
      </section>

      {/* ================= ADD / EDIT MODAL ================= */}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  {editingItem ? 'Edit Testimonial' : 'Add New Testimonial'}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Add and manage client feedback.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  resetForm()
                }}
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-6 space-y-4">
              {/* Client Profile Photo Upload */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-900">
                  Client Profile Photo
                </label>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <img
                    src={avatarPreview || getFallbackAvatar(name)}
                    alt="Client Preview"
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm"
                  />

                  <div className="min-w-0 flex-1">
                    <label
                      style={darkTextFieldStyle}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 transition hover:border-red-400 hover:bg-red-50/40"
                    >
                      <Upload size={15} className="text-[#c90018]" />
                      <span>
                        {avatarFile ? avatarFile.name : 'Upload Client Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                    </label>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      JPG, PNG, WEBP supported. Optional (auto avatar if skipped).
                    </p>
                  </div>
                </div>
              </div>

              {/* Name */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-900">
                  Client Name *
                </label>

                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Sharma"
                  value={name}
                  style={darkTextFieldStyle}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                />
              </div>

              {/* Role */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-900">
                  Role / Company
                </label>

                <input
                  type="text"
                  placeholder="e.g. CEO, ABC Enterprises"
                  value={role}
                  style={darkTextFieldStyle}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                />
              </div>

              {/* Rating */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-900">
                  Rating
                </label>

                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((number) => (
                    <button
                      type="button"
                      key={number}
                      onClick={() => setRating(number)}
                      className="transition hover:scale-110"
                    >
                      <Star
                        size={26}
                        fill={number <= rating ? '#f59e0b' : 'transparent'}
                        className={
                          number <= rating ? 'text-amber-500' : 'text-slate-300'
                        }
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Status + Featured */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-900">
                    Status
                  </label>

                  <select
                    value={status}
                    style={darkTextFieldStyle}
                    onChange={(e) => setStatus(e.target.value as TestimonialStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none focus:border-red-500"
                  >
                    <option value="Active" style={darkTextFieldStyle}>
                      Active
                    </option>
                    <option value="Pending" style={darkTextFieldStyle}>
                      Pending
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-900">
                    Display Type
                  </label>

                  <button
                    type="button"
                    onClick={() => setFeatured(!featured)}
                    style={
                      featured
                        ? {
                            backgroundColor: '#eff6ff',
                            color: '#1d4ed8',
                            WebkitTextFillColor: '#1d4ed8',
                          }
                        : darkTextFieldStyle
                    }
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-bold transition ${
                      featured
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  >
                    <span>
                      {featured ? 'Featured Testimonial' : 'Normal Testimonial'}
                    </span>

                    <Star size={17} fill={featured ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>

              {/* Review */}
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-900">
                  Client Review *
                </label>

                <textarea
                  required
                  rows={5}
                  placeholder="Write client feedback..."
                  value={content}
                  style={darkTextFieldStyle}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false)
                    resetForm()
                  }}
                  className="rounded-xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#c90018] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-200 transition hover:bg-[#a80014] disabled:opacity-60"
                >
                  <Plus size={17} />

                  {saving
                    ? 'Saving...'
                    : editingItem
                      ? 'Update Testimonial'
                      : 'Save Testimonial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

/* =====================================================
   STAT CARD
===================================================== */

function StatCard({
  title,
  value,
  change,
  icon,
  iconClass,
}: {
  title: string
  value: number
  change: string
  icon: React.ReactNode
  iconClass: string
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-4">
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-full ${iconClass}`}
        >
          {icon}
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-500">{title}</p>

          <div className="mt-1 flex items-center gap-3">
            <h3 className="text-2xl font-black text-slate-900">{value}</h3>

            <span className="text-[10px] font-bold text-green-600">
              ↑ {change}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* =====================================================
   FILTER TAB
===================================================== */

function TabButton({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-4 py-2.5 text-[11px] font-bold transition ${
        active
          ? 'bg-[#c90018] text-white shadow-md'
          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  )
}