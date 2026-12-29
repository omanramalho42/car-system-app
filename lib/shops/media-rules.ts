/** Formatos e limites aceitos, usados pelo navegador e conferidos de novo no servidor. */
export const mediaRules = {
  "image/jpeg": { kind: "image", extension: "jpg" },
  "image/png": { kind: "image", extension: "png" },
  "image/webp": { kind: "image", extension: "webp" },
  "video/mp4": { kind: "video", extension: "mp4" },
  "video/webm": { kind: "video", extension: "webm" },
  "video/quicktime": { kind: "video", extension: "mov" },
} as const

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024

export const maxBytes = (kind: "image" | "video") => (kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES)

export const mediaRule = (type: string) => mediaRules[type as keyof typeof mediaRules] as
  | (typeof mediaRules)[keyof typeof mediaRules]
  | undefined

export const mediaFolder = (shopId: string) => `lojas/${shopId}/`
