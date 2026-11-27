'use client'

import {
  ChangeEvent,
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useSearchParams } from 'next/navigation'
import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Code2,
  Edit3,
  Eye,
  EyeOff,
  Filter,
  Globe,
  Grid2X2,
  Laptop,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type ServiceStatus = 'Active' | 'Hidden'

type Service = {
  id: number
  title: string
  category: string
  status: ServiceStatus
  desc: string
  date: string
  views: string
  image: string
}

type ServiceRow = {
  id: number
  title: string
  category: string | null
  status: ServiceStatus | null
  description: string | null
  image_url: string | null
  views: number | null
  display_date: string | null
  created_at: string
}

const defaultServiceImage = '/images/service-default.jpg'

const categories = [
  'All Categories',
  'Development',
  'Software',
  'Business',
  'Education',
  'Events',
  'Automation',
]

const darkInputStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  color: '#0f172a',
  caretColor: '#0f172a',
  WebkitTextFillColor: '#0f172a',
}

function slugifyTitle(title: string) {
  return (
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || `service-${Date.now()}`
  )
}

function formatViewsLabel(views: number | null | undefined) {
  const count = Number(views) || 0
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K Views`
  }
  return `${count} Views`
}

function formatDateLabel(
  displayDate: string | null | undefined,
  createdAt: string
) {
  if (displayDate && displayDate.trim()) return displayDate.trim()
  const parsed = new Date(createdAt)
  if (Number.isNaN(parsed.getTime())) return 'Today'
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

function getSafeServiceImage(url?: string | null): string {
  const clean = (url || '').trim()
  if (!clean) return defaultServiceImage
  const lower = clean.toLowerCase()
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:image/')
  ) {
    return defaultServiceImage
  }
  return clean
}

function mapRowToService(row: ServiceRow): Service {
  return {
    id: row.id,
    title: row.title,
    category: row.category || 'Development',
    status: row.status === 'Hidden' ? 'Hidden' : 'Active',
    desc: row.description || '',
    date: formatDateLabel(row.display_date, row.created_at),
    views: formatViewsLabel(row.views),
    image: getSafeServiceImage(row.image_url),
  }
}

function ServicesPageContent() {
  const supabase = useMemo(() => createClient(), [])
  const searchParams = useSearchParams()

  const queryService = (searchParams.get('service') || '').trim()
  const querySlug = (searchParams.get('slug') || '').trim()

  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'All' | ServiceStatus>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All Categories')

  const [isOpen, setIsOpen] = useState(false)

  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('Development')
  const [newDesc, setNewDesc] = useState('')
  const [newImage, setNewImage] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')

  const [editingService, setEditingService] = useState<Service | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const initialFilter =
      queryService || (querySlug ? querySlug.replace(/-/g, ' ') : '')
    if (initialFilter) {
      setSearchQuery(initialFilter)
    }
  }, [queryService, querySlug])

  useEffect(() => {
    return () => {
      if (imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview)
      }
    }
  }, [imagePreview])

  const fetchServices = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setErrorMsg(error.message)
      setServices([])
      setLoading(false)
      return
    }

    setServices(((data as ServiceRow[]) || []).map(mapRowToService))
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    void fetchServices()
  }, [fetchServices])

  const stats = useMemo(() => {
    const total = services.length
    const active = services.filter((service) => service.status === 'Active').length
    const hidden = services.filter((service) => service.status === 'Hidden').length

    return {
      total,
      active,
      visible: active,
      hidden,
    }
  }, [services])

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      const matchesTab = activeTab === 'All' || service.status === activeTab

      const q = searchQuery.trim().toLowerCase()
      const slugMatch = slugifyTitle(service.title).includes(
        slugifyTitle(searchQuery)
      )
      const matchesSearch =
        !q ||
        service.title.toLowerCase().includes(q) ||
        service.desc.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q) ||
        slugMatch

      const matchesCategory =
        categoryFilter === 'All Categories' ||
        service.category === categoryFilter

      return matchesTab && matchesSearch && matchesCategory
    })
  }, [services, activeTab, searchQuery, categoryFilter])

  const resetForm = () => {
    if (imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview)
    }
    setNewTitle('')
    setNewCategory('Development')
    setNewDesc('')
    setNewImage('')
    setImageFile(null)
    setImagePreview('')
    setEditingService(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const openAddModal = () => {
    resetForm()
    setErrorMsg(null)
    setIsOpen(true)
  }

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WebP).')
      return
    }

    if (imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview)
    }

    setErrorMsg(null)
    setImageFile(file)
    const objectUrl = URL.createObjectURL(file)
    setImagePreview(objectUrl)
  }

  const resolveServiceImageUrl = async (): Promise<string> => {
    if (!imageFile) {
      return getSafeServiceImage(newImage || editingService?.image)
    }

    const ext = imageFile.name.split('.').pop() || 'jpg'
    const filePath = `services/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('service-images')
      .upload(filePath, imageFile, { upsert: false })

    if (!uploadError) {
      const { data } = supabase.storage
        .from('service-images')
        .getPublicUrl(filePath)
      if (data.publicUrl) return data.publicUrl
    }

    return getSafeServiceImage(newImage || editingService?.image)
  }

  const handleAddOrUpdate = async (e: FormEvent) => {
    e.preventDefault()

    const cleanTitle = newTitle.trim()
    const cleanDesc =
      newDesc.trim() || 'Professional service for your business.'

    if (!cleanTitle) return

    setSaving(true)
    setErrorMsg(null)

    try {
      const finalImageUrl = await resolveServiceImageUrl()
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      })

      if (editingService) {
        const { data, error } = await supabase
          .from('services')
          .update({
            title: cleanTitle,
            category: newCategory,
            description: cleanDesc,
            image_url: finalImageUrl,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingService.id)
          .select()
          .single()

        if (error) {
          setErrorMsg(error.message)
          setSaving(false)
          return
        }

        const updated = mapRowToService(data as ServiceRow)
        setServices((prev) =>
          prev.map((service) =>
            service.id === editingService.id ? updated : service
          )
        )
      } else {
        const { data, error } = await supabase
          .from('services')
          .insert({
            title: cleanTitle,
            slug: `${slugifyTitle(cleanTitle)}-${Date.now().toString().slice(-4)}`,
            category: newCategory,
            status: 'Active',
            description: cleanDesc,
            image_url: finalImageUrl,
            views: 0,
            display_date: todayLabel,
          })
          .select()
          .single()

        if (error) {
          setErrorMsg(error.message)
          setSaving(false)
          return
        }

        const created = mapRowToService(data as ServiceRow)
        setServices((prev) => [created, ...prev])
      }

      setIsOpen(false)
      resetForm()
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save service.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this service?'
    )
    if (!confirmed) return

    setErrorMsg(null)
    const { error } = await supabase.from('services').delete().eq('id', id)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setServices((prev) => prev.filter((service) => service.id !== id))
  }

  const handleEdit = (service: Service) => {
    setErrorMsg(null)
    setEditingService(service)
    setNewTitle(service.title)
    setNewCategory(service.category)
    setNewDesc(service.desc)
    setNewImage(service.image)
    setImageFile(null)
    setImagePreview(service.image)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    setIsOpen(true)
  }

  const toggleStatus = async (id: number) => {
    const target = services.find((service) => service.id === id)
    if (!target) return

    const nextStatus: ServiceStatus =
      target.status === 'Active' ? 'Hidden' : 'Active'

    setErrorMsg(null)
    setServices((prev) =>
      prev.map((service) =>
        service.id === id ? { ...service, status: nextStatus } : service
      )
    )

    const { error } = await supabase
      .from('services')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id)

    if (error) {
      setErrorMsg(error.message)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f8fc] p-3 text-slate-900 sm:p-5 lg:p-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#650008] via-[#ad0016] to-[#670008] px-6 py-5 text-white shadow-sm sm:px-8 sm:py-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_65%_40%,rgba(255,255,255,0.16),transparent_30%)]" />
        <div className="absolute left-[35%] top-0 h-full w-32 rotate-12 bg-white/10 blur-sm" />

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            Our <span className="text-yellow-400">Services</span>
          </h1>

          <p className="mt-2 text-sm font-medium text-white/90">
            Manage and showcase your services that you offer to clients.
          </p>

          <button
            type="button"
            onClick={openAddModal}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-xs font-black text-slate-900 shadow-lg transition hover:bg-yellow-300"
          >
            <Plus size={15} />
            Add New Service
            <span>→</span>
          </button>
        </div>

        <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 items-center gap-6 lg:flex">
          <div className="relative">
            <div className="flex h-28 w-44 items-center justify-center rounded-xl border border-white/20 bg-slate-900/80 shadow-2xl backdrop-blur">
              <Laptop size={65} className="text-yellow-400" />
            </div>

            <div className="absolute -right-4 -top-3 rounded-lg bg-purple-600 p-2 text-white shadow-lg">
              <Settings size={18} />
            </div>

            <div className="absolute -bottom-3 -right-5 rounded-lg bg-red-600 p-2 text-white shadow-lg">
              <Code2 size={17} />
            </div>
          </div>

          <div className="text-right">
            <p className="font-serif text-2xl font-bold italic leading-tight">
              Delivering
              <br />
              Digital Excellence
            </p>

            <div className="ml-auto mt-3 h-1 w-36 rounded-full bg-yellow-400" />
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

      <section className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Services"
          value={stats.total}
          change="+1"
          icon={<Grid2X2 size={25} />}
          iconClass="bg-red-100 text-red-600"
        />

        <StatCard
          title="Active Services"
          value={stats.active}
          change="+1"
          icon={<Check size={27} />}
          iconClass="bg-purple-100 text-purple-600"
        />

        <StatCard
          title="Visible on Website"
          value={stats.visible}
          change="+0"
          icon={<Eye size={26} />}
          iconClass="bg-green-100 text-green-600"
        />

        <StatCard
          title="Hidden Services"
          value={stats.hidden}
          change="+0"
          icon={<EyeOff size={25} />}
          iconClass="bg-blue-100 text-blue-600"
        />
      </section>

      <section className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterTab
            active={activeTab === 'All'}
            onClick={() => setActiveTab('All')}
            label={`All Services (${stats.total})`}
          />

          <FilterTab
            active={activeTab === 'Active'}
            onClick={() => setActiveTab('Active')}
            label={`Active (${stats.active})`}
          />

          <FilterTab
            active={activeTab === 'Hidden'}
            onClick={() => setActiveTab('Hidden')}
            label={`Hidden (${stats.hidden})`}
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
              placeholder="Search services..."
              value={searchQuery}
              style={darkInputStyle}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 sm:w-56"
            />
          </div>

          <div className="relative">
            <select
              value={categoryFilter}
              style={darkInputStyle}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-xs font-semibold text-slate-700 outline-none"
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-red-600"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('All')
              setSearchQuery('')
              setCategoryFilter('All Categories')
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#bd0017] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#a30014]"
          >
            <Filter size={14} />
            Reset
          </button>
        </div>
      </section>

      <section className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white py-16 text-center text-xs font-semibold text-slate-500">
            Loading services...
          </div>
        ) : (
          filteredServices.map((service) => (
            <article
              key={service.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex gap-3">
                <div className="h-[110px] w-[92px] shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:w-[100px]">
                  <img
                    src={service.image}
                    alt={service.title}
                    onError={(e) => {
                      const target = e.currentTarget
                      if (target.src !== defaultServiceImage) {
                        target.src = defaultServiceImage
                      } else {
                        target.style.display = 'none'
                      }
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-1 text-sm font-black text-slate-900">
                      {service.title}
                    </h3>

                    <button
                      type="button"
                      onClick={() => toggleStatus(service.id)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        service.status === 'Active'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {service.status}
                    </button>
                  </div>

                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">
                    {service.desc}
                  </p>

                  <div className="mt-2">
                    <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-1 text-[9px] font-bold text-red-600">
                      ⌁ {service.category}
                    </span>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex items-center gap-3 text-[9px] font-semibold text-slate-500">
                      <span className="flex items-center gap-1">
                        <Eye size={11} />
                        {service.views}
                      </span>

                      <span className="flex items-center gap-1">
                        <CalendarDays size={11} />
                        {service.date}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(service)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-blue-600 transition hover:bg-blue-100"
                      >
                        <Edit3 size={11} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(service.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[10px] font-bold text-red-600 transition hover:bg-red-100"
                      >
                        <Trash2 size={11} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))
        )}

        {!loading && filteredServices.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-sm font-semibold text-slate-400">
              No services found.
            </p>
          </div>
        )}
      </section>

      <section className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-[1.05fr_1.2fr]">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <BarChart3 size={18} className="text-red-600" />
              Service Statistics
            </h2>

            <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Active
              </span>

              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Hidden
              </span>
            </div>
          </div>

          <div className="relative mt-6 h-[130px] border-b border-l border-slate-200">
            <div className="absolute left-0 top-[20%] h-px w-full bg-slate-100" />
            <div className="absolute left-0 top-[50%] h-px w-full bg-slate-100" />
            <div className="absolute bottom-[0%] left-0 h-px w-full bg-slate-100" />

            <svg
              viewBox="0 0 600 150"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
            >
              <defs>
                <linearGradient
                  id="serviceGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                </linearGradient>
              </defs>

              <path
                d="M0,95 C70,75 110,55 150,58 C210,58 230,42 300,45 C360,42 400,60 450,55 C500,50 540,25 600,35 L600,150 L0,150 Z"
                fill="url(#serviceGradient)"
              />

              <path
                d="M0,95 C70,75 110,55 150,58 C210,58 230,42 300,45 C360,42 400,60 450,55 C500,50 540,25 600,35"
                fill="none"
                stroke="#e11d2e"
                strokeWidth="3"
              />

              {[0, 150, 300, 450, 600].map((x, index) => {
                const points = [95, 58, 45, 55, 35]

                return (
                  <circle
                    key={x}
                    cx={x}
                    cy={points[index]}
                    r="5"
                    fill="#e11d2e"
                    stroke="white"
                    strokeWidth="3"
                  />
                )
              })}
            </svg>
          </div>

          <div className="mt-3 flex justify-between px-1 text-[10px] font-bold text-slate-500">
            <span>Jul</span>
            <span>Aug</span>
            <span>Sep</span>
            <span>Oct</span>
            <span>Nov</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
            <span className="text-red-600">⚡</span>
            Quick Actions
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <QuickAction
              icon={<Plus size={22} />}
              title="Add New"
              subtitle="Service"
              className="bg-red-50 text-red-600"
              onClick={openAddModal}
            />

            <QuickAction
              icon={<Grid2X2 size={22} />}
              title="Manage"
              subtitle="Categories"
              className="bg-purple-50 text-purple-600"
            />

            <QuickAction
              icon={<Globe size={22} />}
              title="View Website"
              subtitle="Services"
              className="bg-green-50 text-green-600"
            />

            <QuickAction
              icon={<Settings size={22} />}
              title="SEO Settings"
              subtitle=""
              className="bg-blue-50 text-blue-600"
            />
          </div>
        </div>
      </section>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-sm">
          <div
            style={darkInputStyle}
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
          >
            {/* Fixed Modal Header */}
            <div className="flex shrink-0 items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {editingService ? 'Edit Service' : 'Add New Service'}
                </h2>

                <p className="mt-0.5 text-xs text-slate-500">
                  {editingService
                    ? 'Update your service information.'
                    : 'Create a new service for your website.'}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setIsOpen(false)
                  resetForm()
                }}
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form
              onSubmit={handleAddOrUpdate}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4 sm:px-6">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Service Image
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ backgroundColor: '#f8fafc', color: '#0f172a' }}
                    className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-3 text-center transition hover:border-red-500 hover:bg-red-50/40"
                  >
                    {imagePreview ? (
                      <>
                        <img
                          src={imagePreview}
                          alt="Service preview"
                          className="mb-2 h-24 w-full rounded-lg object-cover"
                        />
                        <span className="text-xs font-bold text-red-700">
                          Click to change service image
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload size={20} className="text-red-600" />
                        <span className="mt-1.5 text-xs font-bold text-slate-800">
                          Click to upload service image
                        </span>
                        <span className="mt-0.5 text-[11px] text-slate-500">
                          JPG, PNG, or WebP supported
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Service Title *
                  </label>

                  <input
                    type="text"
                    required
                    placeholder="Enter service title"
                    value={newTitle}
                    style={darkInputStyle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Category *
                  </label>

                  <select
                    value={newCategory}
                    style={darkInputStyle}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-red-500"
                  >
                    {categories
                      .filter((category) => category !== 'All Categories')
                      .map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    placeholder="Write a short description..."
                    value={newDesc}
                    style={darkInputStyle}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                  />
                </div>
              </div>

              {/* Sticky Footer Actions */}
              <div className="flex shrink-0 justify-end gap-3 border-t border-slate-100 bg-white px-5 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false)
                    resetForm()
                  }}
                  className="rounded-xl bg-slate-100 px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#bd0017] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#9f0014] disabled:opacity-60"
                >
                  <Plus size={15} />
                  {saving
                    ? 'Saving...'
                    : editingService
                      ? 'Update Service'
                      : 'Save Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminServicesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f7f8fc] p-6 text-xs font-semibold text-slate-500">
          Loading services...
        </div>
      }
    >
      <ServicesPageContent />
    </Suspense>
  )
}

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
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${iconClass}`}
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

function FilterTab({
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
          ? 'bg-[#bd0017] text-white shadow-md'
          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  )
}

function QuickAction({
  icon,
  title,
  subtitle,
  className,
  onClick,
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
  className: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[95px] flex-col items-center justify-center rounded-xl p-3 text-center transition hover:scale-[1.02] ${className}`}
    >
      {icon}

      <span className="mt-2 text-xs font-black">{title}</span>

      {subtitle && (
        <span className="text-[10px] font-semibold opacity-80">
          {subtitle}
        </span>
      )}
    </button>
  )
}
