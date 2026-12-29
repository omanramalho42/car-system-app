"use client"

import { useState } from "react"
import { ImageOff, Pencil, Play, Plus, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useI18n } from "@/lib/i18n"
import { deleteCatalogItem, setCatalogItemActive } from "@/lib/shops/actions"
import { formatPrice } from "@/lib/shops/format"
import type { MediaDriver } from "@/lib/shops/media"
import type { CatalogItem, ShopWithCatalog } from "@/lib/shops/queries"
import { specialtyLabel } from "@/lib/shops/specialties"
import { ConfirmDialog } from "./confirm-dialog"
import { ItemDialog } from "./item-dialog"
import { useAction } from "./use-action"

export function CatalogManager({ shop, driver }: { shop: ShopWithCatalog; driver: MediaDriver }) {
  const i18n = useI18n()
  const { t } = i18n
  const [editing, setEditing] = useState<CatalogItem | "new" | null>(null)
  const [deleting, setDeleting] = useState<CatalogItem | null>(null)
  const { pending, run } = useAction()

  return (
    <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {shop.items.length === 0
          ? t("Cadastre o primeiro serviço ou produto para poder publicar a loja.")
          : t("Itens desligados ficam guardados, mas os clientes não veem.")}
      </p>
      <Button onClick={() => setEditing("new")}>
        <Plus />
        {t("Novo item")}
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
              <p className="text-sm text-muted-foreground">{t(specialtyLabel(item.specialty))}</p>
              <p className="text-sm tabular-nums text-foreground">{formatPrice(item, i18n)}</p>
            </div>
            <Badge variant="secondary">{item.kind === "service" ? t("Serviço") : t("Produto")}</Badge>
            <div className="flex items-center gap-1">
              <Switch
                className="me-2"
                aria-label={t("Mostrar {name} aos clientes", { name: item.name })}
                checked={item.active}
                disabled={pending}
                onCheckedChange={(active) =>
                  run(
                    () => setCatalogItemActive(shop.id, item.id, active),
                    active ? t("Item visível para os clientes.") : t("Item escondido.")
                  )
                }
              />
              <Button variant="ghost" size="icon" aria-label={t("Editar {name}", { name: item.name })} onClick={() => setEditing(item)}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon" aria-label={t("Excluir {name}", { name: item.name })} onClick={() => setDeleting(item)}>
                <Trash2 />
              </Button>
            </div>
          </li>
        )
      })}
    </ul>

      {editing && (
        <ItemDialog
          shopId={shop.id}
          shopSpecialties={shop.specialties.map((s) => s.specialty)}
          item={editing === "new" ? null : editing}
          driver={driver}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={t("Excluir {name}?", { name: deleting.name })}
          description={t("As fotos e o vídeo também são apagados, e não dá para desfazer. Para só esconder dos clientes, desligue o item.")}
          onConfirm={() => run(() => deleteCatalogItem(shop.id, deleting.id), t("Item excluído."))}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
