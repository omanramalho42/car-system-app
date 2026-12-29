"use client"

import { Settings, Trash2, Car, Download, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { usePersonalVehicles, vehicleStore } from "@/lib/vehicle-store"
import { toast } from "sonner"
import { useI18n } from "@/lib/i18n"
import { LanguageSelect } from "@/components/i18n/language-select"

export default function ConfiguracoesPage() {
  const { t } = useI18n()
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
    toast.success(t("Dados exportados com sucesso!"))
  }

  const handleClearAll = () => {
    if (window.confirm(t("Tem certeza que deseja remover todos os veículos? Esta ação não pode ser desfeita."))) {
      vehicles.forEach((v) => {
        vehicleStore.removeVehicle(v.makeId, v.modelId, v.year)
      })
      toast.success(t("Todos os veículos foram removidos"))
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 lg:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground text-balance">{t("Configurações")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("Gerencie suas preferências e dados do aplicativo")}
        </p>
      </div>

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-6">
          <div>
            <h2 className="text-lg font-bold text-foreground">{t("Idioma")}</h2>
            <p className="text-sm text-muted-foreground">{t("Muda todos os textos do aplicativo")}</p>
          </div>
          <LanguageSelect />
        </div>

        {/* About */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Info className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">{t("Sobre o AutoGest")}</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t("AutoGest é uma plataforma completa para gestão de automóveis. Pesquise veículos utilizando dados oficiais da NHTSA, adicione como veículos pessoais e acompanhe manutenções, modificações, fotos e alertas para manter seu carro sempre em dia.")}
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
            <h2 className="text-lg font-bold text-foreground">{t("Dados dos Veículos")}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("Você tem {count} veículos registrados", { count: vehicles.length })}
          </p>

          <Separator className="my-4" />

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">{t("Exportar Dados")}</p>
                <p className="text-xs text-muted-foreground">
                  {t("Baixar backup dos seus dados em formato JSON")}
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
                {t("Exportar")}
              </Button>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">
                  {t("Apagar Todos os Dados")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("Remove todos os veículos e dados associados permanentemente")}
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
                {t("Apagar Tudo")}
              </Button>
            </div>
          </div>
        </div>

        {/* API Info */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Settings className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">{t("Fonte de Dados")}</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t("Os dados de veículos são fornecidos pela NHTSA (National Highway Traffic Safety Administration) através da vPIC API (Vehicle Product Information Catalog). A API fornece informações sobre fabricantes, modelos e tipos de veículos.")}
          </p>
          <div className="mt-4">
            <a
              href="https://vpic.nhtsa.dot.gov/api/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline"
            >
              {t("Documentação da API NHTSA vPIC")}
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
