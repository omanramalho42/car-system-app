"use client"

import type { ReactNode } from "react"
import { Car, Check } from "lucide-react"
import { useI18n } from "@/lib/i18n"
import { localeDirection, localeName, locales } from "@/lib/i18n/locales"
import { cn } from "@/lib/utils"

/** No primeiro acesso, pede o idioma antes de liberar o app. */
export function LanguageGate({ children }: { children: ReactNode }) {
  const { t, chosen, locale, setLocale, changing } = useI18n()

  return (
    <>
      {/* Fora do fluxo enquanto a escolha está aberta: a página não fica com altura para rolar por trás. */}
      <div className={chosen ? "contents" : "fixed inset-0 overflow-hidden"} inert={!chosen}>
        {children}
      </div>
      {!chosen && (
        <div
          data-language-gate
          role="dialog"
          aria-modal="true"
          aria-labelledby="language-gate-title"
          className="fixed inset-0 z-[100] flex overflow-y-auto overscroll-contain bg-background p-4"
        >
          <div className="m-auto w-full max-w-md py-8">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary">
              <Car className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 id="language-gate-title" className="text-2xl font-bold text-foreground text-balance">
              {t("Escolha seu idioma")}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {t("O AutoGest inteiro aparece nele. Você pode trocar depois, no menu.")}
            </p>
            <ul className="mt-6 flex flex-col gap-2">
              {locales.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    lang={option}
                    dir={localeDirection(option)}
                    autoFocus={option === locale}
                    disabled={changing}
                    onClick={() => setLocale(option)}
                    className={cn(
                      "flex min-h-14 w-full items-center justify-between rounded-xl border bg-card px-4 text-start text-base font-medium text-foreground transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60",
                      option === locale ? "border-primary" : "border-border"
                    )}
                  >
                    {localeName(option)}
                    {option === locale && <Check className="h-5 w-5 text-primary" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
