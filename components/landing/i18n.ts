/** Provisório até a base de tradução entrar na main. Tem a mesma forma do useI18n de "@/lib/i18n". */
export function useI18n() {
  return { t: (text: string) => text, chosen: true, dir: "ltr" as "ltr" | "rtl" }
}
