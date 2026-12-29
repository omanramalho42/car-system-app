"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ClipboardList, LogIn, LogOut, Store, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/lib/i18n"
import { authClient } from "@/lib/auth-client"

export function AccountMenu() {
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const { data, isPending } = authClient.useSession()

  if (isPending) return <div className="size-9" />
  if (!data) {
    return (
      <Button asChild size="sm" variant="secondary">
        <Link href={pathname === "/entrar" ? "/entrar" : `/entrar?next=${encodeURIComponent(pathname)}`}>
          <LogIn />
          {t("Entrar")}
        </Link>
      </Button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="icon" aria-label={t("Sua conta")}>
          <User />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <span className="block truncate">{data.user.name}</span>
          <span className="block truncate text-xs font-normal text-muted-foreground">{data.user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/orcamentos">
            <ClipboardList />
            {t("Meus orçamentos")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/minha-loja">
            <Store />
            {t("Minha loja")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            await authClient.signOut()
            router.push("/")
            router.refresh()
          }}
        >
          <LogOut />
          {t("Sair")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
