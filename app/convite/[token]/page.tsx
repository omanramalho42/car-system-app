import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Car, Link2Off, Users } from "lucide-react"
import { AcceptInvite } from "@/components/shops/accept-invite"
import { ShopsUnavailable } from "@/components/shops/shops-unavailable"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { getCurrentUser } from "@/lib/auth"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"
import { findInvite } from "@/lib/shops/business-queries"

export const metadata: Metadata = {
  title: "Convite | AutoGest",
  robots: { index: false },
  // O código do convite está no endereço e não deve seguir para outros sites.
  referrer: "no-referrer",
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  if (!isDatabaseConfigured()) return <ShopsUnavailable />
  const { token } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=${encodeURIComponent(`/convite/${token}`)}`)
  const { t } = await getI18n()
  const invite = await findInvite(token)
  const Icon = !invite ? Link2Off : invite.kind === "operator" ? Users : Car

  return (
    <Empty className="mx-auto my-16 max-w-xl">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        {!invite ? (
          <>
            <EmptyTitle>{t("Convite indisponível")}</EmptyTitle>
            <EmptyDescription>{t("Este convite já foi usado ou venceu. Peça um novo à loja.")}</EmptyDescription>
          </>
        ) : invite.kind === "operator" ? (
          <>
            <EmptyTitle>{t("Entrar na equipe de {shop}", { shop: invite.shopName })}</EmptyTitle>
            <EmptyDescription>
              {t("Você vai receber tarefas da loja e registrar medições e observações. O dono da loja vê seu nome e seu e-mail.")}
            </EmptyDescription>
          </>
        ) : (
          <>
            <EmptyTitle>
              {t("Acompanhar o {vehicle}", {
                vehicle: `${invite.vehicle?.make} ${invite.vehicle?.model} ${invite.vehicle?.year}`,
              })}
            </EmptyTitle>
            <EmptyDescription>
              {t("As medições e os serviços concluídos por {shop} passam a aparecer em Meus Veículos.", { shop: invite.shopName })}
            </EmptyDescription>
          </>
        )}
      </EmptyHeader>
      <EmptyContent>
        {invite ? (
          <>
            <AcceptInvite token={token} />
            <p className="text-sm text-muted-foreground">{t("Você está na conta {email}.", { email: user.email })}</p>
          </>
        ) : (
          <Button asChild variant="secondary">
            <Link href="/">{t("Ir para o início")}</Link>
          </Button>
        )}
      </EmptyContent>
    </Empty>
  )
}
