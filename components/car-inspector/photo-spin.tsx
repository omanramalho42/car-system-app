"use client"

import { useEffect, useRef, useState } from "react"
import { ImagePlus, Loader2, Trash2, Video } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { createSpin, deleteSpin, loadSpin, MIN_FRAMES, saveSpin, type VehicleKey } from "@/lib/photo-spin"
import { useI18n } from "@/lib/i18n"

/** Gira o carro real a partir de fotos tiradas em volta dele ou de um vídeo. */
export function PhotoSpin({ vehicle, name }: { vehicle: VehicleKey; name: string }) {
  const { t } = useI18n()
  const { makeId, modelId, year } = vehicle
  const [frames, setFrames] = useState<string[] | null>(null)
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState<string | null>(null)
  const drag = useRef<{ x: number; index: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const show = (blobs: Blob[]) => {
    setFrames(blobs.map((b) => URL.createObjectURL(b)))
    setIndex(0)
  }

  useEffect(() => {
    let active = true
    loadSpin({ makeId, modelId, year })
      .then((blobs) => active && show(blobs))
      .catch(() => active && setFrames([]))
    return () => {
      active = false
    }
  }, [makeId, modelId, year])

  useEffect(() => () => frames?.forEach((url) => URL.revokeObjectURL(url)), [frames])

  const handleFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (files.length === 0) return
    setProgress(t("Preparando…"))
    try {
      const blobs = await createSpin(files, (done, total) => setProgress(t("Preparando {done} de {total}", { done, total })))
      if (blobs.length < MIN_FRAMES) {
        toast.error(t("Escolha pelo menos {min} fotos em volta do carro, ou um vídeo.", { min: MIN_FRAMES }))
        return
      }
      await saveSpin({ makeId, modelId, year }, blobs)
      show(blobs)
      toast.success(t("Giro 360 criado!"))
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? t("Não deu certo: {reason}.", { reason: t(error.message) })
          : t("Não foi possível criar o giro 360.")
      )
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ""
    }
  }

  const picker = (
    <input
      ref={input}
      type="file"
      accept="image/*,video/*"
      multiple
      className="sr-only"
      tabIndex={-1}
      aria-label={t("Fotos ou vídeo do carro")}
      onChange={(e) => handleFiles(e.target.files)}
    />
  )

  if (progress || !frames) {
    return (
      <div className="flex h-full items-center justify-center gap-3 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        {progress ?? t("Carregando fotos")}
      </div>
    )
  }

  if (frames.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <Video className="h-9 w-9 text-muted-foreground" />
        <div className="max-w-md">
          <p className="text-base font-semibold text-foreground">{t("Veja o seu carro em 360 graus")}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t("Grave um vídeo dando uma volta completa no carro, sempre à mesma distância. Ou escolha de 8 a 36 fotos tiradas em sequência.")}
          </p>
        </div>
        <Button onClick={() => input.current?.click()}>
          <ImagePlus className="h-4 w-4" />
          {t("Escolher vídeo ou fotos")}
        </Button>
        {picker}
      </div>
    )
  }

  const count = frames.length
  const wrap = (value: number) => ((value % count) + count) % count

  return (
    <div className="relative flex h-full flex-col">
      <div
        ref={stage}
        className="relative min-h-0 flex-1 cursor-grab touch-pan-y select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, index }
        }}
        onPointerMove={(e) => {
          if (!drag.current || !stage.current) return
          // Arrastar a largura toda equivale a uma volta completa.
          const turned = ((e.clientX - drag.current.x) / stage.current.clientWidth) * count
          setIndex(wrap(drag.current.index - Math.round(turned)))
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {frames.map((url, i) => (
          <img
            key={url}
            src={url}
            alt={i === index ? t("{name}, foto {number} de {total}", { name, number: i + 1, total: count }) : ""}
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain"
            style={{ visibility: i === index ? "visible" : "hidden" }}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 p-3">
        <input
          type="range"
          min={0}
          max={count - 1}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
          aria-label={t("Girar as fotos")}
          className="h-6 min-w-0 flex-1 accent-primary"
        />
        <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
          <ImagePlus className="h-4 w-4" />
          {t("Trocar")}
        </Button>
        <Button
          variant="secondary"
          size="icon-sm"
          aria-label={t("Apagar giro 360")}
          onClick={async () => {
            await deleteSpin({ makeId, modelId, year })
            setFrames([])
            toast.success(t("Giro 360 apagado"))
          }}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {picker}
    </div>
  )
}
