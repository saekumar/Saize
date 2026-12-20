import Link from "next/link";
import { cn } from "@/lib/utils";

/** Placeholder Saize mark: a safelight-orange tile with a drawn "S". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden className={cn("size-7", className)}>
      <rect width="28" height="28" rx="8" className="fill-brand" />
      <path
        d="M19 9.5c-1-1.3-2.7-2-4.6-2-2.8 0-4.6 1.4-4.6 3.4 0 4.5 8.6 2.6 8.6 6.6 0 2-1.9 3.4-4.7 3.4-2 0-3.8-.8-4.9-2.3"
        stroke="#0A0A0B"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Saize home">
      <LogoMark />
      <span className="display-type text-xl tracking-tight">Saize</span>
    </Link>
  );
}
