'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Mail,
  MailCheck,
  Reply,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type MessageStatus = 'Unread' | 'Read'

type ContactMessage = {
  id: number
  name: string
  email: string
  phone: string
  subject: string
  message: string
  date: string
  time: string
  isoDate: string
  status: MessageStatus
  avatar: string
  attachments?: string[]
}

type ContactMessageRow = {
  id: number
  name: string
  email: string
  phone: string | null
  subject: string | null
  message: string
  status: MessageStatus | null
  avatar_url: string | null
  attachments: string[] | null
  created_at: string
}

type FilterTab = 'All' | 'Unread' | 'Read'

const darkFieldStyle: React.CSSProperties = {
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

function formatDateLabel(isoString: string) {
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return 'Today'
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

function formatTimeLabel(isoString: string) {
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function mapRowToMessage(row: ContactMessageRow): ContactMessage {
  const created = row.created_at || new Date().toISOString()
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    subject: row.subject || 'General Enquiry',
    message: row.message,
    date: formatDateLabel(created),
    time: formatTimeLabel(created),
    isoDate: created.slice(0, 10),
    status: row.status === 'Read' ? 'Read' : 'Unread',
    avatar: (row.avatar_url || '').trim() || getFallbackAvatar(row.name),
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
  }
}

export default function AdminMessagesPage() {
  const supabase = useMemo(() => createClient(), [])

  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<FilterTab>('All')
  const [search, setSearch] = useState('')
  const [timeFilter, setTimeFilter] = useState('All Time')
  const [selectedMessageId, setSelectedMessageId] = useState<number>(0)

  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [showReplyModal, setShowReplyModal] = useState(false)
  const [replyText, setReplyText] = useState('')

  const fetchMessages = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)

    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setErrorMsg(error.message)
      setMessages([])
      setLoading(false)
      return
    }

    const mapped = ((data as ContactMessageRow[]) || []).map(mapRowToMessage)
    setMessages(mapped)
    setSelectedMessageId((prev) =>
      mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || 0
    )
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchMessages()
  }, [fetchMessages])

  const todayIso = new Date().toISOString().slice(0, 10)

  const stats = useMemo(() => {
    const total = messages.length
    const unread = messages.filter((m) => m.status === 'Unread').length
    const read = messages.filter((m) => m.status === 'Read').length
    const today = messages.filter((m) => m.isoDate === todayIso).length

    return { total, unread, read, today }
  }, [messages, todayIso])

  const filteredMessages = useMemo(() => {
    let data = [...messages]

    if (activeTab === 'Unread') {
      data = data.filter((m) => m.status === 'Unread')
    }

    if (activeTab === 'Read') {
      data = data.filter((m) => m.status === 'Read')
    }

    if (search.trim()) {
      const query = search.toLowerCase()
      data = data.filter(
        (m) =>
          m.name.toLowerCase().includes(query) ||
          m.email.toLowerCase().includes(query) ||
          m.subject.toLowerCase().includes(query) ||
          m.message.toLowerCase().includes(query)
      )
    }

    if (timeFilter === 'Today') {
      data = data.filter((m) => m.isoDate === todayIso)
    }

    return data
  }, [messages, activeTab, search, timeFilter, todayIso])

  const totalPages = Math.max(1, Math.ceil(filteredMessages.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)

  const paginatedMessages = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredMessages.slice(start, start + pageSize)
  }, [filteredMessages, safePage, pageSize])

  useEffect(() => {
    setCurrentPage(1)
  }, [activeTab, search, timeFilter, pageSize])

  const selectedMessage =
    messages.find((m) => m.id === selectedMessageId) || null

  const updateMessageStatusInDb = async (
    id: number,
    nextStatus: MessageStatus
  ) => {
    setErrorMsg(null)
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status: nextStatus } : m))
    )

    const { error } = await supabase
      .from('contact_messages')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id)

    if (error) {
      setErrorMsg(error.message)
    }
  }

  const handleSelectMessage = async (id: number) => {
    setSelectedMessageId(id)
    const target = messages.find((m) => m.id === id)
    if (target && target.status === 'Unread') {
      await updateMessageStatusInDb(id, 'Read')
    }
  }

  const handleToggleStatus = async (id: number) => {
    const target = messages.find((m) => m.id === id)
    if (!target) return
    const nextStatus: MessageStatus =
      target.status === 'Unread' ? 'Read' : 'Unread'
    await updateMessageStatusInDb(id, nextStatus)
  }

  const handleMarkAsRead = async (id: number) => {
    await updateMessageStatusInDb(id, 'Read')
  }

  const handleDelete = async (id: number) => {
    setErrorMsg(null)
    const { error } = await supabase
      .from('contact_messages')
      .delete()
      .eq('id', id)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setMessages((prev) => {
      const updated = prev.filter((m) => m.id !== id)
      if (selectedMessageId === id) {
        setSelectedMessageId(updated[0]?.id || 0)
      }
      return updated
    })
  }

  const handleDeleteAll = async () => {
    if (messages.length === 0) return
    if (!window.confirm('Are you sure you want to delete all messages?')) return

    setErrorMsg(null)
    const { error } = await supabase
      .from('contact_messages')
      .delete()
      .gt('id', 0)

    if (error) {
      setErrorMsg(error.message)
      return
    }

    setMessages([])
    setSelectedMessageId(0)
  }

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyText.trim()) return

    alert(`Reply prepared for ${selectedMessage?.name || 'client'}!`)
    setReplyText('')
    setShowReplyModal(false)

    if (selectedMessage) {
      await handleMarkAsRead(selectedMessage.id)
    }
  }

  const rangeStart =
    filteredMessages.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const rangeEnd = Math.min(safePage * pageSize, filteredMessages.length)

  return (
    <div className="min-h-screen bg-[#f7f8fc] p-3 text-slate-900 sm:p-5 lg:p-6">
      {/* =====================================================
          HERO BANNER
      ===================================================== */}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#67000a] via-[#b00018] to-[#650008] px-6 py-5 text-white shadow-sm sm:px-8 sm:py-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,.18),transparent_35%)]" />

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            Contact <span className="text-yellow-400">Messages</span>
          </h1>

          <p className="mt-2 text-sm font-medium text-white/90">
            View and manage messages received from your website visitors.
          </p>

          <a
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-yellow-400 px-5 py-2.5 text-xs font-black text-slate-900 shadow-lg transition hover:bg-yellow-300"
          >
            View Website
            <ChevronRight size={15} />
          </a>
        </div>

        <div className="absolute right-8 top-1/2 hidden -translate-y-1/2 items-center gap-6 lg:flex">
          <div className="relative rounded-2xl bg-white/10 p-4 backdrop-blur">
            <Mail size={76} className="text-white" />

            <span className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-xs font-black text-white ring-2 ring-white/30">
              {stats.unread}
            </span>
          </div>

          <div className="text-right">
            <p className="font-serif text-2xl font-bold italic leading-tight">
              Stay Connected
              <br />
              with Your Clients
            </p>

            <div className="ml-auto mt-3 h-1 w-40 rounded-full bg-yellow-400" />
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

      {/* =====================================================
          STATISTICS
      ===================================================== */}

      <section className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Messages"
          value={stats.total}
          change="+12"
          icon={<Mail size={25} />}
          iconClass="bg-red-100 text-red-600"
        />

        <StatCard
          title="Read Messages"
          value={stats.read}
          change="+8"
          icon={<MailCheck size={25} />}
          iconClass="bg-blue-100 text-blue-600"
        />

        <StatCard
          title="Unread Messages"
          value={stats.unread}
          change="+4"
          icon={<Clock3 size={25} />}
          iconClass="bg-orange-100 text-orange-500"
        />

        <StatCard
          title="Today's Messages"
          value={stats.today}
          change="+1"
          icon={<CalendarDays size={25} />}
          iconClass="bg-green-100 text-green-600"
        />
      </section>

      {/* =====================================================
          FILTER BAR
      ===================================================== */}

      <section className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-2">
          <TabButton
            active={activeTab === 'All'}
            onClick={() => setActiveTab('All')}
            label={`All Messages (${stats.total})`}
          />

          <TabButton
            active={activeTab === 'Unread'}
            onClick={() => setActiveTab('Unread')}
            label={`Unread (${stats.unread})`}
          />

          <TabButton
            active={activeTab === 'Read'}
            onClick={() => setActiveTab('Read')}
            label={`Read (${stats.read})`}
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
              placeholder="Search by name, email..."
              value={search}
              style={darkFieldStyle}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 sm:w-56"
            />
          </div>

          <select
            value={timeFilter}
            style={darkFieldStyle}
            onChange={(e) => setTimeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none"
          >
            <option>All Time</option>
            <option>Today</option>
          </select>

          <button
            type="button"
            onClick={handleDeleteAll}
            className="inline-flex items-center gap-2 rounded-xl bg-[#c90018] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#a80014]"
          >
            <Trash2 size={14} />
            Delete All
          </button>
        </div>
      </section>

      {/* =====================================================
          MESSAGES TABLE
      ===================================================== */}

      <section className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-[#fafbfe]">
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  #
                </th>
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  Name
                </th>
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  Email
                </th>
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  Subject
                </th>
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  Message
                </th>
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  Date
                </th>
                <th className="px-4 py-3 text-[11px] font-black text-slate-700">
                  Status
                </th>
                <th className="px-4 py-3 text-center text-[11px] font-black text-slate-700">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-14 text-center text-xs font-semibold text-slate-500"
                  >
                    Loading messages...
                  </td>
                </tr>
              ) : (
                paginatedMessages.map((message, index) => (
                  <tr
                    key={message.id}
                    className={`cursor-pointer border-b border-slate-100 text-xs transition hover:bg-slate-50 ${
                      selectedMessageId === message.id ? 'bg-red-50/70' : ''
                    }`}
                    onClick={() => handleSelectMessage(message.id)}
                  >
                    <td className="px-4 py-3 font-bold text-slate-600">
                      {(safePage - 1) * pageSize + index + 1}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={message.avatar}
                          alt={message.name}
                          className="h-8 w-8 rounded-full object-cover"
                        />

                        <span className="font-bold text-slate-800">
                          {message.name}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      {message.email}
                    </td>

                    <td className="max-w-[180px] px-4 py-3 font-semibold text-slate-700">
                      <span className="block truncate">{message.subject}</span>
                    </td>

                    <td className="max-w-[220px] px-4 py-3 text-slate-500">
                      <span className="block truncate">{message.message}</span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      <div>{message.date}</div>
                      <div className="text-[10px]">{message.time}</div>
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleToggleStatus(message.id)
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          message.status === 'Unread'
                            ? 'bg-red-50 text-red-600'
                            : 'bg-green-50 text-green-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            message.status === 'Unread'
                              ? 'bg-red-500'
                              : 'bg-green-500'
                          }`}
                        />
                        {message.status}
                      </button>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleSelectMessage(message.id)
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-700 transition hover:bg-slate-100"
                        >
                          <Eye size={13} />
                          View
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(message.id)
                          }}
                          className="rounded-lg border border-red-100 bg-red-50 p-1.5 text-red-500 transition hover:bg-red-100"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}

              {!loading && paginatedMessages.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-14 text-center text-sm text-slate-400"
                  >
                    No messages found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* =====================================================
          MESSAGE DETAILS
      ===================================================== */}

      {selectedMessage && (
        <section className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-5 xl:flex-row">
            <div className="flex min-w-[145px] flex-col items-center justify-center border-b border-slate-100 pb-4 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-6">
              <img
                src={selectedMessage.avatar}
                alt={selectedMessage.name}
                className="h-20 w-20 rounded-full object-cover ring-4 ring-slate-100"
              />

              <h3 className="mt-3 text-sm font-black text-slate-900">
                {selectedMessage.name}
              </h3>

              <p className="mt-1 text-[10px] text-slate-500">
                {selectedMessage.email}
              </p>

              {selectedMessage.phone && (
                <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                  {selectedMessage.phone}
                </p>
              )}

              <span
                className={`mt-2 rounded-full px-3 py-1 text-[10px] font-bold ${
                  selectedMessage.status === 'Unread'
                    ? 'bg-red-50 text-red-600'
                    : 'bg-green-50 text-green-600'
                }`}
              >
                {selectedMessage.status}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="flex items-center gap-2 text-sm font-black text-slate-900">
                  <Mail size={17} className="text-red-600" />
                  Message Details
                </h2>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReplyModal(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#a90016] px-3 py-2 text-[10px] font-bold text-white transition hover:bg-[#870011]"
                  >
                    <Reply size={13} />
                    Reply
                  </button>

                  {selectedMessage.status === 'Unread' && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(selectedMessage.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Check size={13} />
                      Mark as Read
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(selectedMessage.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-[10px] font-bold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 text-xs">
                <div className="grid grid-cols-[80px_1fr] gap-3">
                  <span className="font-bold text-slate-700">Subject :</span>
                  <span className="font-semibold text-slate-700">
                    {selectedMessage.subject}
                  </span>
                </div>

                <div className="grid grid-cols-[80px_1fr] gap-3">
                  <span className="font-bold text-slate-700">Message :</span>
                  <p className="leading-6 text-slate-600">
                    {selectedMessage.message}
                  </p>
                </div>

                <div className="grid grid-cols-[80px_1fr] gap-3">
                  <span className="font-bold text-slate-700">Received :</span>
                  <span className="font-semibold text-slate-600">
                    {selectedMessage.date}
                    {selectedMessage.time ? ` at ${selectedMessage.time}` : ''}
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full xl:w-[280px]">
              <div className="rounded-xl bg-gradient-to-br from-red-50 to-rose-100 p-4">
                <h3 className="flex items-center gap-2 text-xs font-black text-[#7b000b]">
                  📎 Attachments
                </h3>

                {selectedMessage.attachments &&
                selectedMessage.attachments.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {selectedMessage.attachments.map((attachment) => (
                      <div
                        key={attachment}
                        className="rounded-lg bg-white p-2 text-xs"
                      >
                        {attachment}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-xs font-medium text-slate-500">
                    No attachments
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================
          FOOTER / PAGINATION
      ===================================================== */}

      <section className="mt-4 flex flex-col gap-3 text-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold text-slate-600">
          Showing {rangeStart} to {rangeEnd} of {filteredMessages.length}{' '}
          messages
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
          >
            <ChevronLeft size={15} />
          </button>

          {Array.from({ length: totalPages }).map((_, idx) => {
            const pageNum = idx + 1
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold ${
                  safePage === pageNum
                    ? 'bg-[#bd0017] text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {pageNum}
              </button>
            )
          })}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
          >
            <ChevronRight size={15} />
          </button>

          <select
            value={pageSize}
            style={darkFieldStyle}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="ml-1 h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>
      </section>

      {/* =====================================================
          REPLY MODAL
      ===================================================== */}

      {showReplyModal && selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            style={darkFieldStyle}
            className="w-full max-w-lg rounded-2xl bg-white p-6 text-slate-900 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Reply to {selectedMessage.name}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Send a response to {selectedMessage.email}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowReplyModal(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReply} className="mt-5">
              <label className="mb-2 block text-xs font-bold text-slate-700">
                Your Reply
              </label>

              <textarea
                rows={6}
                required
                value={replyText}
                style={darkFieldStyle}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write your reply here..."
                className="w-full resize-none rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-50"
              />

              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowReplyModal(false)}
                  className="rounded-xl bg-slate-100 px-5 py-3 text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#bd0017] px-5 py-3 text-xs font-bold text-white hover:bg-[#980012]"
                >
                  <Reply size={15} />
                  Send Reply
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
   STAT CARD COMPONENT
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
   TAB BUTTON COMPONENT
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
          ? 'bg-[#bd0017] text-white shadow-md'
          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  )
}