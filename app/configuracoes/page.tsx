"use client"

import { Settings, Trash2, Car, Download, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { usePersonalVehicles, vehicleStore } from "@/lib/vehicle-store"
import { toast } from "sonner"

export default function ConfiguracoesPage() {
  const vehicles = usePersonalVehicles()

  const handleExport = () => {
    const data = JSON.stringify(vehicles, null, 2)
    const blob = new Blob([data], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `autogest-backup-${new Date().toISOString().split("T")[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Dados exportados com sucesso!")
  }

  const handleClearAll = () => {
    if (window.confirm("Tem certeza que deseja remover todos os veiculos? Esta acao nao pode ser desfeita.")) {
      vehicles.forEach((v) => {
        vehicleStore.removeVehicle(v.makeId, v.modelId, v.year)
      })
      toast.success("Todos os veiculos foram removidos")
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 lg:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground text-balance">Configuracoes</h1>
        <p className="mt-2 text-muted-foreground">
          Gerencie suas preferencias e dados do aplicativo
        </p>
      </div>

      <div className="space-y-6">
        {/* About */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Info className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Sobre o AutoGest</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            AutoGest e uma plataforma completa para gestao de automoveis. Pesquise veiculos
            utilizando dados oficiais da NHTSA, adicione como veiculos pessoais e
            acompanhe manutencoes, modificacoes, fotos e alertas para manter seu carro
            sempre em dia.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant="outline">NHTSA vPIC API</Badge>
            <Badge variant="outline">Next.js</Badge>
            <Badge variant="outline">React</Badge>
          </div>
        </div>

        {/* Data Management */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Car className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Dados dos Veiculos</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Voce tem <span className="font-bold text-foreground">{vehicles.length}</span>{" "}
            veiculo{vehicles.length !== 1 ? "s" : ""} registrado{vehicles.length !== 1 ? "s" : ""}
          </p>

          <Separator className="my-4" />

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Exportar Dados</p>
                <p className="text-xs text-muted-foreground">
                  Baixar backup dos seus dados em formato JSON
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={handleExport}
                disabled={vehicles.length === 0}
              >
                <Download className="h-4 w-4" />
                Exportar
              </Button>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">
                  Apagar Todos os Dados
                </p>
                <p className="text-xs text-muted-foreground">
                  Remove todos os veiculos e dados associados permanentemente
                </p>
              </div>
              <Button
                variant="destructive"
                size="sm"
                className="gap-2"
                onClick={handleClearAll}
                disabled={vehicles.length === 0}
              >
                <Trash2 className="h-4 w-4" />
                Apagar Tudo
              </Button>
            </div>
          </div>
        </div>

        {/* API Info */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Settings className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Fonte de Dados</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Os dados de veiculos sao fornecidos pela NHTSA (National Highway Traffic
            Safety Administration) atraves da vPIC API (Vehicle Product Information Catalog).
            A API fornece informacoes sobre fabricantes, modelos e tipos de veiculos.
          </p>
          <div className="mt-4">
            <a
              href="https://vpic.nhtsa.dot.gov/api/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline"
            >
              Documentacao da API NHTSA vPIC
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
