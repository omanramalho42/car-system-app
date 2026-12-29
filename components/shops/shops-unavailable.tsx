import { DatabaseZap } from "lucide-react"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export function ShopsUnavailable({ title = "Lojas ainda não configuradas" }: { title?: string }) {
  return (
    <Empty className="mx-auto my-16 max-w-xl">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <DatabaseZap />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>
          Falta ligar o banco de dados neste ambiente. Seus veículos continuam disponíveis normalmente.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
