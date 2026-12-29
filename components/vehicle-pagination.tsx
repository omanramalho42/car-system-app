import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"

/** First, last and the pages around the current one; null marks a gap. */
export function getPageItems(page: number, pageCount: number): (number | null)[] {
  const pages = [1, page - 1, page, page + 1, pageCount].filter((p) => p >= 1 && p <= pageCount)
  const unique = [...new Set(pages)].sort((a, b) => a - b)
  return unique.flatMap((p, i) => {
    const gap = i > 0 ? p - unique[i - 1] : 1
    if (gap === 2) return [p - 1, p]
    return gap > 2 ? [null, p] : [p]
  })
}

interface VehiclePaginationProps {
  page: number
  pageCount: number
  onPageChange: (page: number) => void
}

export function VehiclePagination({ page, pageCount, onPageChange }: VehiclePaginationProps) {
  const { t } = useI18n()
  if (pageCount <= 1) return null

  return (
    <Pagination aria-label={t("Paginação de veículos")}>
      <PaginationContent>
        <PaginationItem>
          <Button
            variant="ghost"
            className="gap-1 px-2.5"
            aria-label={t("Página anterior")}
            disabled={page === 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            <span className="hidden sm:inline">{t("Anterior")}</span>
          </Button>
        </PaginationItem>
        {getPageItems(page, pageCount).map((item, i) => (
          <PaginationItem key={item ?? `gap-${i}`}>
            {item === null ? (
              <PaginationEllipsis className="w-5 sm:w-9" />
            ) : (
              <Button
                variant={item === page ? "default" : "ghost"}
                size="icon"
                aria-label={t("Página {page}", { page: item })}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button
            variant="ghost"
            className="gap-1 px-2.5"
            aria-label={t("Próxima página")}
            disabled={page === pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            <span className="hidden sm:inline">{t("Próxima")}</span>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
