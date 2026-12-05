import type { Metadata } from 'next'
import './globals.css'
import MaintenanceGuard from '@/components/MaintenanceGuard'

export const metadata: Metadata = {
  title: 'Indian Soft Solution - Enterprise IT & Software Solutions',
  description: 'Professional full-stack corporate website and admin dashboard',
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-[#3D0F19] text-white antialiased">
        <MaintenanceGuard>{children}</MaintenanceGuard>
      </body>
    </html>
  )
}
