"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Pencil, ThumbsUp, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { addComment, deleteComment, deletePost, setReaction } from "@/lib/community/actions"
import { formatDay } from "@/lib/community/format"
import type { Comment, Post } from "@/lib/community/queries"
import { reactionLabel } from "@/lib/community/topics"
import { MAX_COMMENT } from "@/lib/community/validation"
import { msg, useI18n } from "@/lib/i18n"
import type { ActionResult } from "@/lib/shops/actions"
import { ReportButton } from "./report-button"

const FAILED = msg("Não foi possível salvar. Confira sua conexão e tente de novo.")

function useAction() {
  const { t } = useI18n()
  const [pending, startTransition] = useTransition()
  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      try {
        const result = await action()
        if (result.ok) onSuccess?.()
        else toast.error(t(result.error))
      } catch {
        toast.error(t(FAILED))
      }
    })
  }
  return { pending, run }
}

export function PostActions({ post, signedIn }: { post: Post; signedIn: boolean }) {
  const { t, formatNumber } = useI18n()
  const router = useRouter()
  const { pending, run } = useAction()

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={post.reacted ? "default" : "secondary"}
        aria-pressed={post.reacted}
        disabled={pending || post.mine}
        onClick={() =>
          signedIn
            ? run(() => setReaction(post.id, !post.reacted))
            : router.push(`/entrar?next=/comunidade/${post.id}`)
        }
      >
        <ThumbsUp />
        {t(reactionLabel(post.topic))}
        <span className="tabular-nums">{formatNumber(post.reactions)}</span>
      </Button>
      {post.mine && (
        <>
          <Button asChild variant="secondary">
            <Link href={`/comunidade/${post.id}/editar`}>
              <Pencil />
              {t("Editar")}
            </Link>
          </Button>
          <DeleteButton
            title={t("Excluir este relato?")}
            description={t("Os comentários também são apagados, e não dá para desfazer.")}
            onConfirm={() =>
              run(
                () => deletePost(post.id),
                () => {
                  toast.success(t("Relato excluído."))
                  router.push("/comunidade")
                }
              )
            }
          />
        </>
      )}
    </div>
  )
}

function DeleteButton({
  title,
  description,
  onConfirm,
}: {
  title: string
  description: string
  onConfirm: () => void
}) {
  const { t } = useI18n()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t("Excluir")}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t("Excluir")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function CommentItem({ comment }: { comment: Comment }) {
  const { t, locale } = useI18n()
  const { run } = useAction()
  return (
    <article className="border-t border-border py-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{comment.author}</span>
          {comment.fromShop && <Badge>{t("Equipe da loja")}</Badge>}
          {formatDay(comment.createdAt, locale)}
        </p>
        {comment.mine ? (
          <DeleteButton
            title={t("Excluir este comentário?")}
            description={t("Não dá para desfazer.")}
            onConfirm={() => run(() => deleteComment(comment.id))}
          />
        ) : (
          <ReportButton target="comment" targetId={comment.id} />
        )}
      </div>
      <p className="mt-1 whitespace-pre-line break-words text-foreground">{comment.body}</p>
    </article>
  )
}

export function CommentForm({ postId }: { postId: string }) {
  const { t } = useI18n()
  const { pending, run } = useAction()
  const [body, setBody] = useState("")
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        run(
          () => addComment(postId, body),
          () => setBody("")
        )
      }}
    >
      <Textarea
        aria-label={t("Seu comentário")}
        placeholder={t("Passou por isso também? Conte como resolveu.")}
        rows={3}
        maxLength={MAX_COMMENT}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button type="submit" disabled={pending || !body.trim()}>
        {pending && <Spinner />}
        {t("Comentar")}
      </Button>
    </form>
  )
}
