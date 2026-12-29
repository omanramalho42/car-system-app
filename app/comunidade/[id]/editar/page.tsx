import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { PostForm } from "@/components/community/post-form"
import { getCurrentUser } from "@/lib/auth"
import { getPost } from "@/lib/community/queries"
import { isDatabaseConfigured } from "@/lib/db"
import { getI18n } from "@/lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: `${t("Editar relato")} | AutoGest` }
}

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseConfigured()) notFound()
  const { id } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/entrar?next=/comunidade/${encodeURIComponent(id)}/editar`)
  const post = await getPost(id, user.id)
  if (!post?.mine) notFound()
  const { t } = await getI18n()
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("Editar relato")}</h1>
      <PostForm post={post} />
    </div>
  )
}
