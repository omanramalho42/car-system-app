import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages"

export const ACCEPTED_FILES = "image/*,application/pdf"
const MAX_SIDE = 1568
const MAX_PDF_BYTES = 2.5 * 1024 * 1024

export type AttachmentError = "unsupported" | "pdf_too_large" | "unreadable"

export class AttachmentFailure extends Error {
  constructor(public code: AttachmentError) {
    super(code)
  }
}

async function toBase64(blob: Blob) {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  return url.slice(url.indexOf(",") + 1)
}

/** Fotos de celular são reduzidas antes do envio: a hospedagem recusa pedidos grandes. */
async function shrinkImage(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext("2d")!
  context.fillStyle = "#fff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82))
  if (!blob) throw new AttachmentFailure("unreadable")
  return blob
}

export async function toContentBlock(file: File): Promise<BetaContentBlockParam> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) throw new AttachmentFailure("pdf_too_large")
    return {
      type: "document",
      title: file.name,
      source: { type: "base64", media_type: "application/pdf", data: await toBase64(file) },
    }
  }
  if (!file.type.startsWith("image/")) throw new AttachmentFailure("unsupported")
  try {
    const data = await toBase64(await shrinkImage(file))
    return { type: "image", source: { type: "base64", media_type: "image/jpeg", data } }
  } catch {
    throw new AttachmentFailure("unreadable")
  }
}
