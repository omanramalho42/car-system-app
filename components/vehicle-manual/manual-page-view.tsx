"use client"

import { useEffect, useRef, useState } from "react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { Loader2 } from "lucide-react"
import { repairTextItems } from "@/lib/manual/glyphs"
import { findHits, fold } from "@/lib/manual/search"
import { useI18n } from "@/lib/i18n"

interface Props {
  doc: PDFDocumentProxy
  page: number
  zoom: number
  /** Termos da busca, marcados sobre a pagina. */
  concepts: string[][]
}

interface Mark {
  left: number
  top: number
  width: number
  height: number
}

export function ManualPageView({ doc, page, zoom, concepts }: Props) {
  const { t } = useI18n()
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [marks, setMarks] = useState<Mark[]>([])
  const [rendering, setRendering] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!width) return
    let cancelled = false
    let task: { cancel: () => void } | undefined
    setRendering(true)
    setFailed(false)
    setMarks([])

    async function render() {
      const pdfPage = await doc.getPage(page)
      const canvas = canvasRef.current
      if (cancelled || !canvas) return
      const base = pdfPage.getViewport({ scale: 1 })
      const viewport = pdfPage.getViewport({ scale: (width / base.width) * zoom })
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      const current = pdfPage.render({
        canvasContext: canvas.getContext("2d")!,
        viewport,
        transform: [ratio, 0, 0, ratio, 0, 0],
      })
      task = current
      await current.promise
      if (cancelled) return
      setRendering(false)

      const found: Mark[] = []
      if (concepts.length > 0) {
        const content = await pdfPage.getTextContent()
        repairTextItems(content.items)
        const ruler = document.createElement("canvas").getContext("2d")!
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue
          ruler.font = `100px ${content.styles[item.fontName]?.fontFamily ?? "sans-serif"}`
          const height = Math.hypot(item.transform[2], item.transform[3])
          for (const [start, end] of findHits(fold(item.str), concepts, false) ?? []) {
            // O PDF so informa a largura do trecho inteiro; a fonte de reserva da a proporcao de cada parte.
            const measure = (to: number) => ruler.measureText(item.str.slice(0, to)).width
            const unit = item.width / (measure(item.str.length) || 1)
            const x = item.transform[4] + measure(start) * unit
            const w = (measure(end) - measure(start)) * unit
            const y = item.transform[5]
            const [x1, y1, x2, y2] = viewport.convertToViewportRectangle([x, y - height * 0.2, x + w, y + height * 0.9])
            found.push({
              left: Math.min(x1, x2),
              top: Math.min(y1, y2),
              width: Math.abs(x2 - x1),
              height: Math.abs(y2 - y1),
            })
          }
        }
      }
      if (!cancelled) setMarks(found)
    }

    render().catch((error) => {
      if (cancelled) return
      console.error("Falha ao mostrar a pagina do manual", error)
      setRendering(false)
      setFailed(true)
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [doc, page, zoom, width, concepts])

  return (
    <div ref={containerRef} className="relative min-h-[240px] w-full overflow-x-auto">
      <div className="relative w-fit">
        <canvas ref={canvasRef} role="img" aria-label={t("Página {page} do manual", { page })} className="block bg-white" />
        {marks.map((mark, i) => (
          <span key={i} aria-hidden className="absolute rounded-sm bg-yellow-400/45 mix-blend-multiply" style={mark} />
        ))}
      </div>
      {rendering && (
        <div className="absolute inset-0 flex items-start justify-center bg-card/40 pt-24">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      )}
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center bg-card p-4 text-center text-sm text-muted-foreground">
          {t("Não foi possível mostrar esta página. Baixe o PDF para consultá-la.")}
        </p>
      )}
    </div>
  )
}
