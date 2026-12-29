import { ThemeEditor } from "@/components/shops/theme-editor"
import { requireOwnedShop } from "@/lib/shops/access"
import { mediaDriver } from "@/lib/shops/media"

export default async function AppearancePage({ params }: { params: Promise<{ id: string }> }) {
  return <ThemeEditor shop={await requireOwnedShop((await params).id)} driver={mediaDriver()} />
}
