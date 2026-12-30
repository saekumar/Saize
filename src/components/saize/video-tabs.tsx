"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/create", label: "Create video" },
  { href: "/create/edit", label: "Edit video" },
  { href: "/create/remix", label: "Remix" },
] as const;

export function VideoTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Video tools" className="-mt-1 flex shrink-0 gap-5 border-b">
      {tabs.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 border-transparent py-2 text-sm font-semibold text-muted-foreground hover:text-foreground",
            pathname === href && "border-foreground text-foreground",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
