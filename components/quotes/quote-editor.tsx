"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { FileText, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { FormField } from "@/components/shops/form-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { msg, useI18n } from "@/lib/i18n"
import { deleteQuoteTemplate, saveQuote, saveQuoteTemplate, type QuoteResult } from "@/lib/quotes/actions"
import { addDays, quoteTotals, todayInBrazil } from "@/lib/quotes/format"
import type { ShopQuote, ShopQuoteTemplate } from "@/lib/quotes/queries"
import { starterTemplatesFor, translateStarter } from "@/lib/quotes/starter-templates"
import type { QuoteContent } from "@/lib/quotes/types"
import { serviceTypes, specialties } from "@/lib/shops/specialties"
import { emptyDraft, fromDraft, hasInvalidPrice, toDraft, toWholeNumber, type DraftItem } from "./draft"
import { focusFirstError } from "./focus-error"
import { QuoteItemRow } from "./quote-item-row"

const DEFAULT_VALIDITY_DAYS = 7

export function QuoteEditor({
  shopId,
  shopSpecialties,
  quote,
  templates,
  partPrices,
}: {
  shopId: string
  shopSpecialties: string[]
  quote: ShopQuote
  templates: ShopQuoteTemplate[]
  partPrices: boolean
}) {
  const { t, formatCurrency } = useI18n()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [title, setTitle] = useState(quote.title)
  const [plan, setPlan] = useState(quote.plan)
  const [executionDays, setExecutionDays] = useState(String(quote.executionDays ?? ""))
  const [warrantyDays, setWarrantyDays] = useState(String(quote.warrantyDays ?? ""))
  const [validUntil, setValidUntil] = useState(quote.validUntil ?? addDays(todayInBrazil(), DEFAULT_VALIDITY_DAYS))
  const [items, setItems] = useState<DraftItem[]>(() => quote.items.map(toDraft))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [naming, setNaming] = useState<string | null>(null)

  const starters = starterTemplatesFor(shopSpecialties)
  // Os serviços das especialidades da loja vêm primeiro na lista de tipos.
  const types = [...specialties]
    .sort((a, b) => Number(shopSpecialties.includes(b.id)) - Number(shopSpecialties.includes(a.id)))
    .flatMap((specialty) => serviceTypes[specialty.id])
  const error = (path: string) => (errors[path] ? t(errors[path]) : undefined)

  const content = (): QuoteContent => ({
    title,
    plan,
    executionDays: toWholeNumber(executionDays),
    warrantyDays: toWholeNumber(warrantyDays),
    items: items.map(fromDraft),
  })
  const totals = quoteTotals(items.map(fromDraft))
  const money = (cents: number) => formatCurrency(cents / 100)

  /** Soma ao que já existe, para combinar modelos sem perder o que a oficina escreveu. */
  function applyTemplate(template: QuoteContent) {
    setTitle((current) => current || template.title)
    setPlan((current) => [current, template.plan].filter(Boolean).join("\n\n"))
    setExecutionDays((current) => current || String(template.executionDays ?? ""))
    setWarrantyDays((current) => current || String(template.warrantyDays ?? ""))
    setItems((current) => [...current, ...template.items.map(toDraft)])
    setErrors({})
  }

  function run(action: () => Promise<QuoteResult>, success: string) {
    const invalid = items.flatMap((item, index) => (hasInvalidPrice(item) ? [index] : []))
    if (invalid.length > 0) {
      setErrors(Object.fromEntries(invalid.map((i) => [`items.${i}.unitPriceCents`, msg("Informe um valor, como 150,00.")])))
      void focusFirstError()
      return
    }
    startTransition(async () => {
      try {
        const result = await action()
        if (result.ok) {
          setErrors({})
          toast.success(success)
          router.refresh()
        } else {
          setErrors(result.fields ?? {})
          if (!(await focusFirstError())) toast.error(t(result.error))
        }
      } catch {
        toast.error(t("Não foi possível salvar. Tente de novo."))
      }
    })
  }

  const save = (send: boolean) =>
    run(
      () => saveQuote(shopId, quote.id, { content: content(), validUntil }, send),
      send ? t("Orçamento enviado ao cliente.") : t("Rascunho salvo.")
    )

  const section = (kind: DraftItem["kind"], heading: string, add: string) => (
    <section className="flex flex-col gap-3">
      <h2 className="font-bold text-foreground">{heading}</h2>
      <ul className="flex flex-col gap-3">
        {items.map((item, index) =>
          item.kind !== kind ? null : (
            <QuoteItemRow
              key={item.key}
              shopId={partPrices ? shopId : null}
              item={item}
              types={types}
              error={(field) => error(`items.${index}.${field}`)}
              onChange={(values) =>
                setItems((current) => current.map((other) => (other.key === item.key ? { ...other, ...values } : other)))
              }
              onRemove={() => {
                setItems((current) => current.filter((other) => other.key !== item.key))
                // Os erros são por posição e apontariam para a linha errada.
                setErrors({})
              }}
            />
          )
        )}
      </ul>
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() => setItems((current) => [...current, emptyDraft(kind)])}
      >
        <Plus />
        {add}
      </Button>
    </section>
  )

  return (
    <div data-quote-editor className="flex flex-col gap-8">
      {(templates.length > 0 || starters.length > 0) && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="font-bold text-foreground">{t("Começar de um modelo")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("O modelo entra junto com o que já está no orçamento. Você pode usar mais de um.")}
            </p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {templates.map((template) => (
              <li key={template.id} className="flex max-w-full">
                <Button type="button" variant="outline" className="h-auto min-h-9 min-w-0 whitespace-normal rounded-e-none text-start" onClick={() => applyTemplate(template.content)}>
                  <FileText />
                  <span className="min-w-0 break-words">{template.name}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-auto min-h-9 rounded-s-none border-s-0"
                  aria-label={t("Excluir o modelo {name}", { name: template.name })}
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      try {
                        const result = await deleteQuoteTemplate(shopId, template.id)
                        if (!result.ok) {
                          toast.error(t(result.error))
                          return
                        }
                        toast.success(t("Modelo excluído."), {
                          action: {
                            label: t("Desfazer"),
                            onClick: () =>
                              saveQuoteTemplate(shopId, template.name, template.content).then(() => router.refresh()),
                          },
                        })
                        router.refresh()
                      } catch {
                        toast.error(t("Não foi possível salvar. Tente de novo."))
                      }
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
            {starters.map((starter) => (
              <li key={starter.id}>
                <Button type="button" variant="secondary" className="h-auto min-h-9 whitespace-normal" onClick={() => applyTemplate(translateStarter(starter, t))}>
                  {t(starter.content.title)}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-5">
        <FormField label={t("Título")} error={error("title")}>
          {(field) => <Input {...field} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />}
        </FormField>
        <FormField label={t("Plano para o carro")} hint={t("O que será feito, por quê e em que ordem.")} error={error("plan")}>
          {(field) => <Textarea {...field} rows={4} maxLength={3000} value={plan} onChange={(e) => setPlan(e.target.value)} />}
        </FormField>
      </section>

      {section("service", t("Serviços"), t("Adicionar serviço"))}
      {section("part", t("Peças"), t("Adicionar peça"))}
      {errors.items && <FieldError>{t(errors.items)}</FieldError>}

      <section className="grid gap-5 sm:grid-cols-3">
        <FormField label={t("Prazo em dias (opcional)")} error={error("executionDays")}>
          {(field) => <Input {...field} type="number" inputMode="numeric" min={1} value={executionDays} onChange={(e) => setExecutionDays(e.target.value)} />}
        </FormField>
        <FormField label={t("Garantia em dias (opcional)")} error={error("warrantyDays")}>
          {(field) => <Input {...field} type="number" inputMode="numeric" min={1} value={warrantyDays} onChange={(e) => setWarrantyDays(e.target.value)} />}
        </FormField>
        <FormField label={t("Válido até")} error={error("validUntil")}>
          {(field) => <Input {...field} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />}
        </FormField>
      </section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur">
        <div>
          <p className="text-lg font-bold tabular-nums text-foreground">{t("Total {total}", { total: money(totals.total) })}</p>
          <p className="text-sm tabular-nums text-muted-foreground">
            {t("Serviços {services}, peças {parts}", { services: money(totals.services), parts: money(totals.parts) })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setNaming(title)}>
            {t("Guardar como modelo")}
          </Button>
          {quote.status === "requested" && (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => save(false)}>
              {t("Salvar rascunho")}
            </Button>
          )}
          <Button type="button" disabled={pending} onClick={() => save(true)}>
            {pending && <Spinner />}
            {quote.status === "requested" ? t("Enviar ao cliente") : t("Enviar nova versão")}
          </Button>
        </div>
      </div>

      <Dialog open={naming !== null} onOpenChange={(open) => !open && setNaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Guardar como modelo")}</DialogTitle>
            <DialogDescription>
              {t("Guarda o plano, os serviços, as peças e os valores para os próximos orçamentos. Um modelo com o mesmo nome é substituído.")}
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              const name = naming ?? ""
              run(() => saveQuoteTemplate(shopId, name, content()), t("Modelo guardado."))
              setNaming(null)
            }}
          >
            <FormField label={t("Nome do modelo")}>
              {(field) => <Input {...field} required maxLength={80} value={naming ?? ""} onChange={(e) => setNaming(e.target.value)} />}
            </FormField>
            <Button type="submit" className="self-end">
              {t("Guardar")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
