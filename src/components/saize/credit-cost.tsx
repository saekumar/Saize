import { ZapIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Credit price shown next to any action that spends credits. */
export function CreditCost({
  amount,
  tone = "muted",
  className,
}: {
  amount: number;
  /** "onBrand" sits inside an orange button; "muted" sits on dark surfaces. */
  tone?: "muted" | "onBrand";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-bold tabular-nums",
        tone === "onBrand"
          ? "h-6 rounded-md bg-black/15 px-2 text-brand-foreground"
          : "text-muted-foreground",
        className,
      )}
    >
      <ZapIcon
        className={cn(
          "size-3",
          tone === "onBrand" ? "fill-current" : "fill-brand text-brand",
        )}
        aria-hidden
      />
      {amount}
      <span className="sr-only">credits</span>
    </span>
  );
}
