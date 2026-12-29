"use client"

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Search, X, ZoomIn, ZoomOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { openPdf } from "@/lib/manual/pdf"
import { parseQuery, searchManual } from "@/lib/manual/search"
import { readManualFile, type StoredManual } from "@/lib/manual/storage"
import { ManualPageView } from "./manual-page-view"
import { msg, useI18n } from "@/lib/i18n"

const TOPICS = [
  msg("Óleo do motor"),
  msg("Calibragem"),
  msg("Fusíveis"),
  msg("Bateria"),
  msg("Luz de advertência"),
  msg("Estepe"),
  msg("Manutenção"),
]
const RESULTS_STEP = 20

interface Props {
  manual: StoredManual
  query: string
  onQueryChange: (query: string) => void
}

export function ManualReader({ manual, query, onQueryChange }: Props) {
  const { t } = useI18n()
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [openFailed, setOpenFailed] = useState(false)
  const [page, setPage] = useState(1)
  const [pageInput, setPageInput] = useState("1")
  const [zoom, setZoom] = useState(1)
  const [shown, setShown] = useState(RESULTS_STEP)
  /** No celular so cabe uma coisa por vez: a lista de resultados ou a pagina. */
  const [mobileView, setMobileView] = useState<"results" | "page">("results")
  const viewerRef = useRef<HTMLDivElement>(null)

  const deferredQuery = useDeferredValue(query)
  const concepts = useMemo(() => parseQuery(deferredQuery), [deferredQuery])
  const results = useMemo(() => searchManual(manual.pages, deferredQuery), [manual, deferredQuery])
  const searching = concepts.length > 0
  const hasText = useMemo(() => manual.pages.some((p) => p.length > 0), [manual])

  useEffect(() => {
    let cancelled = false
    let opened: PDFDocumentProxy | undefined
    setDoc(null)
    setOpenFailed(false)
    goToPage(1)
    readManualFile(manual.key)
      .then(async (file) => {
        if (!file) throw new Error("Arquivo ausente")
        const pdf = await openPdf(file)
        if (cancelled) return void pdf.destroy()
        opened = pdf
        setDoc(pdf)
      })
      .catch(() => !cancelled && setOpenFailed(true))
    return () => {
      cancelled = true
      opened?.destroy()
    }
  }, [manual])

  useEffect(() => {
    setShown(RESULTS_STEP)
    setMobileView("results")
    // Ja abre a pagina mais provavel ao lado da lista.
    if (results.length > 0) goToPage(results[0].page)
  }, [results])

  function goToPage(next: number) {
    const target = Math.min(Math.max(1, next), manual.pages.length)
    setPage(target)
    setPageInput(String(target))
    viewerRef.current?.scrollTo({ top: 0 })
  }

  const showResultsOnMobile = searching && mobileView === "results"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t("Pesquisar no manual")}
            placeholder={t("Pesquisar no manual, por exemplo: óleo do motor")}
            value={query}
            disabled={!hasText}
            onChange={(e) => onQueryChange(e.target.value)}
            className="h-11 bg-input ps-10 pe-10 text-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label={t("Limpar pesquisa")}
              onClick={() => onQueryChange("")}
              className="absolute end-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {hasText ? (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
            {TOPICS.map((source) => t(source)).map((topic) => (
              <button
                key={topic}
                type="button"
                aria-pressed={query === topic}
                onClick={() => onQueryChange(topic)}
                className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors sm:text-sm ${
                  query === topic
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("Este PDF é formado só por imagens, então a pesquisa não funciona nele. Você ainda pode folhear as páginas.")}
          </p>
        )}
      </div>

      <div className={`grid gap-4 ${searching ? "lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]" : ""}`}>
        {searching && (
          <div className={`${showResultsOnMobile ? "" : "hidden"} min-w-0 lg:block`}>
            <p aria-live="polite" className="mb-2 text-sm text-muted-foreground">
              {results.length === 0
                ? t("Nada encontrado. Tente uma palavra mais simples.")
                : t("{count} páginas encontradas", { count: results.length })}
            </p>
            <ul className="flex flex-col gap-2 lg:max-h-[70vh] lg:overflow-y-auto lg:pe-1">
              {results.slice(0, shown).map((result) => (
                <li key={result.page}>
                  <button
                    type="button"
                    aria-current={result.page === page}
                    onClick={() => {
                      goToPage(result.page)
                      setMobileView("page")
                    }}
                    className={`w-full rounded-lg border p-3 text-start transition-colors ${
                      result.page === page ? "border-primary/50 bg-primary/5" : "border-border hover:bg-secondary"
                    }`}
                  >
                    <span className="text-xs font-semibold text-primary">{t("Página {page}", { page: result.page })}</span>
                    <span className="mt-1 block break-words text-sm leading-relaxed text-muted-foreground">
                      {result.snippet.map((part, i) =>
                        part.hit ? (
                          <mark key={i} className="rounded-sm bg-accent/25 text-foreground">
                            {part.text}
                          </mark>
                        ) : (
                          <span key={i}>{part.text}</span>
                        )
                      )}
                    </span>
                  </button>
                </li>
              ))}
              {results.length > shown && (
                <li>
                  <Button variant="ghost" className="w-full" onClick={() => setShown(shown + RESULTS_STEP)}>
                    {t("Mostrar mais resultados")}
                  </Button>
                </li>
              )}
            </ul>
          </div>
        )}

        <div className={`${showResultsOnMobile ? "hidden" : ""} min-w-0 lg:block`}>
          {searching && (
            <Button variant="ghost" size="sm" className="mb-2 gap-2 lg:hidden" onClick={() => setMobileView("results")}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {t("Voltar aos resultados")}
            </Button>
          )}
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/50 p-1.5">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label={t("Página anterior")} disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                </Button>
                <form
                  className="flex items-center gap-1.5 text-sm text-muted-foreground"
                  onSubmit={(e) => {
                    e.preventDefault()
                    goToPage(Number(pageInput) || page)
                  }}
                >
                  <Input
                    aria-label={t("Ir para a página")}
                    inputMode="numeric"
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
                    onBlur={() => goToPage(Number(pageInput) || page)}
                    className="h-8 w-14 bg-input text-center text-foreground"
                  />
                  <span className="whitespace-nowrap">{t("de {total}", { total: manual.pages.length })}</span>
                </form>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("Próxima página")}
                  disabled={page >= manual.pages.length}
                  onClick={() => goToPage(page + 1)}
                >
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label={t("Diminuir zoom")} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={t("Aumentar zoom")} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}>
                  <ZoomIn className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div ref={viewerRef} className="max-h-[75vh] overflow-y-auto">
              {doc ? (
                <ManualPageView doc={doc} page={page} zoom={zoom} concepts={concepts} />
              ) : (
                <div className="flex h-60 items-center justify-center p-4 text-center text-sm text-muted-foreground">
                  {openFailed ? (
                    t("Não foi possível abrir o manual guardado. Remova e baixe de novo.")
                  ) : (
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
