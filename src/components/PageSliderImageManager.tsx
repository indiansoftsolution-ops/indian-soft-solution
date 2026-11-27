'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export type PageSliderItem = {
  id: number
  page_key: string
  badge_text: string | null
  title: string
  subtitle: string | null
  image_url: string
  sort_order: number
  is_active: boolean
}

const PAGE_TARGET_OPTIONS = [
  { value: 'services-advantage', label: 'Services — Technology with a Human Touch' },
  { value: 'about', label: 'About Us Page (Hero / Banner)' },
  { value: 'about-story', label: 'About Us Page (Story / Mission Section)' },
  { value: 'services', label: 'Services Page Hero Slider' },
  { value: 'portfolio', label: 'Portfolio Page Hero Slider' },
  { value: 'testimonials', label: 'Testimonials Page Hero Slider' },
  { value: 'blog', label: 'Blog Page Hero Slider' },
  { value: 'contact', label: 'Contact Page Hero Slider' },
]

export default function PageSliderImageManager({
  defaultPageKey = 'services-advantage',
}: {
  defaultPageKey?: string
}) {
  const supabase = useMemo(() => createClient(), [])

  const [selectedPageKey, setSelectedPageKey] = useState(defaultPageKey)
  const [items, setItems] = useState<PageSliderItem[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [title, setTitle] = useState('Technology with a human touch')
  const [badgeText, setBadgeText] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [sortOrder, setSortOrder] = useState(1)
  const [isActive, setIsActive] = useState(true)

  const fetchItems = useCallback(
    async (key: string) => {
      setLoading(true)
      setErrorMsg(null)

      const { data, error } = await supabase
        .from('page_sliders')
        .select('*')
        .ilike('page_key', key)
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true })

      if (error) {
        setErrorMsg(error.message)
        setItems([])
      } else {
        setItems((data as PageSliderItem[]) || [])
      }

      setLoading(false)
    },
    [supabase]
  )

  useEffect(() => {
    void fetchItems(selectedPageKey)
  }, [fetchItems, selectedPageKey])

  const handleFileUpload = async (file: File) => {
    setUploading(true)
    setErrorMsg(null)
    setStatusMsg(null)

    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const cleanName = `${selectedPageKey}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('site-media')
        .upload(cleanName, file, {
          cacheControl: '31536000',
          upsert: false,
        })

      if (uploadError) {
        setErrorMsg(`Upload failed: ${uploadError.message}`)
        return
      }

      const { data: publicUrlData } = supabase.storage
        .from('site-media')
        .getPublicUrl(cleanName)

      if (publicUrlData?.publicUrl) {
        setImageUrl(publicUrlData.publicUrl)
        setStatusMsg('Image uploaded! Now click "Save Page Image".')
      }
    } finally {
      setUploading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!imageUrl.trim()) {
      setErrorMsg('Please upload an image or enter an image URL/path.')
      return
    }

    setSaving(true)
    setErrorMsg(null)
    setStatusMsg(null)

    const { error } = await supabase.from('page_sliders').insert({
      page_key: selectedPageKey,
      title: title.trim() || 'Page Section Image',
      badge_text: badgeText.trim() || null,
      subtitle: subtitle.trim() || null,
      image_url: imageUrl.trim(),
      sort_order: Number(sortOrder) || 1,
      is_active: isActive,
    })

    setSaving(false)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setImageUrl('')
    setSubtitle('')
    setBadgeText('')
    setStatusMsg('Saved successfully! Live page will update automatically.')
    void fetchItems(selectedPageKey)
  }

  const handleToggleActive = async (row: PageSliderItem) => {
    const { error } = await supabase
      .from('page_sliders')
      .update({ is_active: !row.is_active })
      .eq('id', row.id)

    if (!error) {
      void fetchItems(selectedPageKey)
    }
  }

  const handleDelete = async (id: number) => {
    const { error } = await supabase.from('page_sliders').delete().eq('id', id)
    if (!error) {
      void fetchItems(selectedPageKey)
    }
  }

  return (
    <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-lg font-black text-gray-900">
            Page &amp; Section Slider Images
          </h2>
          <p className="text-xs text-gray-500">
            Select any page or section below to upload and manage its images.
          </p>
        </div>

        <select
          value={selectedPageKey}
          onChange={(e) => {
            const nextKey = e.target.value
            setSelectedPageKey(nextKey)
            if (nextKey === 'services-advantage') {
              setTitle('Technology with a human touch')
            } else if (nextKey === 'about') {
              setTitle('About Indian Soft Solution')
            } else {
              setTitle('')
            }
          }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-800 outline-none focus:border-[#A20F27]"
        >
          {PAGE_TARGET_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-semibold text-green-800">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Upload Image File (Recommended)
          </label>
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleFileUpload(file)
            }}
            className="block w-full rounded-lg border border-gray-300 text-xs text-gray-700 file:mr-3 file:border-0 file:bg-[#A20F27] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-[#7F1023]"
          />
          {uploading && (
            <p className="mt-1 text-[11px] font-semibold text-[#A20F27]">
              Uploading image to storage...
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Image URL or Local Path (/images/...)
          </label>
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://.../site-media/... or /images/team.jpg"
            className="h-10 w-full rounded-lg border border-gray-300 px-3 text-xs text-gray-800 outline-none focus:border-[#A20F27]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700">
            Caption / Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Technology with a human touch"
            className="h-10 w-full rounded-lg border border-gray-300 px-3 text-xs text-gray-800 outline-none focus:border-[#A20F27]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700">
              Sort Order
            </label>
            <input
              type="number"
              min={1}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value) || 1)}
              className="h-10 w-full rounded-lg border border-gray-300 px-3 text-xs text-gray-800 outline-none focus:border-[#A20F27]"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#A20F27]"
              />
              Active
            </label>
          </div>
        </div>

        {imageUrl && (
          <div className="md:col-span-2">
            <p className="mb-1 text-xs font-bold text-gray-700">Preview:</p>
            <img
              src={imageUrl}
              alt="Preview"
              className="h-36 w-64 rounded-xl border border-gray-200 object-cover"
            />
          </div>
        )}

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-lg bg-[#A20F27] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#7F1023] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Page Image'}
          </button>
        </div>
      </form>

      <div className="border-t border-gray-100 pt-4">
        <h3 className="mb-3 text-sm font-black text-gray-800">
          Saved Images for &ldquo;{selectedPageKey}&rdquo;
        </h3>

        {loading ? (
          <p className="text-xs text-gray-500">Loading...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-gray-500">
            No custom image added yet for this section.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
              >
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="h-32 w-full object-cover"
                />
                <div className="p-3">
                  <p className="truncate text-xs font-bold text-gray-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-gray-500">
                    Order: {item.sort_order} •{' '}
                    {item.is_active ? 'Active' : 'Inactive'}
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(item)}
                      className="rounded bg-white px-2.5 py-1 text-[10px] font-bold text-gray-800 ring-1 ring-gray-300 hover:bg-gray-100"
                    >
                      {item.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="rounded bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}