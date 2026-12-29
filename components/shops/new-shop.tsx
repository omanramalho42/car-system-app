"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { BadgeCheck, Search, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { msg, useI18n } from "@/lib/i18n"
import { createShop } from "@/lib/shops/actions"
import { formatCnpj, isValidCnpj, normalizeCnpj } from "@/lib/shops/cnpj"
import type { Company } from "@/lib/shops/cnpj-lookup"
import { defaultOpeningHours } from "@/lib/shops/opening-hours"
import { FormField } from "./form-field"
import { ShopForm } from "./shop-form"

const LOWERCASE = new Set(["da", "das", "de", "do", "dos", "e"])

/** A Receita devolve tudo em maiúsculas. */
const titleCase = (value: string) =>
  value
    .toLowerCase()
    .split(" ")
    .map((word, i) => (i > 0 && LOWERCASE.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ")

export function NewShop() {
  const { t } = useI18n()
  const router = useRouter()
  const [cnpj, setCnpj] = useState("")
  const [company, setCompany] = useState<Company | null>(null)
  const [error, setError] = useState("")
  const [checking, setChecking] = useState(false)

  async function check(event: React.FormEvent) {
    event.preventDefault()
    if (!isValidCnpj(cnpj)) {
      setError(msg("CNPJ inválido. Confira os caracteres digitados."))
      return
    }
    setChecking(true)
    setError("")
    try {
      const response = await fetch(`/api/cnpj/${normalizeCnpj(cnpj)}`)
      const body = await response.json()
      if (response.ok) setCompany(body)
      else setError(body.error)
    } catch {
      setError(msg("Sem conexão. Tente de novo."))
    } finally {
      setChecking(false)
    }
  }

  if (!company) {
    return (
      <form onSubmit={check} noValidate className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
        <FormField
          label={t("CNPJ da empresa")}
          hint={t("Consultamos a Receita Federal e preenchemos os dados para você. MEI também pode.")}
          error={error}
        >
          {(field) => (
            <Input
              {...field}
              className="h-11 font-mono text-lg tabular-nums md:text-lg"
              placeholder="00.000.000/0000-00"
              autoComplete="off"
              value={formatCnpj(cnpj)}
              onChange={(event) => {
                setCnpj(event.target.value)
                setError("")
              }}
            />
          )}
        </FormField>
        <Button type="submit" size="lg" className="self-start" disabled={checking}>
          {checking ? <Spinner /> : <Search />}
          {t("Validar CNPJ")}
        </Button>
      </form>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <BadgeCheck className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="break-words font-bold text-foreground">{company.legalName}</p>
              <p className="text-sm text-muted-foreground">
                {t("CNPJ {cnpj}, ativo na Receita Federal", { cnpj: formatCnpj(company.cnpj) })}
              </p>
              <p className="text-sm text-muted-foreground">{company.cnaeDescription}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setCompany(null)}>
            {t("Trocar CNPJ")}
          </Button>
        </div>
        {!company.automotive && (
          <p className="flex gap-2 text-sm text-accent">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {t("Nenhuma atividade deste CNPJ é do ramo automotivo. Confira se é a empresa certa antes de continuar.")}
          </p>
        )}
      </div>
      <ShopForm
        submitLabel={t("Criar loja")}
        initial={{
          name: titleCase(company.tradeName || company.legalName).slice(0, 80),
          description: "",
          phone: company.phone,
          whatsapp: "",
          zip: company.zip,
          street: titleCase(company.street),
          number: company.number,
          complement: titleCase(company.complement),
          district: titleCase(company.district),
          city: titleCase(company.city),
          state: company.state,
          point: null,
          openingHours: defaultOpeningHours,
          specialties: [],
        }}
        onSubmit={async (input) => {
          const result = await createShop(company.cnpj, input)
          if (result.ok) {
            toast.success(t("Loja criada. Agora cadastre seus serviços e produtos."))
            router.push(`/minha-loja/${result.id}`)
          }
          return result
        }}
      />
    </div>
  )
}
