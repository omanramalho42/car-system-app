import type { PDFDocumentProxy } from "pdfjs-dist"
import { repairTextItems } from "./glyphs"

/** Carregado so quando ha um manual para ler, para nao pesar nas outras telas. */
async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist")
  pdfjs.GlobalWorkerOptions.workerSrc ||= new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()
  return pdfjs
}

export async function openPdf(file: Blob): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfJs()
  return pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise
}

export async function extractPages(file: Blob, onProgress: (ratio: number) => void) {
  const doc = await openPdf(file)
  try {
    const pages: string[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      repairTextItems(content.items)
      let text = ""
      for (const item of content.items) {
        if ("str" in item) text += item.str + (item.hasEOL ? " " : "")
      }
      pages.push(text.replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, " ").trim())
      page.cleanup()
      onProgress(n / doc.numPages)
    }
    return pages
  } finally {
    await doc.destroy()
  }
}
