import { upload } from "@vercel/blob/client"
import type { MediaDriver } from "./media"
import { maxBytes, mediaFolder, mediaRule } from "./media-rules"

const ENDPOINT = "/api/shop-media/upload"

export interface UploadedMedia {
  kind: "image" | "video"
  url: string
}

export async function uploadShopMedia(shopId: string, file: File, driver: MediaDriver): Promise<UploadedMedia> {
  const rule = mediaRule(file.type)
  if (!rule) throw new Error(`${file.name}: use JPG, PNG, WebP, MP4, WebM ou MOV.`)
  const limit = maxBytes(rule.kind)
  if (file.size > limit) throw new Error(`${file.name}: o limite é ${limit / 1024 / 1024} MB.`)
  const pathname = `${mediaFolder(shopId)}${rule.kind}.${rule.extension}`

  if (driver === "blob") {
    // Vai direto do navegador para o Blob, porque uma função do Vercel só recebe até 4,5 MB.
    const blob = await upload(pathname, file, {
      access: "public",
      handleUploadUrl: ENDPOINT,
      contentType: file.type,
      clientPayload: file.type,
      multipart: rule.kind === "video",
    })
    return { kind: rule.kind, url: blob.url }
  }

  const response = await fetch(`${ENDPOINT}?${new URLSearchParams({ pathname })}`, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error)
  return { kind: rule.kind, url: body.url }
}
