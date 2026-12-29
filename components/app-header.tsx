"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Car,
  Search,
  Wrench,
  Bell,
  Menu,
  X,
  LayoutDashboard,
  Heart,
  Settings,
  FileText,
  Store,
  UsersRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { useState } from "react"
import { getActiveReminders } from "@/lib/mileage"
import { AccountMenu } from "@/components/account-menu"
import { usePersonalVehicles } from "@/lib/vehicle-store"
import { cn } from "@/lib/utils"
import { msg, useI18n } from "@/lib/i18n"
import { LanguageSelect } from "@/components/i18n/language-select"

const navItems = [
  { href: "/explorar", label: msg("Explorar"), icon: Search },
  { href: "/meus-veiculos", label: msg("Meus Veículos"), icon: Heart },
  { href: "/lojas", label: msg("Lojas"), icon: Store },
  { href: "/comunidade", label: msg("Comunidade"), icon: UsersRound },
  { href: "/manutencao", label: msg("Manutenção"), icon: Wrench },
  { href: "/alertas", label: msg("Alertas"), icon: Bell },
  { href: "/relatorios", label: msg("Relatórios"), icon: FileText },
  { href: "/configuracoes", label: msg("Configurações"), icon: Settings },
]

export function AppHeader() {
  const { t, dir } = useI18n()
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const vehicles = usePersonalVehicles()
  const alertCount = vehicles.reduce(
    (acc, v) => acc + v.alerts.filter((a) => !a.completed).length + getActiveReminders(v).length,
    0
  )

  // A landing tem cabeçalho próprio.
  if (pathname === "/") return null

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="flex h-16 items-center gap-4 px-4 lg:px-6">
        <Link href="/explorar" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <Car className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold text-foreground font-sans">
            AutoGest
          </span>
        </Link>

        <nav className="ms-4 hidden items-center gap-1 xl:max-2xl:ms-2 xl:flex">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {/* Entre xl e 2xl, os textos só cabem sem os ícones. */}
                <Icon className="h-4 w-4 xl:max-2xl:hidden" />
                {t(item.label)}
                {item.href === "/alertas" && alertCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs text-destructive-foreground">
                    {alertCount}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        <div className="ms-auto flex items-center gap-3">
          <Link href="/meus-veiculos">
            <Button variant="outline" size="sm" className="hidden gap-2 sm:flex xl:max-2xl:hidden">
              <LayoutDashboard className="h-4 w-4" />
              <span>{t("Meu Painel")}</span>
              {vehicles.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs text-primary-foreground">
                  {vehicles.length}
                </span>
              )}
            </Button>
          </Link>

          <LanguageSelect className="hidden sm:flex xl:max-2xl:*:data-[slot=select-value]:hidden" />
          <AccountMenu />

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="xl:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">{t("Menu")}</span>
              </Button>
            </SheetTrigger>
            <SheetContent side={dir === "rtl" ? "right" : "left"} className="w-72 bg-background p-0">
              <div className="flex h-16 items-center gap-2 border-b border-border px-6">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                  <Car className="h-5 w-5 text-primary-foreground" />
                </div>
                <span className="text-lg font-bold text-foreground">AutoGest</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="ms-auto"
                  onClick={() => setOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <nav className="flex flex-col gap-1 p-4">
                {navItems.map((item) => {
                  const Icon = item.icon
                  const isActive = pathname === item.href
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {t(item.label)}
                      {item.href === "/alertas" && alertCount > 0 && (
                        <span className="ms-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs text-destructive-foreground">
                          {alertCount}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </nav>
              <div className="px-4 sm:hidden">
                <LanguageSelect className="w-full" />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
