"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { ClipboardList, ExternalLink, ImageOff, Pencil, Play, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ShopReviewsTab } from "@/components/reviews/shop-reviews-tab"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  deleteCatalogItem,
  setCatalogItemActive,
  setShopPublished,
  updateShop,
  type ActionResult,
} from "@/lib/shops/actions"
import { formatCnpj } from "@/lib/shops/cnpj"
import { formatPrice } from "@/lib/shops/format"
import type { MediaDriver } from "@/lib/shops/media"
import type { CatalogItem, ShopWithCatalog } from "@/lib/shops/queries"
import { specialtyLabel } from "@/lib/shops/specialties"
import type { PendingVisit, Review } from "@/lib/reviews/queries"
import { ItemDialog } from "./item-dialog"
import { ShopForm } from "./shop-form"

export function ShopPanel({
  shop,
  driver,
  newQuotes,
  reviews,
  visits,
}: {
  shop: ShopWithCatalog
  driver: MediaDriver
  newQuotes: number
  reviews: Review[]
  visits: PendingVisit[]
}) {
  const [editing, setEditing] = useState<CatalogItem | "new" | null>(null)
  const [deleting, setDeleting] = useState<CatalogItem | null>(null)
  const [pending, startTransition] = useTransition()

  function run(action: () => Promise<ActionResult>, success: string) {
    startTransition(async () => {
      try {
        const result = await action()
        if (result.ok) toast.success(success)
        else toast.error(result.error)
      } catch {
        toast.error("Não foi possível salvar. Tente de novo.")
      }
    })
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-foreground">{shop.name}</h1>
          <p className="text-sm text-muted-foreground">
            {shop.legalName}, CNPJ {formatCnpj(shop.cnpj)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline">
            <Link href={`/minha-loja/${shop.id}/orcamentos`}>
              <ClipboardList />
              Orçamentos
              {newQuotes > 0 && <Badge aria-label={`${newQuotes} sem resposta`}>{newQuotes}</Badge>}
            </Link>
          </Button>
          {shop.published && (
            <Button asChild variant="outline">
              <Link href={`/lojas/${shop.slug}`}>
                <ExternalLink />
                Ver página
              </Link>
            </Button>
          )}
          <Button
            variant={shop.published ? "secondary" : "default"}
            disabled={pending}
            onClick={() =>
              run(
                () => setShopPublished(shop.id, !shop.published),
                shop.published ? "Loja fora do mapa." : "Loja publicada no mapa."
              )
            }
          >
            {shop.published ? "Tirar do mapa" : "Publicar no mapa"}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="catalog">
        <TabsList className="mb-6">
          <TabsTrigger value="catalog">Catálogo</TabsTrigger>
          <TabsTrigger value="reviews">Avaliações</TabsTrigger>
          <TabsTrigger value="data">Dados da loja</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {shop.items.length === 0
                ? "Cadastre o primeiro serviço ou produto para poder publicar a loja."
                : "Itens desligados ficam guardados, mas os clientes não veem."}
            </p>
            <Button onClick={() => setEditing("new")}>
              <Plus />
              Novo item
            </Button>
          </div>
          <ul className="flex flex-col gap-3">
            {shop.items.map((item) => {
              const [cover] = item.media
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-3">
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary text-muted-foreground">
                    {!cover ? (
                      <ImageOff className="size-5" />
                    ) : cover.kind === "image" ? (
                      <img src={cover.url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Play className="size-5" />
                    )}
                  </div>
                  <div className="min-w-40 flex-1">
                    <p className="break-words font-medium text-foreground">{item.name}</p>
                    <p className="text-sm text-muted-foreground">{specialtyLabel(item.specialty)}</p>
                    <p className="text-sm tabular-nums text-foreground">{formatPrice(item)}</p>
                  </div>
                  <Badge variant="secondary">{item.kind === "service" ? "Serviço" : "Produto"}</Badge>
                  <div className="flex items-center gap-1">
                    <Switch
                      className="mr-2"
                      aria-label={`Mostrar ${item.name} aos clientes`}
                      checked={item.active}
                      disabled={pending}
                      onCheckedChange={(active) =>
                        run(
                          () => setCatalogItemActive(shop.id, item.id, active),
                          active ? "Item visível para os clientes." : "Item escondido."
                        )
                      }
                    />
                    <Button variant="ghost" size="icon" aria-label={`Editar ${item.name}`} onClick={() => setEditing(item)}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${item.name}`} onClick={() => setDeleting(item)}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </TabsContent>

        <TabsContent value="reviews">
          <ShopReviewsTab
            shop={{ id: shop.id, name: shop.name }}
            items={shop.items.map(({ id, name }) => ({ id, name }))}
            reviews={reviews}
            visits={visits}
          />
        </TabsContent>

        <TabsContent value="data">
          <ShopForm
            submitLabel="Salvar dados"
            initial={{
              name: shop.name,
              description: shop.description,
              phone: shop.phone,
              whatsapp: shop.whatsapp ?? "",
              zip: shop.zip,
              street: shop.street,
              number: shop.number,
              complement: shop.complement ?? "",
              district: shop.district,
              city: shop.city,
              state: shop.state,
              point: { lat: shop.lat, lng: shop.lng },
              openingHours: shop.openingHours,
              specialties: shop.specialties.map((s) => s.specialty),
            }}
            onSubmit={async (input) => {
              const result = await updateShop(shop.id, input)
              if (result.ok) toast.success("Dados salvos.")
              return result
            }}
          />
        </TabsContent>
      </Tabs>

      {editing && (
        <ItemDialog
          shopId={shop.id}
          shopSpecialties={shop.specialties.map((s) => s.specialty)}
          item={editing === "new" ? null : editing}
          driver={driver}
          onClose={() => setEditing(null)}
        />
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              As fotos e o vídeo também são apagados, e não dá para desfazer. Para só esconder dos clientes, desligue o item.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && run(() => deleteCatalogItem(shop.id, deleting.id), "Item excluído.")}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
