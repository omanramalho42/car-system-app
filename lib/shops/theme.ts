import type { CSSProperties } from "react"
import { msg } from "../i18n/translator"

/**
 * Personalização da página da loja. O lojista escolhe entre combinações que já nascem legíveis
 * e responsivas, em vez de editar cores e posições livremente.
 */
export interface ShopTheme {
  accent: keyof typeof accents
  layout: keyof typeof layouts
  background: keyof typeof backgrounds
  logoUrl: string | null
  coverUrl: string | null
  /** Usada só quando `background` é "image". */
  backgroundUrl: string | null
}

export const accents = {
  blue: { label: msg("Azul"), color: "oklch(0.65 0.18 220)", foreground: "oklch(0.15 0 0)" },
  green: { label: msg("Verde"), color: "oklch(0.72 0.17 150)", foreground: "oklch(0.15 0 0)" },
  yellow: { label: msg("Amarelo"), color: "oklch(0.82 0.16 90)", foreground: "oklch(0.15 0 0)" },
  orange: { label: msg("Laranja"), color: "oklch(0.72 0.18 50)", foreground: "oklch(0.15 0 0)" },
  red: { label: msg("Vermelho"), color: "oklch(0.55 0.21 27)", foreground: "oklch(0.98 0 0)" },
  pink: { label: msg("Rosa"), color: "oklch(0.7 0.18 350)", foreground: "oklch(0.15 0 0)" },
  purple: { label: msg("Roxo"), color: "oklch(0.55 0.2 295)", foreground: "oklch(0.98 0 0)" },
  silver: { label: msg("Prata"), color: "oklch(0.85 0 0)", foreground: "oklch(0.15 0 0)" },
} as const

export const layouts = {
  cover: { label: msg("Capa"), hint: msg("Foto larga no topo, com a logo por cima") },
  side: { label: msg("Lateral"), hint: msg("Logo e contatos ao lado do catálogo") },
  gallery: { label: msg("Galeria"), hint: msg("Mosaico com as fotos dos seus serviços") },
} as const

export const backgrounds = {
  plain: { label: msg("Liso") },
  glow: { label: msg("Brilho") },
  grid: { label: msg("Malha") },
  carbon: { label: msg("Fibra de carbono") },
  image: { label: msg("Minha imagem") },
} as const

export const defaultTheme: ShopTheme = {
  accent: "blue",
  layout: "cover",
  background: "plain",
  logoUrl: null,
  coverUrl: null,
  backgroundUrl: null,
}

export function themeColors(theme: ShopTheme) {
  const { color, foreground } = accents[theme.accent]
  return { "--primary": color, "--primary-foreground": foreground, "--ring": color } as CSSProperties
}

export function backgroundStyle(theme: ShopTheme): CSSProperties {
  switch (theme.background) {
    case "glow":
      return { backgroundImage: "radial-gradient(60rem 30rem at 50% 0, color-mix(in oklch, var(--primary) 28%, transparent), transparent)" }
    case "grid":
      return {
        backgroundImage:
          "linear-gradient(oklch(1 0 0 / 0.06) 1px, transparent 1px), linear-gradient(90deg, oklch(1 0 0 / 0.06) 1px, transparent 1px)",
        backgroundSize: "2.5rem 2.5rem",
      }
    case "carbon":
      return {
        backgroundImage:
          "linear-gradient(45deg, oklch(0.17 0 0) 25%, transparent 25%, transparent 75%, oklch(0.17 0 0) 75%), linear-gradient(45deg, oklch(0.17 0 0) 25%, transparent 25%, transparent 75%, oklch(0.17 0 0) 75%)",
        backgroundSize: "0.75rem 0.75rem",
        backgroundPosition: "0 0, 0.375rem 0.375rem",
      }
    case "image":
      // O véu escuro mantém o texto legível sobre qualquer foto.
      return theme.backgroundUrl
        ? {
            backgroundImage: `linear-gradient(oklch(0.1 0 0 / 0.82), oklch(0.1 0 0 / 0.92)), url(${JSON.stringify(theme.backgroundUrl)})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }
        : {}
    default:
      return {}
  }
}
