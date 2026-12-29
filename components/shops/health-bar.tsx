import { cn } from "@/lib/utils"

const color = (percent: number) =>
  percent >= 60 ? "bg-emerald-500" : percent >= 30 ? "bg-amber-400" : "bg-red-500"

export function HealthBar({ label, percent, note }: { label: string; percent: number; note?: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-foreground">{percent}%</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div className={cn("h-full rounded-full", color(percent))} style={{ width: `${percent}%` }} />
      </div>
      {note && <p className="mt-1.5 text-sm text-muted-foreground">{note}</p>}
    </div>
  )
}
