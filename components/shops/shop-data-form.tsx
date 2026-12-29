"use client"

import { toast } from "sonner"
import { useI18n } from "@/lib/i18n"
import { updateShop } from "@/lib/shops/actions"
import type { ShopWithCatalog } from "@/lib/shops/queries"
import { ShopForm } from "./shop-form"

export function ShopDataForm({ shop }: { shop: ShopWithCatalog }) {
  const { t } = useI18n()
  return (
    <div className="max-w-4xl">
      <ShopForm
        submitLabel={t("Salvar dados")}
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
          if (result.ok) toast.success(t("Dados salvos."))
          return result
        }}
      />
    </div>
  )
}
