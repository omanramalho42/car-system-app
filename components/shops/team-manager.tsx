"use client"

import { useState } from "react"
import { Pencil, Trash2, UserPlus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useI18n } from "@/lib/i18n"
import { inviteOperator, removeOperator, updateOperator } from "@/lib/shops/business-actions"
import type { TeamMember } from "@/lib/shops/business-queries"
import { specialtyLabel } from "@/lib/shops/specialties"
import { ConfirmDialog } from "./confirm-dialog"
import { InviteLink } from "./invite-link"
import { useAction } from "./use-action"

export function TeamManager({
  shopId,
  team,
  specialties,
}: {
  shopId: string
  team: TeamMember[]
  specialties: string[]
}) {
  const { t } = useI18n()
  const { pending, run } = useAction()
  const [editing, setEditing] = useState<TeamMember | "new" | null>(null)
  const [removing, setRemoving] = useState<TeamMember | null>(null)
  const [invitePath, setInvitePath] = useState<string | null>(null)

  function submit(selected: string[]) {
    if (editing === "new") {
      run(() => inviteOperator(shopId, selected), undefined, ({ path }) => {
        setEditing(null)
        setInvitePath(path)
      })
    } else if (editing) {
      run(() => updateOperator(shopId, editing.userId, selected), t("Especialidades salvas."), () => setEditing(null))
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("Operadores veem só as próprias tarefas, os veículos delas e os equipamentos. Eles não mudam preços nem dados da loja.")}
        </p>
        <Button onClick={() => setEditing("new")}>
          <UserPlus />
          {t("Convidar operador")}
        </Button>
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {team.map((member) => (
          <li key={member.userId} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
            <div className="min-w-48 flex-1">
              <p className="break-words font-medium text-foreground">{member.name}</p>
              <p className="break-all text-sm text-muted-foreground">{member.email}</p>
              {member.specialties.length > 0 && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {member.specialties.map((id) => t(specialtyLabel(id))).join(", ")}
                </p>
              )}
            </div>
            <span className="text-sm tabular-nums text-muted-foreground">
              {t("{count} tarefas em aberto", { count: member.openTasks })}
            </span>
            <Badge variant={member.role === "owner" ? "default" : "secondary"}>
              {member.role === "owner" ? t("Dono") : t("Operador")}
            </Badge>
            {member.role === "operator" && (
              <div className="flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("Editar {name}", { name: member.name })}
                  onClick={() => setEditing(member)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("Tirar {name} da equipe", { name: member.name })}
                  onClick={() => setRemoving(member)}
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing && (
        <SpecialtiesDialog
          title={editing === "new" ? t("Convidar operador") : editing.name}
          submitLabel={editing === "new" ? t("Gerar convite") : t("Salvar")}
          options={[...new Set([...specialties, ...(editing === "new" ? [] : editing.specialties)])]}
          initial={editing === "new" ? [] : editing.specialties}
          pending={pending}
          onSubmit={submit}
          onClose={() => setEditing(null)}
        />
      )}
      {invitePath && (
        <InviteLink
          title={t("Convite para operador")}
          path={invitePath}
          message={t("Entre na equipe da loja pelo AutoGest:")}
          onClose={() => setInvitePath(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t("Tirar {name} da equipe?", { name: removing.name })}
          description={t("A pessoa perde o acesso à loja na hora. As tarefas em aberto ficam sem responsável.")}
          confirmLabel={t("Tirar da equipe")}
          onConfirm={() => run(() => removeOperator(shopId, removing.userId), t("Acesso removido."))}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  )
}

function SpecialtiesDialog({
  title,
  submitLabel,
  options,
  initial,
  pending,
  onSubmit,
  onClose,
}: {
  title: string
  submitLabel: string
  options: string[]
  initial: string[]
  pending: boolean
  onSubmit: (specialties: string[]) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [selected, setSelected] = useState(initial)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="break-words pe-6 text-start">{title}</DialogTitle>
          <DialogDescription className="text-start">{t("Marque o que a pessoa sabe fazer.")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col">
          {options.map((id) => (
            <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
              <Checkbox
                checked={selected.includes(id)}
                onCheckedChange={(checked) =>
                  setSelected((current) => (checked === true ? [...current, id] : current.filter((s) => s !== id)))
                }
              />
              {t(specialtyLabel(id))}
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("Cancelar")}
          </Button>
          <Button disabled={pending} onClick={() => onSubmit(selected)}>
            {submitLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
