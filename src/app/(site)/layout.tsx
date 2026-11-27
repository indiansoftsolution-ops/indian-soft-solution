'use client'

import { useState } from 'react'
import AppearanceApplier from '@/components/AppearanceApplier'
import AnalyticsTracker from '@/components/AnalyticsTracker'
import Header from '@/components/common/Header'
import Navbar from '@/components/common/Navbar'
import Footer from '@/components/common/Footer'
import WhatsAppButton from '@/components/common/WhatsAppButton'
import QuoteModal from '@/components/common/QuoteModal'

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const [isQuoteOpen, setIsQuoteOpen] = useState(false)

  return (
    <div className="min-h-screen flex flex-col font-sans bg-white text-gray-900">
      <AppearanceApplier />
      <AnalyticsTracker />
      <Header />
      <Navbar onOpenQuoteModal={() => setIsQuoteOpen(true)} />

      <main className="flex-grow">{children}</main>

      <Footer />
      <WhatsAppButton />
      <QuoteModal isOpen={isQuoteOpen} onClose={() => setIsQuoteOpen(false)} />
    </div>
  )
}