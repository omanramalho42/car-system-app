"use client"

import { useEffect, useRef } from "react"
import { BookOpen, Download, ExternalLink, Loader2, MoreVertical, RefreshCw, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { findManualPage, findManualSources } from "@/lib/manual/catalog"
import { manualKey, manualManager, useManualState, type ManualVehicle } from "@/lib/manual/manager"
import { readManualFile, type StoredManual } from "@/lib/manual/storage"
import { ManualReader } from "./manual-reader"

interface Props {
  vehicle: ManualVehicle
  query: string
  onQueryChange: (query: string) => void
}

const formatSize = (bytes: number) =>
  `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`

async function saveToDevice(manual: StoredManual) {
  const file = await readManualFile(manual.key).catch(() => undefined)
  if (!file) {
    toast.error("O arquivo do manual não está mais guardado")
    return
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = `Manual ${manual.title}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function VehicleManual({ vehicle, query, onQueryChange }: Props) {
  const key = manualKey(vehicle)
  const state = useManualState(key)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const page = findManualPage(vehicle)
  const [source] = findManualSources(vehicle)
  const name = `${vehicle.makeName} ${vehicle.modelName} ${vehicle.year}`

  useEffect(() => {
    manualManager.check(vehicle)
  }, [key])

  const chooseFile = () => fileInputRef.current?.click()

  const uploadButton = (
    <Button variant="outline" className="gap-2" onClick={chooseFile}>
      <Upload className="h-4 w-4" />
      Enviar meu PDF
    </Button>
  )
  const pageLink = (
    <Button variant="outline" className="gap-2" asChild>
      <a href={page.url} target="_blank" rel="noopener noreferrer">
        <ExternalLink className="h-4 w-4" />
        {page.official ? `Abrir site da ${vehicle.makeName}` : "Procurar na internet"}
      </a>
    </Button>
  )

  return (
    <section aria-label="Manual do proprietário">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        aria-label="Arquivo PDF do manual"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (!file) return
          try {
            await manualManager.upload(vehicle, file)
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Não foi possível ler este arquivo")
          }
        }}
      />

      {state.status === "ready" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-base font-bold text-foreground">{state.manual.title}</h2>
              <p className="text-sm text-muted-foreground">
                {[
                  state.manual.origin === "official" ? "Manual oficial" : "Enviado por você",
                  `${state.manual.pages.length} páginas`,
                  formatSize(state.manual.size),
                  state.manual.language === "en" && "em inglês (pesquise em português)",
                  state.manual.note,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button className="gap-2" aria-label="Baixar PDF" onClick={() => saveToDevice(state.manual)}>
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Baixar PDF</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Mais opções do manual">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={chooseFile}>
                    <Upload className="h-4 w-4" />
                    Trocar por outro PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      manualManager
                        .remove(vehicle)
                        .then(() => toast.success("Manual removido deste aparelho"))
                        .catch(() => toast.error("Não foi possível remover o manual"))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    Remover deste aparelho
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
            {state.status === "downloading" ? "Baixando o manual" : "Preparando a pesquisa"}
          </p>
          {state.ratio !== null && <Progress value={state.ratio * 100} />}
          <p className="text-sm text-muted-foreground">Você pode continuar usando o app enquanto isso.</p>
        </div>
      )}

      {(state.status === "available" || state.status === "missing" || state.status === "error") && (
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-8 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground" />
          <div>
            <h2 className="font-bold text-foreground">
              {state.status === "available" && `Manual do ${name}`}
              {state.status === "missing" && "Ainda não temos este manual"}
              {state.status === "error" && "O manual não foi baixado"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {state.status === "available" && "Baixe o manual oficial para consultar e pesquisar aqui, mesmo sem internet."}
              {state.status === "missing" &&
                `Não encontramos um PDF oficial do ${name}. Pegue o arquivo no site e envie aqui para pesquisar nele.`}
              {state.status === "error" && state.message}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {state.status === "available" && (
              <Button className="gap-2" onClick={() => manualManager.download(vehicle)}>
                <Download className="h-4 w-4" />
                Baixar manual
              </Button>
            )}
            {state.status === "error" && (
              <Button className="gap-2" onClick={() => manualManager.download(vehicle)}>
                <RefreshCw className="h-4 w-4" />
                Tentar de novo
              </Button>
            )}
            {state.status === "error" && source && (
              <Button variant="outline" className="gap-2" asChild>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  Abrir PDF oficial
                </a>
              </Button>
            )}
            {(state.status === "missing" || (state.status === "error" && !source)) && pageLink}
            {uploadButton}
          </div>
        </div>
      )}
    </section>
  )
}
