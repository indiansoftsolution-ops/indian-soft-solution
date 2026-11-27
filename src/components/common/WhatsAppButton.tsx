'use client';

import { openWhatsAppInquiry } from '@/lib/whatsapp';

export default function WhatsAppButton() {
  const handleWhatsAppClick = () => {
    openWhatsAppInquiry('General Inquiry', 'Website Customer');
  };

  return (
    <>
      {/* Font Awesome WhatsApp icon */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />

      <div className="fixed bottom-5 right-5 z-[80] sm:bottom-7 sm:right-7">
        {/* Soft attention ring */}
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-ping rounded-full bg-[#25D366]/30"
        />

        <button
          type="button"
          onClick={handleWhatsAppClick}
          title="Chat with us on WhatsApp"
          aria-label="Chat with Indian Soft Solution on WhatsApp"
          className="group relative flex items-center gap-2.5 overflow-hidden rounded-full border-2 border-white/90 bg-gradient-to-r from-[#20b95b] to-[#128C4A] px-4 py-3 text-white shadow-[0_8px_28px_rgba(18,140,74,0.35)] transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] hover:shadow-[0_12px_34px_rgba(18,140,74,0.45)] active:translate-y-0 active:scale-95 sm:px-5 sm:py-3.5"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-[23px] transition-transform duration-300 group-hover:rotate-[-10deg] group-hover:scale-110">
            <i className="fa-brands fa-whatsapp" aria-hidden="true" />
          </span>

          <span className="flex flex-col items-start pr-1">
            <span className="text-[12px] font-extrabold leading-tight sm:text-sm">
              Chat on WhatsApp
            </span>
            <span className="mt-0.5 hidden text-[9px] font-medium text-white/85 sm:block">
              We&apos;re here to help
            </span>
          </span>

          <i
            className="fa-solid fa-arrow-up-right-from-square ml-0.5 text-[10px] opacity-80 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </button>
      </div>
    </>
  );
}
