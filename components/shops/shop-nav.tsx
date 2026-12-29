"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Car, ClipboardList, FileText, LayoutGrid, Palette, Settings2, Star, Users, Wrench } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { msg, useI18n } from "@/lib/i18n"
import type { ShopAccess } from "@/lib/shops/queries"
import { cn } from "@/lib/utils"

const sections = [
  { path: "", label: msg("Catálogo"), icon: LayoutGrid },
  { path: "/tarefas", label: msg("Tarefas"), icon: ClipboardList, operator: true },
  { path: "/orcamentos", label: msg("Orçamentos"), icon: FileText },
  { path: "/avaliacoes", label: msg("Avaliações"), icon: Star },
  { path: "/veiculos", label: msg("Veículos"), icon: Car },
  { path: "/equipe", label: msg("Equipe"), icon: Users },
  { path: "/equipamentos", label: msg("Equipamentos"), icon: Wrench, operator: true },
  { path: "/aparencia", label: msg("Aparência"), icon: Palette },
  { path: "/dados", label: msg("Dados da loja"), icon: Settings2 },
]

export function ShopNav({
  shopId,
  role,
  newQuotes,
}: {
  shopId: string
  role: ShopAccess["role"]
  newQuotes: number
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  const list = useRef<HTMLUListElement>(null)

  // No celular a barra rola de lado, e a seção aberta pode estar fora da tela.
  useEffect(() => {
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" })
  }, [pathname])

  const base = `/minha-loja/${shopId}`
  return (
    <nav aria-label={t("Painel da loja")} className="-mx-4 mb-8 overflow-x-auto border-b border-border px-4">
      <ul ref={list} className="flex w-max gap-1">
        {sections
          .filter((section) => role === "owner" || section.operator)
          .map(({ path, label, icon: Icon }) => {
            const href = base + path
            const current = path ? pathname.startsWith(href) : pathname === base
            return (
              <li key={path}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
                    current
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-4" />
                  {t(label)}
                  {path === "/orcamentos" && newQuotes > 0 && (
                    <Badge aria-label={t("{count} sem resposta", { count: newQuotes })}>{newQuotes}</Badge>
                  )}
                </Link>
              </li>
            )
          })}
      </ul>
    </nav>
  )
}
