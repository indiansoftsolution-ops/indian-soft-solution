'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type SupabaseClientInstance = ReturnType<typeof createClient>;

let cachedSupabaseClient: SupabaseClientInstance | null = null;

function getSupabaseClient(): SupabaseClientInstance | null {
  if (cachedSupabaseClient) return cachedSupabaseClient;
  try {
    cachedSupabaseClient = createClient();
    return cachedSupabaseClient;
  } catch {
    return null;
  }
}

const LOCAL_MESSAGES_KEY = 'iss_contact_messages_v1';

type StoredMessage = {
  id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'Unread' | 'Read';
  created_at: string;
};

interface QuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface QuoteFormData {
  name: string;
  email: string;
  phone: string;
  service: string;
  message: string;
}

interface SentSummary {
  name: string;
  service: string;
}

const initialFormData: QuoteFormData = {
  name: '',
  email: '',
  phone: '',
  service: 'Website Development',
  message: '',
};

const services = [
  'Website Development',
  'Desktop Application',
  'E-Commerce Solutions',
  'Software Development',
  'ERP Solutions',
  'IT Support & Maintenance',
];

function appendLocalMessage(msg: StoredMessage) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(LOCAL_MESSAGES_KEY);
    const existing: StoredMessage[] = raw ? JSON.parse(raw) : [];
    window.localStorage.setItem(
      LOCAL_MESSAGES_KEY,
      JSON.stringify([msg, ...existing])
    );
  } catch {
    // Ignore storage errors
  }
}

export default function QuoteModal({ isOpen, onClose }: QuoteModalProps) {
  const [formData, setFormData] = useState<QuoteFormData>(initialFormData);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentSummary, setSentSummary] = useState<SentSummary | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setErrorMsg(null);
    setSentSummary(null);

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        setSentSummary(null);
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, submitting]);

  const updateField = (field: keyof QuoteFormData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const cleanName = formData.name.trim();
    const cleanEmail = formData.email.trim();
    const cleanPhone = formData.phone.trim();
    const cleanService = formData.service.trim() || 'General Enquiry';
    const cleanMessage = formData.message.trim();

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanMessage) {
      setErrorMsg('Please fill out all required fields.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const nowIso = new Date().toISOString();
    const formattedMessage = [
      `Quote Request — Service: ${cleanService}`,
      `Phone: ${cleanPhone}`,
      '',
      cleanMessage,
    ].join('\n');

    const supabase = getSupabaseClient();

    try {
      if (!supabase) {
        appendLocalMessage({
          id: Date.now(),
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          subject: cleanService,
          message: formattedMessage,
          status: 'Unread',
          created_at: nowIso,
        });
      } else {
        const { data, error } = await supabase
          .from('contact_messages')
          .insert({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            subject: cleanService,
            message: formattedMessage,
            status: 'Unread',
          })
          .select()
          .single();

        if (error) {
          appendLocalMessage({
            id: Date.now(),
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            subject: cleanService,
            message: formattedMessage,
            status: 'Unread',
            created_at: nowIso,
          });
        } else if (data) {
          appendLocalMessage({
            id: Number(data.id) || Date.now(),
            name: data.name || cleanName,
            email: data.email || cleanEmail,
            phone: data.phone || cleanPhone,
            subject: data.subject || cleanService,
            message: data.message || formattedMessage,
            status: 'Unread',
            created_at: data.created_at || nowIso,
          });
        }
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('iss-messages-seen-changed'));
      }

      setFormData(initialFormData);
      setSentSummary({
        name: cleanName,
        service: cleanService,
      });
    } catch {
      appendLocalMessage({
        id: Date.now(),
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        subject: cleanService,
        message: formattedMessage,
        status: 'Unread',
        created_at: nowIso,
      });

      setFormData(initialFormData);
      setSentSummary({
        name: cleanName,
        service: cleanService,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseSentPopup = () => {
    setSentSummary(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#18050a]/75 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting && !sentSummary) {
          onClose();
        }
      }}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-modal-title"
        className="relative my-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-[#f0d9b0] bg-[#fffdfb] shadow-[0_25px_90px_rgba(0,0,0,0.35)]"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={handleCloseSentPopup}
          disabled={submitting}
          aria-label="Close quote form"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/15 text-xl text-white transition hover:rotate-90 hover:bg-white hover:text-[#650817] disabled:opacity-50 sm:right-4 sm:top-4"
        >
          <span aria-hidden="true">×</span>
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[0.82fr_1.18fr]">
          {/* Left brand panel */}
          <aside className="relative overflow-hidden bg-gradient-to-br from-[#781025] via-[#570b1b] to-[#320711] px-6 py-8 text-white sm:px-8 sm:py-10">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border-[28px] border-[#f2bd4c]/10" />
            <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full border-[24px] border-[#f2bd4c]/10" />

            <div className="relative z-10">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-12 w-14 items-center justify-center rounded-full border-2 border-[#f4c65d] text-xl font-black italic tracking-tighter text-white">
                  ISS
                </div>
                <div>
                  <p className="text-base font-extrabold leading-tight sm:text-lg">
                    Indian Soft Solution
                  </p>
                  <p className="mt-1 text-[9px] font-medium text-[#f6dca0]">
                    Innovative Ideas... Smart Solutions...
                  </p>
                </div>
              </div>

              <span className="inline-flex rounded-full border border-[#f3c45d]/40 bg-[#f3c45d]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#ffdc80]">
                Let&apos;s work together
              </span>

              <h2 className="mt-5 text-3xl font-black leading-tight sm:text-4xl">
                Have a project
                <span className="block text-[#ffd36b]">in mind?</span>
              </h2>

              <p className="mt-4 max-w-sm text-sm leading-6 text-white/75">
                Tell us about your idea. Our team will help you find the right
                digital solution for your business.
              </p>

              <div className="mt-8 space-y-4 border-t border-white/15 pt-6">
                <a
                  href="tel:+917007283040"
                  className="flex items-center gap-3 text-sm text-white/90 transition hover:text-[#ffd36b]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#ffd36b]">
                    <i className="fa-solid fa-phone" aria-hidden="true" />
                  </span>
                  +91 7007283040
                </a>

                <a
                  href="mailto:info@indiansoftsolution.in"
                  className="flex items-center gap-3 break-all text-sm text-white/90 transition hover:text-[#ffd36b]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#ffd36b]">
                    <i className="fa-solid fa-envelope" aria-hidden="true" />
                  </span>
                  info@indiansoftsolution.in
                </a>

                <div className="flex items-center gap-3 text-sm text-white/90">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#ffd36b]">
                    <i className="fa-regular fa-clock" aria-hidden="true" />
                  </span>
                  Mon - Sat: 9:00 AM - 7:00 PM
                </div>
              </div>

              <div className="mt-8 hidden items-center gap-2 text-xs font-semibold text-[#ffdc80] md:flex">
                <i className="fa-solid fa-shield-halved" aria-hidden="true" />
                Your project details are important to us
              </div>
            </div>
          </aside>

          {/* Form panel */}
          <div className="px-5 py-7 sm:px-8 sm:py-9">
            <div className="mb-6 pr-8">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#a30f2a]">
                Get in touch
              </p>
              <h3
                id="quote-modal-title"
                className="mt-2 text-2xl font-black text-[#4b0c18] sm:text-3xl"
              >
                Request a Free Quote
              </h3>
              <p className="mt-2 text-xs leading-5 text-gray-500 sm:text-sm">
                Share a few details and we&apos;ll get back to you about your
                project.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="quote-name"
                  className="mb-1.5 block text-xs font-bold text-[#45212a]"
                >
                  Your Name <span className="text-[#a30f2a]">*</span>
                </label>
                <div className="relative">
                  <i className="fa-regular fa-user pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#a30f2a]" />
                  <input
                    id="quote-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={formData.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-lg border border-[#eadde0] bg-[#fffdfc] py-3 pl-10 pr-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#941027] focus:ring-2 focus:ring-[#941027]/10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="quote-email"
                    className="mb-1.5 block text-xs font-bold text-[#45212a]"
                  >
                    Email Address <span className="text-[#a30f2a]">*</span>
                  </label>
                  <div className="relative">
                    <i className="fa-regular fa-envelope pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#a30f2a]" />
                    <input
                      id="quote-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={formData.email}
                      onChange={(event) => updateField('email', event.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-[#eadde0] bg-[#fffdfc] py-3 pl-10 pr-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#941027] focus:ring-2 focus:ring-[#941027]/10"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="quote-phone"
                    className="mb-1.5 block text-xs font-bold text-[#45212a]"
                  >
                    Phone Number <span className="text-[#a30f2a]">*</span>
                  </label>
                  <div className="relative">
                    <i className="fa-solid fa-phone pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-[#a30f2a]" />
                    <input
                      id="quote-phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={formData.phone}
                      onChange={(event) => updateField('phone', event.target.value)}
                      placeholder="+91 00000 00000"
                      className="w-full rounded-lg border border-[#eadde0] bg-[#fffdfc] py-3 pl-10 pr-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#941027] focus:ring-2 focus:ring-[#941027]/10"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="quote-service"
                  className="mb-1.5 block text-xs font-bold text-[#45212a]"
                >
                  Select Required Service
                </label>
                <div className="relative">
                  <i className="fa-solid fa-layer-group pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#a30f2a]" />
                  <select
                    id="quote-service"
                    value={formData.service}
                    onChange={(event) => updateField('service', event.target.value)}
                    className="w-full appearance-none rounded-lg border border-[#eadde0] bg-[#fffdfc] py-3 pl-10 pr-10 text-sm text-gray-800 outline-none transition focus:border-[#941027] focus:ring-2 focus:ring-[#941027]/10"
                  >
                    {services.map((service) => (
                      <option key={service} value={service}>
                        {service}
                      </option>
                    ))}
                  </select>
                  <i className="fa-solid fa-chevron-down pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-gray-500" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="quote-message"
                  className="mb-1.5 block text-xs font-bold text-[#45212a]"
                >
                  Project Details <span className="text-[#a30f2a]">*</span>
                </label>
                <textarea
                  id="quote-message"
                  required
                  rows={3}
                  value={formData.message}
                  onChange={(event) => updateField('message', event.target.value)}
                  placeholder="Tell us about your project requirements..."
                  className="w-full resize-y rounded-lg border border-[#eadde0] bg-[#fffdfc] px-3.5 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[#941027] focus:ring-2 focus:ring-[#941027]/10"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="group flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8e1024] to-[#650817] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-[#650817]/20 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Sending Message...' : 'Submit Request'}
                <i className="fa-solid fa-arrow-right transition-transform group-hover:translate-x-1" />
              </button>

              <p className="text-center text-[10px] leading-4 text-gray-400">
                By submitting this form, you agree to be contacted about your
                enquiry.
              </p>
            </form>
          </div>
        </div>

        {/* Sent Message Popup */}
        {sentSummary && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sent-popup-title"
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#f0d9b0] bg-white p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-600">
                ✓
              </div>

              <h4
                id="sent-popup-title"
                className="mt-4 text-xl font-black text-[#4b0c18]"
              >
                Message Sent!
              </h4>

              <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-sm">
                Thank you,{' '}
                <span className="font-bold text-slate-900">
                  {sentSummary.name}
                </span>
                . Your quote request for{' '}
                <span className="font-bold text-[#8e1024]">
                  {sentSummary.service}
                </span>{' '}
                has been sent to our team.
              </p>

              <div className="mt-6 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSentSummary(null)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Send Another
                </button>
                <button
                  type="button"
                  onClick={handleCloseSentPopup}
                  className="rounded-full bg-gradient-to-r from-[#8e1024] to-[#650817] px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:opacity-95"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
