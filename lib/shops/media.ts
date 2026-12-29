import "server-only"
import { unlink } from "node:fs/promises"
import path from "node:path"
import { del } from "@vercel/blob"
import { mediaFolder } from "./media-rules"

export type MediaDriver = "blob" | "local" | "none"

export function mediaDriver(): MediaDriver {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob"
  if (process.env.MEDIA_DRIVER === "local" && !process.env.VERCEL) return "local"
  return "none"
}

export const localMediaRoot = path.join(process.cwd(), ".data", "media")
export const LOCAL_MEDIA_URL = "/api/shop-media/local/"

/** O token tem o formato vercel_blob_rw_<loja>_<segredo>, e <loja> é o começo do endereço público. */
function blobOrigin() {
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3] ?? ""
  return `https://${storeId.toLowerCase()}.public.blob.vercel-storage.com`
}

/** Só aceita arquivos que esta loja enviou, nunca um endereço externo colado na requisição. */
export function isShopMediaUrl(url: string, shopId: string) {
  if (url.includes("..")) return false
  const driver = mediaDriver()
  if (driver === "local") return url.startsWith(LOCAL_MEDIA_URL + mediaFolder(shopId))
  if (driver === "blob") {
    try {
      const parsed = new URL(url)
      return parsed.origin === blobOrigin() && parsed.pathname.startsWith(`/${mediaFolder(shopId)}`)
    } catch {
      return false
    }
  }
  return false
}

/** Falhar em apagar um arquivo não deve desfazer uma alteração que já foi salva. */
export async function deleteMedia(urls: string[]) {
  if (urls.length === 0) return
  try {
    if (mediaDriver() === "blob") await del(urls)
    else if (mediaDriver() === "local") {
      await Promise.all(urls.map((url) => unlink(path.join(localMediaRoot, url.slice(LOCAL_MEDIA_URL.length)))))
    }
  } catch (error) {
    console.error("Não foi possível apagar mídias antigas", error)
  }
}
