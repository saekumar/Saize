"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGridIcon, ListIcon } from "lucide-react";
import { cn } from "@/lib/utils";

function PillLink({
  href,
  active,
  children,
  className,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[13px] transition-colors",
        active
          ? "bg-secondary font-semibold text-foreground"
          : "font-medium text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** History / How it works tabs and the List / Grid switch, as links between routes. */
export function HistoryHeader() {
  const pathname = usePathname();
  const onHelp = pathname === "/create/how-it-works";
  const onGrid = pathname === "/create/grid";

  return (
    <div className="flex items-center justify-between">
      <nav aria-label="Create views" className="flex gap-1 rounded-[10px] bg-card p-[3px]">
        <PillLink href="/create" active={!onHelp}>
          History
        </PillLink>
        <PillLink href="/create/how-it-works" active={onHelp}>
          How it works
        </PillLink>
      </nav>

      {!onHelp && (
        <nav aria-label="Layout" className="flex gap-1 rounded-[10px] border p-[3px]">
          <PillLink href="/create" active={!onGrid} className="px-2.5 py-[5px] text-xs">
            <ListIcon className="size-3" aria-hidden />
            List
          </PillLink>
          <PillLink href="/create/grid" active={onGrid} className="px-2.5 py-[5px] text-xs">
            <LayoutGridIcon className="size-3" aria-hidden />
            Grid
          </PillLink>
        </nav>
      )}
    </div>
  );
}
