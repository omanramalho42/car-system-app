import { readFile } from "node:fs/promises"
import path from "node:path"
import { localMediaRoot, mediaDriver } from "@/lib/shops/media"
import { mediaRules } from "@/lib/shops/media-rules"

/** Serve as mídias guardadas em disco. Só existe fora do Vercel, para desenvolvimento. */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (mediaDriver() !== "local") return new Response(null, { status: 404 })
  const target = path.resolve(localMediaRoot, ...(await params).path)
  const type = Object.entries(mediaRules).find(([, rule]) => target.endsWith(`.${rule.extension}`))?.[0]
  if (!type || !target.startsWith(localMediaRoot + path.sep)) return new Response(null, { status: 404 })
  try {
    return new Response(new Uint8Array(await readFile(target)), {
      headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff" },
    })
  } catch {
    return new Response(null, { status: 404 })
  }
}
