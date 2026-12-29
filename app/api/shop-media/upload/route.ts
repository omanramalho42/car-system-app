import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { getCurrentUser } from "@/lib/auth"
import { LOCAL_MEDIA_URL, localMediaRoot, mediaDriver } from "@/lib/shops/media"
import { maxBytes, mediaFolder, mediaRule } from "@/lib/shops/media-rules"
import { getOwnedShop } from "@/lib/shops/queries"

const fail = (error: string, status: number) => Response.json({ error }, { status })

/** Confere o dono pela pasta do arquivo, que sempre começa com lojas/<id da loja>/. */
async function ownsFolder(pathname: string) {
  const user = await getCurrentUser()
  const shopId = pathname.split("/")[1] ?? ""
  if (!user || pathname.includes("..") || !pathname.startsWith(mediaFolder(shopId))) return false
  return Boolean(await getOwnedShop(shopId, user.id))
}

export async function POST(request: Request) {
  const driver = mediaDriver()

  if (driver === "blob") {
    try {
      const result = await handleUpload({
        body: (await request.json()) as HandleUploadBody,
        request,
        onBeforeGenerateToken: async (pathname, contentType) => {
          const rule = mediaRule(contentType ?? "")
          if (!rule) throw new Error("Formato não aceito.")
          if (!(await ownsFolder(pathname))) throw new Error("Sem acesso a esta loja.")
          return {
            allowedContentTypes: [contentType!],
            maximumSizeInBytes: maxBytes(rule.kind),
            addRandomSuffix: true,
          }
        },
      })
      return Response.json(result)
    } catch (error) {
      return fail((error as Error).message, 400)
    }
  }

  if (driver === "local") {
    const pathname = new URL(request.url).searchParams.get("pathname") ?? ""
    const rule = mediaRule(request.headers.get("content-type") ?? "")
    if (!rule) return fail("Formato não aceito.", 400)
    if (!(await ownsFolder(pathname))) return fail("Sem acesso a esta loja.", 403)
    const bytes = Buffer.from(await request.arrayBuffer())
    if (bytes.length > maxBytes(rule.kind)) return fail("Arquivo grande demais.", 413)
    const file = `${mediaFolder(pathname.split("/")[1])}${randomUUID()}.${rule.extension}`
    const target = path.join(localMediaRoot, file)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, bytes)
    return Response.json({ url: LOCAL_MEDIA_URL + file })
  }

  return fail("O envio de fotos e vídeos ainda não está configurado.", 503)
}
