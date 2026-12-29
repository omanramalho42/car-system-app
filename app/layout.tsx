import type { Metadata, Viewport } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { Toaster } from 'sonner'
import { Assistant } from '@/components/assistant/assistant'
import { AppHeader } from '@/components/app-header'
import { ManualAutoDownload } from '@/components/vehicle-manual/manual-auto-download'
import './globals.css'

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" })

export const metadata: Metadata = {
  title: 'AutoGest - Gestao Inteligente de Automoveis',
  description: 'Plataforma completa para gerenciar, monitorar e personalizar seus veiculos. Pesquise veiculos, crie alertas de manutencao e acompanhe modificacoes.',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="font-sans antialiased min-h-screen bg-background text-foreground">
        <AppHeader />
        <ManualAutoDownload />
        <main className="flex-1">
          {children}
        </main>
        <Toaster
          theme="dark"
          position="bottom-right"
          // Acima do botão da assistente.
          offset={{ bottom: 104, right: 16 }}
          mobileOffset={{ bottom: 104 }}
          toastOptions={{
            style: {
              background: 'oklch(0.15 0 0)',
              border: '1px solid oklch(0.25 0 0)',
              color: 'oklch(0.95 0 0)',
            },
          }}
        />
        <Assistant />
        <Analytics />
      </body>
    </html>
  )
}
