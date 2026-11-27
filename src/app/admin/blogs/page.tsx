'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Eye,
  FileEdit,
  Filter,
  FolderOpen,
  ImagePlus,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type BlogStatus = 'Published' | 'Draft' | 'Scheduled'

type BlogSection = {
  heading: string
  content: string
  images?: string[]
}

type EditableSection = {
  heading: string
  content: string
  existingImages: string[]
  newFiles: File[]
  newPreviews: string[]
}

type Blog = {
  id: number
  title: string
  description: string
  date: string
  views: number
  comments: number
  status: BlogStatus
  published: boolean
  category: string
  author: string
  image: string
  galleryImages: string[]
  sections: BlogSection[]
}

type BlogRow = {
  id: number
  title: string
  description: string
  category: string
  author: string
  status: BlogStatus
  published: boolean
  image_url: string
  gallery_images?: string[] | null
  sections?: BlogSection[] | null
  views: number
  comments_count: number
  created_at: string
}

const categories = [
  'All Categories',
  'Web Development',
  'Technology',
  'Business',
  'Software',
  'ERP Solutions',
  'SEO & Marketing',
]

const darkTextFieldStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  color: '#0f172a',
  caretColor: '#0f172a',
  WebkitTextFillColor: '#0f172a',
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

function mapRowToBlog(row: BlogRow): Blog {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category || 'Web Development',
    author: row.author || 'Admin',
    status: row.status,
    published: row.published,
    image: row.image_url || '',
    galleryImages: Array.isArray(row.gallery_images) ? row.gallery_images : [],
    sections: Array.isArray(row.sections) ? row.sections : [],
    views: row.views ?? 0,
    comments: row.comments_count ?? 0,
    date: formatDate(row.created_at),
  }
}

export default function AdminBlogsPage() {
  const supabase = useMemo(() => createClient(), [])

  const [blogs, setBlogs] = useState<Blog[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'All' | BlogStatus>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All Categories')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 6

  const [isOpen, setIsOpen] = useState(false)
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null)

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Web Development')
  const [author, setAuthor] = useState('')
  const [status, setStatus] = useState<BlogStatus>('Draft')
  const [description, setDescription] = useState('')

  // Featured cover image
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>('')

  // Subheadings + content + per-section images
  const [sections, setSections] = useState<EditableSection[]>([])

  const fetchBlogs = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)

    const { data, error } = await supabase
      .from('blogs')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setErrorMsg(error.message)
      setBlogs([])
      setLoading(false)
      return
    }

    setBlogs(((data as BlogRow[]) || []).map(mapRowToBlog))
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchBlogs()
  }, [fetchBlogs])

  const stats = useMemo(() => {
    const total = blogs.length
    const published = blogs.filter((b) => b.status === 'Published').length
    const draft = blogs.filter((b) => b.status === 'Draft').length
    const scheduled = blogs.filter((b) => b.status === 'Scheduled').length

    return { total, published, draft, scheduled }
  }, [blogs])

  const filteredBlogs = useMemo(() => {
    return blogs.filter((blog) => {
      const matchesTab = activeTab === 'All' || blog.status === activeTab
      const q = searchQuery.toLowerCase().trim()
      const matchesSearch =
        !q ||
        blog.title.toLowerCase().includes(q) ||
        blog.description.toLowerCase().includes(q) ||
        blog.author.toLowerCase().includes(q)

      const matchesCategory =
        categoryFilter === 'All Categories' || blog.category === categoryFilter

      return matchesTab && matchesSearch && matchesCategory
    })
  }, [blogs, activeTab, searchQuery, categoryFilter])

  const totalPages = Math.max(1, Math.ceil(filteredBlogs.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedBlogs = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredBlogs.slice(start, start + pageSize)
  }, [filteredBlogs, safePage])

  const resetForm = () => {
    setTitle('')
    setCategory('Web Development')
    setAuthor('')
    setStatus('Draft')
    setDescription('')
    setImageFile(null)
    setImagePreview('')
    setSections([])
    setEditingBlog(null)
  }

  const openAddModal = () => {
    resetForm()
    setIsOpen(true)
  }

  const openEditModal = (blog: Blog) => {
    setEditingBlog(blog)
    setTitle(blog.title)
    setCategory(blog.category)
    setAuthor(blog.author)
    setStatus(blog.status)
    setDescription(blog.description)
    setImageFile(null)
    setImagePreview(blog.image)

    const mappedSections: EditableSection[] = (blog.sections || []).map(
      (sec, idx) => {
        const secImages = Array.isArray(sec.images) ? sec.images : []
        // Fallback: agar purane blog mein galleryImages thi aur section images khali hain
        const fallbackImgs =
          secImages.length === 0 &&
          idx === 0 &&
          (blog.sections || []).every((s) => !s.images || s.images.length === 0)
            ? blog.galleryImages || []
            : secImages

        return {
          heading: sec.heading || '',
          content: sec.content || '',
          existingImages: fallbackImgs,
          newFiles: [],
          newPreviews: [],
        }
      }
    )

    setSections(mappedSections)
    setIsOpen(true)
  }

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : '')
      }
      reader.readAsDataURL(file)
    })

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    const dataUrl = await readFileAsDataUrl(file)
    setImagePreview(dataUrl)
  }

  const addSection = () => {
    setSections((prev) => [
      ...prev,
      {
        heading: '',
        content: '',
        existingImages: [],
        newFiles: [],
        newPreviews: [],
      },
    ])
  }

  const updateSectionField = (
    index: number,
    field: 'heading' | 'content',
    value: string
  ) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === index ? { ...sec, [field]: value } : sec))
    )
  }

  const handleSectionImagesChange = async (
    sectionIndex: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const previews = await Promise.all(files.map((f) => readFileAsDataUrl(f)))

    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === sectionIndex
          ? {
              ...sec,
              newFiles: [...sec.newFiles, ...files],
              newPreviews: [...sec.newPreviews, ...previews],
            }
          : sec
      )
    )
    e.target.value = ''
  }

  const removeSectionExistingImage = (sectionIndex: number, imgIndex: number) => {
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === sectionIndex
          ? {
              ...sec,
              existingImages: sec.existingImages.filter((_, i) => i !== imgIndex),
            }
          : sec
      )
    )
  }

  const removeSectionNewImage = (sectionIndex: number, imgIndex: number) => {
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === sectionIndex
          ? {
              ...sec,
              newFiles: sec.newFiles.filter((_, i) => i !== imgIndex),
              newPreviews: sec.newPreviews.filter((_, i) => i !== imgIndex),
            }
          : sec
      )
    )
  }

  const removeSection = (index: number) => {
    setSections((prev) => prev.filter((_, idx) => idx !== index))
  }

  const uploadSingleImage = async (
    file: File,
    fallbackDataUrl: string
  ): Promise<string> => {
    const fileExt = file.name.split('.').pop() || 'jpg'
    const filePath = `posts/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`

    const { error: uploadError } = await supabase.storage
      .from('blog-images')
      .upload(filePath, file, { upsert: false })

    if (!uploadError) {
      const { data } = supabase.storage.from('blog-images').getPublicUrl(filePath)
      if (data.publicUrl) return data.publicUrl
    }

    return fallbackDataUrl
  }

  const handleAddOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim()) return

    setSaving(true)
    setErrorMsg(null)

    try {
      const finalCoverUrl = imageFile
        ? await uploadSingleImage(imageFile, imagePreview)
        : editingBlog?.image || ''

      const finalSections: BlogSection[] = []
      const allSectionImages: string[] = []

      for (const sec of sections) {
        const uploadedNewUrls = await Promise.all(
          sec.newFiles.map((file, i) =>
            uploadSingleImage(file, sec.newPreviews[i] || '')
          )
        )

        const combinedSecImages = [
          ...sec.existingImages,
          ...uploadedNewUrls.filter(Boolean),
        ]

        const cleanHeading = sec.heading.trim()
        const cleanContent = sec.content.trim()

        if (cleanHeading || cleanContent || combinedSecImages.length > 0) {
          finalSections.push({
            heading: cleanHeading,
            content: cleanContent,
            images: combinedSecImages,
          })
          allSectionImages.push(...combinedSecImages)
        }
      }

      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        author: author.trim() || 'Admin',
        status,
        published: status === 'Published',
        image_url: finalCoverUrl,
        gallery_images: allSectionImages,
        sections: finalSections,
        updated_at: new Date().toISOString(),
      }

      if (editingBlog) {
        const { data, error } = await supabase
          .from('blogs')
          .update(payload)
          .eq('id', editingBlog.id)
          .select()
          .single()

        if (error) throw new Error(error.message)

        const updated = mapRowToBlog(data as BlogRow)
        setBlogs((prev) =>
          prev.map((item) => (item.id === editingBlog.id ? updated : item))
        )
      } else {
        const { data, error } = await supabase
          .from('blogs')
          .insert({
            ...payload,
            views: 0,
            comments_count: 0,
          })
          .select()
          .single()

        if (error) throw new Error(error.message)

        const created = mapRowToBlog(data as BlogRow)
        setBlogs((prev) => [created, ...prev])
      }

      setIsOpen(false)
      resetForm()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save blog')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    setErrorMsg(null)
    const { error } = await supabase.from('blogs').delete().eq('id', id)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setBlogs((prev) => prev.filter((blog) => blog.id !== id))
  }

  const togglePublish = async (blog: Blog) => {
    const nextPublished = !blog.published
    const nextStatus: BlogStatus = nextPublished ? 'Published' : 'Draft'

    setErrorMsg(null)
    const { data, error } = await supabase
      .from('blogs')
      .update({
        published: nextPublished,
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', blog.id)
      .select()
      .single()

    if (error) {
      setErrorMsg(error.message)
      return
    }

    const updated = mapRowToBlog(data as BlogRow)
    setBlogs((prev) => prev.map((item) => (item.id === blog.id ? updated : item)))
  }

  const statusBadge = (blogStatus: BlogStatus) => {
    if (blogStatus === 'Published') return 'bg-green-100 text-green-700'
    if (blogStatus === 'Draft') return 'bg-amber-100 text-amber-700'
    return 'bg-blue-100 text-blue-700'
  }

  return (
    <div
      style={{ color: '#0f172a' }}
      className="min-h-screen bg-[#f7f8fc] p-3 text-slate-900 sm:p-5 lg:p-6"
    >
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#5e0008] via-[#a60015] to-[#680009] px-6 py-5 text-white shadow-sm sm:px-8 sm:py-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_60%_35%,rgba(255,255,255,0.16),transparent_30%)]" />

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            Blog <span className="text-yellow-400">Management</span>
          </h1>

          <p className="mt-2 text-sm font-medium text-white/90">
            Create, edit, and publish your own blog posts.
          </p>

          <button
            type="button"
            onClick={openAddModal}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-xs font-black text-slate-900 shadow-lg transition hover:bg-yellow-300"
          >
            <Plus size={16} />
            Create New Blog Post
          </button>
        </div>

        <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 items-center gap-6 lg:flex">
          <div className="text-right">
            <p className="font-serif text-2xl font-bold italic leading-tight text-white">
              Write Inspire
              <br />
              Engage
            </p>
            <div className="ml-auto mt-3 h-1 w-32 rounded-full bg-yellow-400" />
          </div>

          <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur">
            <BookOpen size={46} className="text-yellow-300" />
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
          title="Total Blog Posts"
          value={stats.total}
          icon={<FolderOpen size={25} />}
          iconClass="bg-red-100 text-red-600"
        />
        <StatCard
          title="Published Posts"
          value={stats.published}
          icon={<CheckCircle2 size={26} />}
          iconClass="bg-green-100 text-green-600"
        />
        <StatCard
          title="Draft Posts"
          value={stats.draft}
          icon={<FileEdit size={25} />}
          iconClass="bg-amber-100 text-amber-600"
        />
        <StatCard
          title="Scheduled Posts"
          value={stats.scheduled}
          icon={<Clock size={25} />}
          iconClass="bg-blue-100 text-blue-600"
        />
      </section>

      <section className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterTab
            active={activeTab === 'All'}
            onClick={() => {
              setActiveTab('All')
              setCurrentPage(1)
            }}
            label={`All Posts (${stats.total})`}
          />
          <FilterTab
            active={activeTab === 'Published'}
            onClick={() => {
              setActiveTab('Published')
              setCurrentPage(1)
            }}
            label={`Published (${stats.published})`}
          />
          <FilterTab
            active={activeTab === 'Draft'}
            onClick={() => {
              setActiveTab('Draft')
              setCurrentPage(1)
            }}
            label={`Drafts (${stats.draft})`}
          />
          <FilterTab
            active={activeTab === 'Scheduled'}
            onClick={() => {
              setActiveTab('Scheduled')
              setCurrentPage(1)
            }}
            label={`Scheduled (${stats.scheduled})`}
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
              placeholder="Search blog posts..."
              value={searchQuery}
              style={darkTextFieldStyle}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1)
              }}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 sm:w-52"
            />
          </div>

          <div className="relative">
            <select
              value={categoryFilter}
              style={darkTextFieldStyle}
              onChange={(e) => {
                setCategoryFilter(e.target.value)
                setCurrentPage(1)
              }}
              className="appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-xs font-semibold text-slate-900 outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat} style={darkTextFieldStyle}>
                  {cat}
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
              setCurrentPage(1)
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#b90016] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#9b0012]"
          >
            <Filter size={14} />
            Reset
          </button>
        </div>
      </section>

      <section className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white py-16 text-center text-xs font-semibold text-slate-500">
            Loading your blogs...
          </div>
        ) : (
          paginatedBlogs.map((blog) => {
            const sectionPhotosCount = (blog.sections || []).reduce(
              (acc, s) => acc + (Array.isArray(s.images) ? s.images.length : 0),
              0
            )
            const totalPhotos =
              sectionPhotosCount +
              (blog.image ? 1 : 0) +
              (sectionPhotosCount === 0 ? (blog.galleryImages || []).length : 0)

            return (
              <article
                key={blog.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                  {blog.image ? (
                    <img
                      src={blog.image}
                      alt={blog.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-400">
                      <BookOpen size={28} />
                      <span className="text-[11px] font-medium">No cover image</span>
                    </div>
                  )}

                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${statusBadge(
                      blog.status
                    )}`}
                  >
                    {blog.status}
                  </span>

                  <span className="absolute right-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
                    {blog.category}
                  </span>

                  {(blog.sections.length > 0 || totalPhotos > 0) && (
                    <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {blog.sections.length} Subheadings • {totalPhotos} Photos
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-1 flex-col">
                  <h3 className="line-clamp-1 text-sm font-black text-slate-900">
                    {blog.title}
                  </h3>

                  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-600">
                    {blog.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10px] font-semibold text-slate-500">
                    <span>By {blog.author}</span>

                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Eye size={12} />
                        {blog.views}
                      </span>

                      <span className="flex items-center gap-1">
                        <MessageSquare size={12} />
                        {blog.comments}
                      </span>

                      <span className="flex items-center gap-1">
                        <Calendar size={12} />
                        {blog.date}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={() => togglePublish(blog)}
                      className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition ${
                        blog.published
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {blog.published ? 'Published' : 'Mark Published'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(blog)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-blue-600 transition hover:bg-blue-100"
                      >
                        <Edit3 size={12} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(blog.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[10px] font-bold text-red-600 transition hover:bg-red-100"
                      >
                        <Trash2 size={12} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            )
          })
        )}

        {!loading && paginatedBlogs.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-sm font-semibold text-slate-500">
              No blog posts yet. Create your first post.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-3 rounded-lg bg-[#b90016] px-4 py-2 text-xs font-bold text-white"
            >
              Create Blog Post
            </button>
          </div>
        )}
      </section>

      <section className="mt-4 flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs sm:flex-row">
        <div className="flex items-center gap-2 text-slate-500">
          <BarChart3 size={15} className="text-[#b90016]" />
          <span>
            Showing <strong>{paginatedBlogs.length}</strong> of{' '}
            <strong>{filteredBlogs.length}</strong> posts
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
            <button
              type="button"
              key={page}
              onClick={() => setCurrentPage(page)}
              className={`h-8 w-8 rounded-lg text-xs font-bold transition ${
                safePage === page
                  ? 'bg-[#b90016] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {page}
            </button>
          ))}
        </div>
      </section>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {editingBlog ? 'Edit Blog Post' : 'Create New Blog'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingBlog
                    ? 'Update your blog post, subheadings, and section images.'
                    : 'Write and publish content with subheadings and images inside each heading.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  resetForm()
                }}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddOrUpdate} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-900">
                  Blog Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter blog title"
                  value={title}
                  style={darkTextFieldStyle}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-900">
                  Author Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter author name"
                  value={author}
                  style={darkTextFieldStyle}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-900">
                    Category
                  </label>
                  <select
                    value={category}
                    style={darkTextFieldStyle}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-red-500"
                  >
                    {categories
                      .filter((c) => c !== 'All Categories')
                      .map((c) => (
                        <option key={c} value={c} style={darkTextFieldStyle}>
                          {c}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-900">
                    Blog Status
                  </label>
                  <select
                    value={status}
                    style={darkTextFieldStyle}
                    onChange={(e) => setStatus(e.target.value as BlogStatus)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-red-500"
                  >
                    <option value="Draft" style={darkTextFieldStyle}>
                      Draft
                    </option>
                    <option value="Published" style={darkTextFieldStyle}>
                      Published
                    </option>
                    <option value="Scheduled" style={darkTextFieldStyle}>
                      Scheduled
                    </option>
                  </select>
                </div>
              </div>

              {/* COVER IMAGE */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-900">
                  Featured Cover Image (Optional)
                </label>

                <label className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center transition hover:border-red-400 hover:bg-red-50/40">
                  <Upload size={20} className="text-[#b90016]" />
                  <span className="text-xs font-bold text-slate-800">
                    {imageFile
                      ? `Selected: ${imageFile.name}`
                      : 'Click here to upload cover image'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    PNG, JPG, WEBP supported
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {imagePreview && (
                  <img
                    src={imagePreview}
                    alt="Cover Preview"
                    className="mt-2.5 h-32 w-full rounded-xl object-cover"
                  />
                )}
              </div>

              {/* MAIN INTRODUCTION / SUMMARY */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-900">
                  Introduction / Main Content *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Write your main blog introduction or content..."
                  value={description}
                  style={darkTextFieldStyle}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
                />
              </div>

              {/* SUBHEADINGS, CONTENT & PER-SUBHEADING IMAGES BUILDER */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black text-slate-900">
                      Subheadings, Content &amp; Images (Optional)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Add a subheading, write its content, and select images specifically for that subheading.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={addSection}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#b90016] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#990012]"
                  >
                    <Plus size={14} />
                    Add Subheading
                  </button>
                </div>

                {sections.length > 0 && (
                  <div className="mt-3 space-y-4">
                    {sections.map((section, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#b90016]">
                            Section #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeSection(idx)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                          >
                            <Trash2 size={12} />
                            Remove
                          </button>
                        </div>

                        <input
                          type="text"
                          placeholder={`Subheading ${idx + 1} (e.g. 6G & AI-Native Wireless Networks)`}
                          value={section.heading}
                          style={darkTextFieldStyle}
                          onChange={(e) =>
                            updateSectionField(idx, 'heading', e.target.value)
                          }
                          className="mb-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-500"
                        />

                        <textarea
                          rows={3}
                          placeholder="Write content under this subheading..."
                          value={section.content}
                          style={darkTextFieldStyle}
                          onChange={(e) =>
                            updateSectionField(idx, 'content', e.target.value)
                          }
                          className="mb-3 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-500"
                        />

                        {/* IMAGES INSIDE THIS SUBHEADING */}
                        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-700">
                              Images for this Subheading
                            </span>

                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-bold text-[#b90016] border border-slate-200 hover:bg-red-50">
                              <ImagePlus size={13} />
                              <span>Select Images</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(e) =>
                                  handleSectionImagesChange(idx, e)
                                }
                                className="hidden"
                              />
                            </label>
                          </div>

                          {(section.existingImages.length > 0 ||
                            section.newPreviews.length > 0) && (
                            <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                              {section.existingImages.map((url, imgIdx) => (
                                <div
                                  key={`sec-ex-${imgIdx}`}
                                  className="relative h-16 overflow-hidden rounded-md border border-slate-200 bg-white"
                                >
                                  <img
                                    src={url}
                                    alt={`Section ${idx + 1} img ${imgIdx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeSectionExistingImage(idx, imgIdx)
                                    }
                                    className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-red-600"
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              ))}

                              {section.newPreviews.map((preview, imgIdx) => (
                                <div
                                  key={`sec-new-${imgIdx}`}
                                  className="relative h-16 overflow-hidden rounded-md border border-slate-200 bg-white"
                                >
                                  <img
                                    src={preview}
                                    alt={`Section ${idx + 1} new ${imgIdx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeSectionNewImage(idx, imgIdx)
                                    }
                                    className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-red-600"
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false)
                    resetForm()
                  }}
                  className="rounded-xl bg-slate-100 px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#b90016] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#990012] disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingBlog
                      ? 'Update Blog Post'
                      : 'Save Blog Post'}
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
  icon,
  iconClass,
}: {
  title: string
  value: number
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
          <h3 className="mt-1 text-2xl font-black text-slate-900">{value}</h3>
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
          ? 'bg-[#b90016] text-white shadow-md'
          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  )
}