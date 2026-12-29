import type { Metadata, Viewport } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { Toaster } from 'sonner'
import { Assistant } from '@/components/assistant/assistant'
import { AppHeader } from '@/components/app-header'
import { LanguageGate } from '@/components/i18n/language-gate'
import { ManualAutoDownload } from '@/components/vehicle-manual/manual-auto-download'
import { I18nProvider } from '@/lib/i18n'
import { getI18n } from '@/lib/i18n/server'
import './globals.css'

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" })

const metadata: Metadata = {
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

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    ...metadata,
    title: t("AutoGest - Gestão Inteligente de Automóveis"),
    description: t(
      "Plataforma completa para gerenciar, monitorar e personalizar seus veículos. Pesquise veículos, crie alertas de manutenção e acompanhe modificações."
    ),
  }
}

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const { locale, dir, messages, chosen } = await getI18n()

  return (
    <html lang={locale} dir={dir} className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="font-sans antialiased min-h-screen bg-background text-foreground">
        <I18nProvider locale={locale} messages={messages} chosen={chosen}>
          <LanguageGate>
            <AppHeader />
            <ManualAutoDownload />
            <main className="flex-1">
              {children}
            </main>
            <Assistant />
          </LanguageGate>
        </I18nProvider>
        <Toaster
          theme="dark"
          dir={dir}
          position={dir === 'rtl' ? 'bottom-left' : 'bottom-right'}
          // Acima do botão da assistente.
          offset={{ bottom: 104, right: 16, left: 16 }}
          mobileOffset={{ bottom: 104 }}
          toastOptions={{
            style: {
              background: 'oklch(0.15 0 0)',
              border: '1px solid oklch(0.25 0 0)',
              color: 'oklch(0.95 0 0)',
            },
          }}
        />
        <Analytics />
      </body>
    </html>
  )
}
