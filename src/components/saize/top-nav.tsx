"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OrganizationSwitcher, Show, SignInButton, SignUpButton, useAuth, UserButton } from "@clerk/nextjs";
import { ZapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/components/saize/format";
import { Logo } from "@/components/saize/logo";
import { useStudioState } from "@/components/saize/studio";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Explore" },
  { href: "/create", label: "Video" },
  { href: "/image", label: "Image" },
  { href: "/audio", label: "Audio" },
  { href: "/presets", label: "Presets" },
  { href: "/library", label: "Library" },
] as const;

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

function CreditsLink() {
  const { orgId } = useAuth();
  const { balance } = useStudioState();
  if (!orgId) return null;
  return (
    <Link
      href="/credits"
      className="flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ZapIcon className="size-3.5 fill-brand text-brand" aria-hidden />
      <span className="font-semibold tabular-nums">{balance === null ? "–" : formatNumber(balance)}</span>
      <span className="hidden text-muted-foreground xl:inline">credits</span>
    </Link>
  );
}

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 border-b px-4 lg:h-16 lg:flex-nowrap lg:gap-x-10 lg:px-6">
      <div className="flex h-16 items-center">
        <Logo />
      </div>
      {/* Its own row where there is no room next to the logo. */}
      <nav aria-label="Main" className="order-last flex w-full items-center gap-1 overflow-x-auto pb-2 lg:order-none lg:w-auto lg:pb-0">
        {links.map(({ href, label }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="ml-auto flex h-9 shrink-0 items-center gap-2 lg:gap-3">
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
          <CreditsLink />
          <OrganizationSwitcher
            hidePersonal
            createOrganizationMode="navigation"
            createOrganizationUrl="/workspace"
            appearance={{ elements: { organizationSwitcherTrigger: "h-9 rounded-full border px-2.5" } }}
          />
          <UserButton appearance={{ elements: { avatarBox: "size-9" } }} />
        </Show>
      </div>
    </header>
  );
}
