"use client"

import { useState } from "react"
import Link from "next/link"
import { CalendarClock, Car, ClipboardList, Pencil, Plus, Trash2, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { businessToday, formatDate } from "@/lib/dates"
import { msg, useI18n } from "@/lib/i18n"
import { deleteTask, saveTask, setTaskStatus } from "@/lib/shops/business-actions"
import type { ShopTask, ShopVehicle, TeamMember } from "@/lib/shops/business-queries"
import { specialtyLabel } from "@/lib/shops/specialties"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "./confirm-dialog"
import { FormDialog } from "./form-dialog"
import { FormField } from "./form-field"
import { SectionEmpty } from "./section-empty"
import { useAction } from "./use-action"

const NONE = "none"

const columns = [
  { status: "todo", title: msg("A fazer"), next: "doing", action: msg("Começar") },
  { status: "doing", title: msg("Em andamento"), next: "done", action: msg("Concluir") },
  { status: "done", title: msg("Concluídas"), next: "todo", action: msg("Reabrir") },
] as const

type VehicleSummary = Pick<ShopVehicle, "make" | "model" | "year" | "plate">
export const vehicleName = ({ make, model, year, plate }: VehicleSummary) =>
  `${make} ${model} ${year}${plate ? `, ${plate}` : ""}`

/** Com `manage` nulo é a visão do operador: só as tarefas dele, sem criar, editar nem excluir. */
export function TaskBoard({
  shopId,
  tasks,
  manage,
}: {
  shopId: string
  tasks: ShopTask[]
  manage: { team: TeamMember[]; vehicles: ShopVehicle[] } | null
}) {
  const { t } = useI18n()
  const { pending, run } = useAction()
  const [editing, setEditing] = useState<ShopTask | "new" | null>(null)
  const [deleting, setDeleting] = useState<ShopTask | null>(null)
  const today = businessToday()

  const newTask = manage && (
    <Button onClick={() => setEditing("new")}>
      <Plus />
      {t("Nova tarefa")}
    </Button>
  )

  return (
    <>
      {tasks.length === 0 ? (
        <SectionEmpty
          icon={ClipboardList}
          title={t("Nenhuma tarefa")}
          description={
            manage
              ? t("Crie uma tarefa, escolha o veículo e passe para alguém da equipe.")
              : t("Quando a loja passar um serviço para você, ele aparece aqui.")
          }
        >
          {newTask}
        </SectionEmpty>
      ) : (
        <>
          {newTask && <div className="mb-4 flex justify-end">{newTask}</div>}
          <div className="grid items-start gap-6 lg:grid-cols-3">
            {columns.map(({ status, title, next, action }) => {
              const list = tasks.filter((task) => task.status === status)
              return (
                <section key={status} className="min-w-0">
                  <h2 className="mb-3 font-bold text-foreground">
                    {t(title)} <span className="font-normal tabular-nums text-muted-foreground">{list.length}</span>
                  </h2>
                  <ul className="flex flex-col gap-3">
                    {list.map((task) => (
                      <li key={task.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                        <div>
                          <p className="break-words font-medium text-foreground">{task.title}</p>
                          {task.description && (
                            <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">
                              {task.description}
                            </p>
                          )}
                        </div>
                        <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground [&_li]:flex [&_li]:items-center [&_li]:gap-2 [&_svg]:size-4 [&_svg]:shrink-0">
                          {task.vehicle && (
                            <li>
                              <Car />
                              <Link
                                href={`/minha-loja/${shopId}/veiculos/${task.vehicle.id}`}
                                className="min-w-0 break-words text-foreground underline-offset-4 hover:underline"
                              >
                                {vehicleName(task.vehicle)}
                              </Link>
                            </li>
                          )}
                          {manage && (
                            <li>
                              <UserRound />
                              {task.assignee?.name ?? t("Sem responsável")}
                            </li>
                          )}
                          {task.dueOn && status !== "done" && (
                            <li className={cn(task.dueOn < today && "text-red-400")}>
                              <CalendarClock />
                              {task.dueOn < today
                                ? t("Atrasada desde {date}", { date: formatDate(task.dueOn) })
                                : t("Entregar até {date}", { date: formatDate(task.dueOn) })}
                            </li>
                          )}
                        </ul>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant={status === "done" ? "ghost" : "secondary"}
                            className="me-auto"
                            disabled={pending}
                            onClick={() => run(() => setTaskStatus(shopId, task.id, next))}
                          >
                            {t(action)}
                          </Button>
                          {manage && (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={t("Editar {name}", { name: task.title })}
                                onClick={() => setEditing(task)}
                              >
                                <Pencil />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={t("Excluir {name}", { name: task.title })}
                                onClick={() => setDeleting(task)}
                              >
                                <Trash2 />
                              </Button>
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}

      {editing && manage && (
        <TaskDialog
          shopId={shopId}
          task={editing === "new" ? null : editing}
          team={manage.team}
          vehicles={manage.vehicles}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t("Excluir {name}?", { name: deleting.title })}
          description={t("A tarefa some para toda a equipe e do histórico do veículo.")}
          onConfirm={() => run(() => deleteTask(shopId, deleting.id), t("Tarefa excluída."))}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}

function TaskDialog({
  shopId,
  task,
  team,
  vehicles,
  onClose,
}: {
  shopId: string
  task: ShopTask | null
  team: TeamMember[]
  vehicles: ShopVehicle[]
  onClose: () => void
}) {
  const { t } = useI18n()
  const [title, setTitle] = useState(task?.title ?? "")
  const [description, setDescription] = useState(task?.description ?? "")
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? NONE)
  const [vehicleId, setVehicleId] = useState(task?.vehicleId ?? NONE)
  const [dueOn, setDueOn] = useState(task?.dueOn ?? "")
  const orNull = (value: string) => (value === NONE ? null : value)

  return (
    <FormDialog
      title={task ? t("Editar tarefa") : t("Nova tarefa")}
      description={t("Se o veículo é de um cliente com conta no app, o título aparece para ele quando a tarefa é concluída.")}
      success={t("Tarefa salva.")}
      onClose={onClose}
      onSubmit={() =>
        saveTask(shopId, task?.id ?? null, {
          title,
          description,
          assigneeId: orNull(assigneeId),
          vehicleId: orNull(vehicleId),
          dueOn,
        })
      }
    >
      {(errors) => (
        <>
          <FormField label={t("O que precisa ser feito")} error={errors.title}>
            {(field) => <Input {...field} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />}
          </FormField>
          <FormField label={t("Instruções para a equipe (opcional)")} error={errors.description}>
            {(field) => (
              <Textarea
                {...field}
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={t("Responsável")} error={errors.assigneeId}>
              {(field) => (
                <Select value={assigneeId} onValueChange={setAssigneeId}>
                  <SelectTrigger {...field} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("Sem responsável")}</SelectItem>
                    {team.map((member) => (
                      <SelectItem key={member.userId} value={member.userId}>
                        {member.name}
                        {member.specialties.length > 0 &&
                          ` (${member.specialties.map((id) => t(specialtyLabel(id))).join(", ")})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField label={t("Prazo (opcional)")} error={errors.dueOn}>
              {(field) => <Input {...field} type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />}
            </FormField>
          </div>
          <FormField label={t("Veículo")} error={errors.vehicleId}>
            {(field) => (
              <Select value={vehicleId} onValueChange={setVehicleId}>
                <SelectTrigger {...field} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("Nenhum")}</SelectItem>
                  {vehicles.map((vehicle) => (
                    <SelectItem key={vehicle.id} value={vehicle.id}>
                      {vehicleName(vehicle)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        </>
      )}
    </FormDialog>
  )
}
