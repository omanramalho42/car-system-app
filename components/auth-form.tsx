"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FormField } from "@/components/shops/form-field"
import { msg, useI18n } from "@/lib/i18n"
import { authClient } from "@/lib/auth-client"

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: msg("E-mail ou senha incorretos."),
  USER_ALREADY_EXISTS: msg("Já existe uma conta com este e-mail. Entre com a sua senha."),
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: msg("Já existe uma conta com este e-mail. Entre com a sua senha."),
  INVALID_EMAIL: msg("Confira o e-mail digitado."),
  PASSWORD_TOO_SHORT: msg("A senha precisa de pelo menos 8 caracteres."),
  PASSWORD_TOO_LONG: msg("A senha pode ter até 128 caracteres."),
}

export function AuthForm({ next }: { next: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const signingUp = mode === "signup"

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email")).trim()
    const password = String(form.get("password"))
    setPending(true)
    setError("")
    const result = signingUp
      ? await authClient.signUp.email({ name: String(form.get("name")).trim(), email, password })
      : await authClient.signIn.email({ email, password })
    if (result.error) {
      setPending(false)
      setError(
        messages[result.error.code ?? ""] ??
          (result.error.status === 429
            ? msg("Muitas tentativas. Espere um minuto e tente de novo.")
            : msg("Não foi possível entrar agora. Tente de novo."))
      )
      return
    }
    router.replace(next)
    router.refresh()
  }

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <Tabs
        value={mode}
        onValueChange={(value) => {
          setMode(value as typeof mode)
          setError("")
        }}
      >
        <TabsList className="mb-6 w-full">
          <TabsTrigger value="signin">{t("Entrar")}</TabsTrigger>
          <TabsTrigger value="signup">{t("Criar conta")}</TabsTrigger>
        </TabsList>
      </Tabs>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {signingUp && (
          <FormField label={t("Nome")}>
            {(field) => <Input {...field} name="name" autoComplete="name" required maxLength={80} />}
          </FormField>
        )}
        <FormField label={t("E-mail")}>
          {(field) => <Input {...field} name="email" type="email" autoComplete="email" required />}
        </FormField>
        <FormField label={t("Senha")} hint={signingUp ? t("Pelo menos 8 caracteres.") : undefined}>
          {(field) => (
            <Input
              {...field}
              name="password"
              type="password"
              autoComplete={signingUp ? "new-password" : "current-password"}
              minLength={signingUp ? 8 : undefined}
              required
            />
          )}
        </FormField>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t(error)}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner />}
          {signingUp ? t("Criar conta") : t("Entrar")}
        </Button>
      </form>
    </div>
  )
}
