"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { ZapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/saize/logo";
import { credits } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Explore" },
  { href: "/create", label: "Create" },
  { href: "/presets", label: "Motion presets" },
  { href: "/library", label: "Library" },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  // A single take is part of the create flow.
  if (href === "/create" && pathname.startsWith("/takes")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b px-6">
      <div className="flex items-center gap-10">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-1">
          {links.map(({ href, label }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex h-9 items-center gap-3">
        <Show when="signed-out">
          <SignInButton mode="modal">
            <Button variant="ghost" className="h-9 rounded-lg px-3 text-sm">
              Sign in
            </Button>
          </SignInButton>
          <SignUpButton mode="modal">
            <Button variant="brand" className="h-9 rounded-lg px-3.5 text-sm">
              Sign up
            </Button>
          </SignUpButton>
        </Show>
        <Show when="signed-in">
          <div className="flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px]">
            <ZapIcon className="size-3.5 fill-brand text-brand" aria-hidden />
            <span className="font-semibold tabular-nums">
              {credits.balance.toLocaleString("en-US")}
            </span>
            <span className="text-muted-foreground">credits</span>
          </div>
          <UserButton appearance={{ elements: { avatarBox: "size-9" } }} />
        </Show>
      </div>
    </header>
  );
}
