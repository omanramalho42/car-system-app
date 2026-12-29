import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { CommentForm, CommentItem, PostActions } from "@/components/community/post-actions"
import { PostTags } from "@/components/community/post-card"
import { ReportButton } from "@/components/community/report-button"
import { Button } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/auth"
import { formatDay } from "@/lib/community/format"
import { getPost, listComments } from "@/lib/community/queries"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"

type Props = { params: Promise<{ id: string }> }

const loadPost = cache(async (id: string) => {
  if (!isDatabaseConfigured()) return undefined
  return getPost(id, (await getCurrentUser())?.id)
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ t }, post] = await Promise.all([getI18n(), loadPost((await params).id)])
  if (!post) return { title: `${t("Comunidade")} | AutoGest` }
  return { title: `${post.title} | AutoGest`, description: post.body.slice(0, 160) }
}

export default async function PostPage({ params }: Props) {
  const { id } = await params
  const post = await loadPost(id)
  if (!post) notFound()
  const [{ t, locale }, user] = await Promise.all([getI18n(), getCurrentUser()])
  const comments = await listComments(id, user?.id)

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Button asChild variant="ghost" size="sm" className="-ms-3 mb-4">
        <Link href="/comunidade">
          <ArrowLeft className="rtl:rotate-180" />
          {t("Todos os relatos")}
        </Link>
      </Button>

      <article>
        <div className="flex items-start justify-between gap-3">
          <PostTags post={post} />
          {!post.mine && <ReportButton target="post" targetId={post.id} />}
        </div>
        <h1 className="mt-4 text-balance break-words text-3xl font-bold text-foreground">{post.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{post.author}</span> {formatDay(post.createdAt, locale)}
          {post.editedAt && ` (${t("editado")})`}
        </p>
        <p className="my-6 max-w-prose whitespace-pre-line break-words leading-relaxed text-foreground">{post.body}</p>
        <PostActions post={post} signedIn={Boolean(user)} />
      </article>

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold text-foreground">
          {t("{count} comentários", { count: comments.length })}
        </h2>
        {user ? (
          <CommentForm postId={post.id} />
        ) : (
          <Button asChild variant="secondary">
            <Link href={`/entrar?next=/comunidade/${post.id}`}>{t("Entrar para comentar")}</Link>
          </Button>
        )}
        <div className="mt-6">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </div>
      </section>
    </div>
  )
}
