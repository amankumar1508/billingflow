import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accentClass = "bg-indigo-50 text-indigo-600",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accentClass?: string;
}) {
  return (
    <Card className="p-5 transition hover:border-slate-300/80 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          {subtitle ? (
            <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", accentClass)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
