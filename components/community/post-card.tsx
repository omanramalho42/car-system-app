"use client"

import Link from "next/link"
import { Car, MessageSquare, Store, ThumbsUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatDay, vehicleName } from "@/lib/community/format"
import type { PostSummary } from "@/lib/community/queries"
import { topicOf } from "@/lib/community/topics"
import { useI18n } from "@/lib/i18n"

type PostContext = Pick<
  PostSummary,
  "topic" | "makeName" | "modelName" | "year" | "mileageKm" | "shopName" | "shopSlug"
>

/** Assunto, carro e loja do relato, na lista e na página dele. */
export function PostTags({ post }: { post: PostContext }) {
  const { t, formatNumber } = useI18n()
  const { icon: Icon, label } = topicOf(post.topic)
  const vehicle = vehicleName(post)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
      <Badge variant="secondary">
        <Icon />
        {t(label)}
      </Badge>
      {vehicle && (
        <span className="flex min-w-0 items-center gap-1.5">
          <Car className="size-4 shrink-0" />
          <span className="break-words">
            {vehicle}
            {post.mileageKm !== null && ` (${formatNumber(post.mileageKm)} km)`}
          </span>
        </span>
      )}
      {post.shopSlug && (
        <Link href={`/lojas/${post.shopSlug}`} className="relative flex min-w-0 items-center gap-1.5 hover:text-foreground hover:underline">
          <Store className="size-4 shrink-0" />
          <span className="break-words">{post.shopName}</span>
        </Link>
      )}
    </div>
  )
}

export function PostCard({ post }: { post: PostSummary }) {
  const { t, locale } = useI18n()
  return (
    <article className="relative rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/60">
      <PostTags post={post} />
      <h2 className="mt-3 break-words text-lg font-bold text-foreground">
        {/* O link cobre o cartão inteiro, sem aninhar a loja dentro dele. */}
        <Link href={`/comunidade/${post.id}`} className="before:absolute before:inset-0 before:rounded-xl">
          {post.title}
        </Link>
      </h2>
      <p className="mt-1 line-clamp-3 whitespace-pre-line break-words text-muted-foreground">{post.body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>
          <span className="font-medium text-foreground">{post.author}</span> {formatDay(post.createdAt, locale)}
        </span>
        {post.reactions > 0 && (
          <span className="flex items-center gap-1.5">
            <ThumbsUp className="size-4" />
            {post.topic === "problema"
              ? t("{count} com o mesmo problema", { count: post.reactions })
              : t("{count} acharam útil", { count: post.reactions })}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <MessageSquare className="size-4" />
          {t("{count} comentários", { count: post.comments })}
        </span>
      </div>
    </article>
  )
}
