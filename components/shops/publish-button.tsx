"use client"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"
import { setShopPublished } from "@/lib/shops/actions"
import { useAction } from "./use-action"

export function PublishButton({ shopId, published }: { shopId: string; published: boolean }) {
  const { t } = useI18n()
  const { pending, run } = useAction()
  return (
    <Button
      variant={published ? "secondary" : "default"}
      disabled={pending}
      onClick={() =>
        run(() => setShopPublished(shopId, !published), published ? t("Loja fora do mapa.") : t("Loja publicada no mapa."))
      }
    >
      {published ? t("Tirar do mapa") : t("Publicar no mapa")}
    </Button>
  )
}
