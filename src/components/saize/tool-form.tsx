"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useClerk } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { CreditCost } from "@/components/saize/credit-cost";
import { formatNumber } from "@/components/saize/format";
import { useGenerate, useStudioState, useWorkspaceName } from "@/components/saize/studio";
import { creditCost } from "@/lib/credits/pricing";
import type { GenerationRequest } from "@/lib/generation/request";

/**
 * The settings column every tool shares: its fields, then the Generate button with the price.
 * The button turns into the next thing the user needs, such as signing in or a plan.
 */
export function ToolForm({
  request,
  missing,
  error,
  onError,
  children,
}: {
  /** Null while something required, like the clip, is missing. */
  request: GenerationRequest | null;
  /** What to ask for while the form isn't ready. */
  missing?: string;
  error?: string;
  onError: (message: string | undefined) => void;
  children: React.ReactNode;
}) {
  const { isLoaded, isSignedIn, orgId } = useAuth();
  const { openSignIn } = useClerk();
  const { balance } = useStudioState();
  const { generate, starting } = useGenerate();
  const workspace = useWorkspaceName();
  const router = useRouter();
  const pathname = usePathname();

  const ready = request !== null && request.prompt.trim().length > 0;
  const cost = request ? creditCost(request) : null;
  const short = cost !== null && balance !== null && balance < cost;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // A dialog, so the settings are still here afterwards.
    if (!isSignedIn) return openSignIn({ fallbackRedirectUrl: pathname, signUpFallbackRedirectUrl: pathname });
    if (!orgId) return router.push("/workspace");
    if (!request || !ready || short) return;
    onError(undefined);
    const problem = await generate({ ...request, prompt: request.prompt.trim() });
    if (problem) onError(problem);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-4">
      {children}

      <div className="mt-auto flex shrink-0 flex-col gap-2 pt-4">
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
        {!isLoaded || !isSignedIn || !orgId ? (
          <Button type="submit" variant="brand" disabled={!isLoaded} className="h-[50px] w-full rounded-xl text-[15px]">
            {!isLoaded ? "Generate" : isSignedIn ? "Set up your workspace" : "Sign in to generate"}
          </Button>
        ) : short ? (
          <>
            <Button
              nativeButton={false}
              render={<Link href="/plans" />}
              className="h-[50px] w-full rounded-xl text-[15px] font-bold"
            >
              See plans
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              This needs {formatNumber(cost)} credits. {workspace} has {formatNumber(balance)} left.
            </p>
          </>
        ) : (
          <>
            <Button
              type="submit"
              variant="brand"
              disabled={!ready || starting}
              className="h-[50px] w-full gap-2.5 rounded-xl text-[15px]"
            >
              {starting ? "Starting…" : "Generate"}
              {cost !== null && <CreditCost amount={cost} tone="onBrand" />}
            </Button>
            <p className="min-h-4 text-center text-xs text-muted-foreground">
              {!ready && missing
                ? missing
                : balance !== null && `${formatNumber(balance)} credits left in ${workspace}`}
            </p>
          </>
        )}
      </div>
    </form>
  );
}
