"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PricingTable, useAuth, useClerk, useOrganizationList } from "@clerk/nextjs";
import type { CreditSummary } from "@/app/api/credits/route";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDay, formatNumber, formatTime } from "@/components/saize/format";
import { useWorkspaceName } from "@/components/saize/studio";
import { planCredits } from "@/lib/credits/plans";
import { creditCost } from "@/lib/credits/pricing";
import type { GenerationRequest } from "@/lib/generation/request";
import { cn } from "@/lib/utils";

/** Plans and credits belong to a workspace, so this asks for one first. */
function NeedsWorkspace({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, orgId } = useAuth();
  const { openSignIn } = useClerk();
  if (!isLoaded) return <p role="status" className="py-24 text-center text-sm text-muted-foreground">Loading…</p>;
  if (orgId) return children;
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-16 text-center">
      <p className="max-w-sm text-[15px]">Plans and credits belong to a workspace, so everyone on the team shares them.</p>
      {isSignedIn ? (
        <Button variant="brand" nativeButton={false} render={<Link href="/workspace" />} className="h-11 rounded-xl px-5">
          Set up your workspace
        </Button>
      ) : (
        <Button variant="brand" onClick={() => openSignIn()} className="h-11 rounded-xl px-5">
          Sign in
        </Button>
      )}
    </div>
  );
}

const video = (resolution: "720p" | "1080p"): GenerationRequest => ({
  kind: "video",
  prompt: "",
  duration: 5,
  aspect: "16:9",
  resolution,
  sound: true,
  enhance: true,
  references: [],
});

const examples = [
  { label: "5-second video, 720p", credits: creditCost(video("720p")) },
  { label: "5-second video, 1080p", credits: creditCost(video("1080p")) },
  { label: "Image, 1K", credits: creditCost({ kind: "image", prompt: "", references: [], aspect: "4:3", size: "1K" }) },
];

const plans = Object.values(planCredits);

export function PlansView() {
  const { orgId } = useAuth();
  const workspace = useWorkspaceName();

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-12">
      <header className="flex flex-col items-center gap-3 pt-6 text-center">
        <h1 className="display-type text-4xl leading-none text-balance">One plan, one shared balance</h1>
        <p className="text-[15px] text-muted-foreground">
          Everyone in {orgId ? workspace : "your workspace"} creates from the same monthly credits.
        </p>
      </header>
      <NeedsWorkspace>
        <PricingTable for="organization" highlightedPlan="team" newSubscriptionRedirectUrl="/credits" />
      </NeedsWorkspace>
      <section className="flex flex-col gap-4">
        <h2 className="display-type text-2xl">What a month makes</h2>
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="px-5 py-3.5 font-medium">Pick one, or mix them</th>
                <th scope="col" className="px-5 py-3.5 text-right font-medium">Credits each</th>
                {plans.map(({ name, credits }) => (
                  <th key={name} scope="col" className="px-5 py-3.5 text-right font-medium">
                    {name}, {formatNumber(credits)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {examples.map((example) => (
                <tr key={example.label} className="border-b last:border-0">
                  <th scope="row" className="px-5 py-3.5 text-left font-semibold">{example.label}</th>
                  <td className="px-5 py-3.5 text-right tabular-nums">{example.credits}</td>
                  {plans.map(({ name, credits }) => (
                    <td key={name} className="px-5 py-3.5 text-right tabular-nums">
                      {formatNumber(Math.floor(credits / example.credits))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function CreditDetails({ orgId }: { orgId: string }) {
  const workspace = useWorkspaceName();
  const { openOrganizationProfile } = useClerk();
  const [summary, setSummary] = useState<CreditSummary>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const res = await fetch("/api/credits?activity").catch(() => null);
      const answer = res?.ok ? ((await res.json()) as CreditSummary) : null;
      if (!current) return;
      if (answer) setSummary(answer);
      setError(!answer);
    };
    void load();
    // Someone else's work also spends from this balance.
    window.addEventListener("focus", load);
    return () => {
      current = false;
      window.removeEventListener("focus", load);
    };
  }, [orgId]);

  if (!summary) {
    return (
      <p role="status" className="py-24 text-center text-sm text-muted-foreground">
        {error ? "Could not load your credits. Reload the page to try again." : "Loading your credits…"}
      </p>
    );
  }
  const { balance, month, activity = [] } = summary;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted-foreground">{workspace}</span>
          <h1 className="display-type text-[44px] leading-none tabular-nums">{formatNumber(balance)} credits</h1>
          <p className="text-sm text-muted-foreground">
            {month
              ? `${month.note}. These credits expire on ${formatDay(month.endsAt)}, when a renewed plan adds the next month's.`
              : "No active plan. Pick one to get credits every month."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" className="h-10 rounded-[10px] px-4 text-sm font-semibold" onClick={() => openOrganizationProfile()}>
            Members
          </Button>
          <Button nativeButton={false} render={<Link href="/plans" />} className="h-10 rounded-[10px] px-4 text-sm font-semibold">
            {month ? "Change plan" : "See plans"}
          </Button>
        </div>
      </header>
      <section className="flex flex-col gap-4">
        <h2 className="display-type text-2xl">Activity</h2>
        {activity.length === 0 ? (
          <p className="rounded-2xl border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            Every credit added or spent will be listed here.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="px-5 py-3.5 font-medium">When</th>
                  <th scope="col" className="px-5 py-3.5 font-medium">What</th>
                  <th scope="col" className="px-5 py-3.5 font-medium">Who</th>
                  <th scope="col" className="px-5 py-3.5 text-right font-medium">Credits</th>
                </tr>
              </thead>
              <tbody>
                {activity.map(({ id, at, note, userName, amount }) => (
                  <tr key={id} className="border-b last:border-0">
                    <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground">
                      {formatDay(at)} {formatTime(at)}
                    </td>
                    <td className="px-5 py-3.5">{note}</td>
                    <td className="px-5 py-3.5 text-muted-foreground">{userName ?? "Saize"}</td>
                    <td className={cn("px-5 py-3.5 text-right font-semibold tabular-nums", amount > 0 && "text-brand")}>
                      {amount > 0 ? "+" : "−"}
                      {formatNumber(Math.abs(amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export function CreditsView() {
  const { orgId } = useAuth();
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-10 pt-6">
      <NeedsWorkspace>{orgId && <CreditDetails key={orgId} orgId={orgId} />}</NeedsWorkspace>
    </div>
  );
}

const listWith = { userMemberships: true, userInvitations: true } as const;

export function WorkspaceView() {
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const { isLoaded, createOrganization, setActive, userMemberships, userInvitations } = useOrganizationList(listWith);
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function attempt(work: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (problem) {
      console.error("[workspace]", problem);
      setError("That didn't work. Check your connection and try again.");
      setBusy(false);
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isSignedIn) return openSignIn({ fallbackRedirectUrl: "/workspace", signUpFallbackRedirectUrl: "/workspace" });
    if (!isLoaded || !name.trim() || busy) return;
    void attempt(async () => {
      const organization = await createOrganization({ name: name.trim() });
      await setActive({ organization: organization.id });
      router.push("/plans");
    });
  }

  const memberships = userMemberships?.data ?? [];
  const invitations = userInvitations?.data ?? [];

  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="flex flex-col justify-center gap-8 px-6 py-12 lg:px-20">
        <div className="flex max-w-[400px] flex-col gap-3">
          <h1 className="display-type text-4xl leading-none">Set up your workspace</h1>
          <p className="text-[15px] leading-6 text-muted-foreground">
            Your team shares its credits and everything it makes here. You can invite people once it exists.
          </p>
        </div>
        <form onSubmit={onSubmit} className="flex max-w-[400px] flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="workspace-name">Workspace name</Label>
            <Input
              id="workspace-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
              autoComplete="organization"
              className="h-11 rounded-[10px]"
            />
          </div>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <Button
            type="submit"
            variant="brand"
            disabled={!authLoaded || busy || (isSignedIn && !name.trim())}
            className="h-[50px] rounded-xl text-[15px]"
          >
            {authLoaded && !isSignedIn ? "Sign in to continue" : busy ? "One moment…" : "Create workspace"}
          </Button>
        </form>
        {(memberships.length > 0 || invitations.length > 0) && (
          <div className="flex max-w-[400px] flex-col gap-2">
            <h2 className="text-sm font-semibold">Or open one you already have</h2>
            {memberships.map(({ organization }) => (
              <Button
                key={organization.id}
                variant="secondary"
                disabled={busy}
                className="h-11 justify-start rounded-[10px] px-4"
                onClick={() =>
                  attempt(async () => {
                    await setActive?.({ organization: organization.id });
                    router.push("/create");
                  })
                }
              >
                {organization.name}
              </Button>
            ))}
            {invitations.map((invitation) => (
              <Button
                key={invitation.id}
                variant="secondary"
                disabled={busy}
                className="h-11 justify-start rounded-[10px] px-4"
                onClick={() =>
                  attempt(async () => {
                    await invitation.accept();
                    await setActive?.({ organization: invitation.publicOrganizationData.id });
                    router.push("/create");
                  })
                }
              >
                Join {invitation.publicOrganizationData.name}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="relative hidden lg:block">
        <Image src="/images/team-hero.webp" alt="" fill sizes="50vw" className="object-cover" />
      </div>
    </div>
  );
}
