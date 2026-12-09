import { Badge } from "@/components/ui/badge";

const STATUS_VARIANTS: Record<string, "success" | "warning" | "danger" | "info" | "default"> = {
  active: "success",
  paid: "success",
  succeeded: "success",
  pending: "warning",
  paused: "warning",
  past_due: "danger",
  overdue: "danger",
  failed: "danger",
  cancelled: "default",
  inactive: "default",
  archived: "default",
  draft: "info",
};

const LABELS: Record<string, string> = {
  past_due: "Past Due",
  one_time: "One-Time",
  bank_transfer: "Bank Transfer",
  card_simulated: "Card (Sim)",
  upi: "UPI",
  cash: "Cash",
};

export function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_VARIANTS[status] ?? "default";
  const label = LABELS[status] ?? status.replace(/_/g, " ");
  return <Badge variant={variant}>{label}</Badge>;
}
