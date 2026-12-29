"use client"

import { useEffect, useRef, useState } from "react"
import { BookOpen, Download, ExternalLink, Loader2, MoreVertical, RefreshCw, Search, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { manualKey, manualManager, useManualState, type ManualVehicle } from "@/lib/manual/manager"
import { findOfficialPage, manualSearchUrl } from "@/lib/manual/pages"
import { readManualFile, type StoredManual } from "@/lib/manual/storage"
import { ManualReader } from "./manual-reader"
import { msg, useI18n } from "@/lib/i18n"
import type { Translator } from "@/lib/i18n/translator"
import { cn } from "@/lib/utils"

interface Props {
  vehicle: ManualVehicle
  query: string
  onQueryChange: (query: string) => void
}

async function saveToDevice(manual: StoredManual, t: Translator["t"]) {
  const file = await readManualFile(manual.key).catch(() => undefined)
  if (!file) {
    toast.error(t("O arquivo do manual não está mais guardado"))
    return
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = `${t("Manual {vehicle}", { vehicle: manual.title })}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function VehicleManual({ vehicle, query, onQueryChange }: Props) {
  const { t, locale, formatNumber } = useI18n()
  const key = manualKey(vehicle)
  const state = useManualState(key)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const officialPage = findOfficialPage(vehicle.makeName, locale)
  const name = `${vehicle.makeName} ${vehicle.modelName} ${vehicle.year}`

  useEffect(() => {
    manualManager.check(vehicle)
  }, [key])

  const chooseFile = () => fileInputRef.current?.click()

  const upload = async (file: File | undefined) => {
    if (!file) return
    try {
      await manualManager.upload(vehicle, file)
    } catch (error) {
      toast.error(t(error instanceof Error ? error.message : msg("Não foi possível ler este arquivo")))
    }
  }

  const uploadArea = (
    <div
      className={cn(
        "flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 transition-colors",
        dragging ? "border-primary bg-primary/10" : "border-border"
      )}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        upload(e.dataTransfer.files[0])
      }}
    >
      <Button variant={state.status === "missing" ? "default" : "outline"} className="gap-2" onClick={chooseFile}>
        <Upload className="h-4 w-4" />
        {t("Enviar meu PDF")}
      </Button>
      <p className="hidden text-xs text-muted-foreground pointer-fine:block">{t("ou arraste o arquivo para cá")}</p>
    </div>
  )

  return (
    <section aria-label={t("Manual do proprietário")}>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        aria-label={t("Arquivo PDF do manual")}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          upload(file)
        }}
      />

      {state.status === "ready" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-base font-bold text-foreground">{state.manual.title}</h2>
              <p className="text-sm text-muted-foreground">
                {[
                  state.manual.origin === "official" ? t("Manual oficial") : t("Enviado por você"),
                  t("{count} páginas", { count: state.manual.pages.length }),
                  `${formatNumber(state.manual.size / 1024 / 1024, { maximumFractionDigits: 1 })} MB`,
                  state.manual.language === "en" && t("em inglês (pesquise em português)"),
                  state.manual.language === "pt" && locale !== "pt-BR" && t("em português"),
                  state.manual.note && t(state.manual.note),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button className="gap-2" aria-label={t("Baixar PDF")} onClick={() => saveToDevice(state.manual, t)}>
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">{t("Baixar PDF")}</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t("Mais opções do manual")}>
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={chooseFile}>
                    <Upload className="h-4 w-4" />
                    {t("Trocar por outro PDF")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      manualManager
                        .remove(vehicle)
                        .then(() => toast.success(t("Manual removido deste aparelho")))
                        .catch(() => toast.error(t("Não foi possível remover o manual")))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("Remover deste aparelho")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <ManualReader manual={state.manual} query={query} onQueryChange={onQueryChange} />
        </div>
      )}

      {state.status === "checking" && (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      )}

      {(state.status === "downloading" || state.status === "indexing") && (
        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-10 text-center" aria-live="polite">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="font-medium text-foreground">
            {state.status === "downloading" ? t("Baixando o manual") : t("Preparando a pesquisa")}
          </p>
          {state.ratio !== null && <Progress value={state.ratio * 100} />}
          <p className="text-sm text-muted-foreground">{t("Você pode continuar usando o app enquanto isso.")}</p>
        </div>
      )}

      {(state.status === "available" || state.status === "missing" || state.status === "error") && (
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-8 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground" />
          <div>
            <h2 className="font-bold text-foreground">
              {state.status === "available" && t("Manual do {vehicle}", { vehicle: name })}
              {state.status === "missing" && t("Ainda não temos este manual")}
              {state.status === "error" && t("O manual não foi baixado")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {state.status === "available" && t("Baixe o manual oficial para consultar e pesquisar aqui, mesmo sem internet.")}
              {state.status === "missing" &&
                t("Ainda não encontramos o PDF oficial do {vehicle}. Baixe o arquivo em um destes sites e envie aqui para pesquisar nele.", {
                  vehicle: name,
                })}
              {state.status === "error" && t(state.message)}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {state.status === "available" && (
              <Button className="gap-2" onClick={() => manualManager.download(vehicle)}>
                <Download className="h-4 w-4" />
                {t("Baixar manual")}
              </Button>
            )}
            {state.status === "error" && (
              <Button className="gap-2" onClick={() => manualManager.download(vehicle)}>
                <RefreshCw className="h-4 w-4" />
                {t("Tentar de novo")}
              </Button>
            )}
            {state.status === "error" && state.sourceUrl && (
              <Button variant="outline" className="gap-2" asChild>
                <a href={state.sourceUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  {t("Abrir PDF oficial")}
                </a>
              </Button>
            )}
            {(state.status === "missing" || (state.status === "error" && !state.sourceUrl)) && (
              <>
                <Button variant="outline" className="gap-2" asChild>
                  <a href={manualSearchUrl(vehicle)} target="_blank" rel="noopener noreferrer">
                    <Search className="h-4 w-4" />
                    {t("Procurar na internet")}
                  </a>
                </Button>
                {officialPage && (
                  <Button variant="outline" className="gap-2" asChild>
                    <a href={officialPage} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" />
                      {t("Abrir site da {make}", { make: vehicle.makeName })}
                    </a>
                  </Button>
                )}
              </>
            )}
          </div>
          {uploadArea}
        </div>
      )}
    </section>
  )
}
