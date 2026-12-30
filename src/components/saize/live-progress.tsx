"use client";

import { useEffect, useState } from "react";
import { useRealtimeRun } from "@trigger.dev/react-hooks";
import { CheckIcon } from "lucide-react";
import { formatSeconds, formatTime } from "@/components/saize/format";
import { refreshBalance, refreshList } from "@/components/saize/studio-store";
import { mediaOf, remixSteps, type SavedGeneration } from "@/lib/generation/request";
import { cn } from "@/lib/utils";
import type { remixVideo } from "@/trigger/remix-video";

const ENDED = new Set(["COMPLETED", "CANCELED", "FAILED", "CRASHED", "SYSTEM_FAILURE", "EXPIRED", "TIMED_OUT"]);

export function isLive(generation: SavedGeneration) {
  return !generation.completed && !generation.error;
}

/** Follows the run on Trigger.dev, and reloads the list once it ends. Watching never starts or pays for anything. */
function useLiveRun({ run }: SavedGeneration) {
  const live = useRealtimeRun<typeof remixVideo>(run?.runId, {
    accessToken: run?.accessToken,
    enabled: Boolean(run?.accessToken),
    skipColumns: ["payload", "output"],
  });
  const ended = live.run !== undefined && ENDED.has(live.run.status);
  const blind = Boolean(run) && (!run?.accessToken || live.error !== undefined);

  useEffect(() => {
    if (!ended && !blind) return;
    if (ended) {
      void refreshList();
      void refreshBalance();
    }
    // Ended: the list may take a moment to catch up. Blind: the live connection is gone, so ask now and then.
    const timer = setInterval(
      () => {
        void refreshList();
        if (blind) void refreshBalance();
      },
      ended ? 3000 : 10_000,
    );
    return () => clearInterval(timer);
  }, [ended, blind]);

  return live.run;
}

function useElapsed(startedAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return formatSeconds(Math.max(0, (now - startedAt) / 1000));
}

const usually = {
  video: "Rendering · usually a few minutes",
  image: "Drawing · usually under a minute",
  audio: "Speaking · usually under a minute",
};

/** Fills the place where the result will be. */
export function LiveProgress({ generation, className }: { generation: SavedGeneration; className?: string }) {
  const run = useLiveRun(generation);
  const elapsed = useElapsed(generation.startedAt);
  const waiting = !generation.run || run?.status === "QUEUED" || run?.status === "PENDING_VERSION";

  return (
    <div
      role="status"
      className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border bg-card p-4 text-center", className)}
    >
      <span className="display-type text-4xl tabular-nums" aria-hidden>
        {elapsed}
      </span>
      <span className="text-[13px] text-muted-foreground">
        {waiting ? "Waiting for a free spot" : usually[mediaOf(generation.request.kind)]}
      </span>
    </div>
  );
}

/** A remix has steps worth watching, so it shows those next to the timer. */
export function RemixSteps({ generation }: { generation: SavedGeneration }) {
  const run = useLiveRun(generation);
  const step = typeof run?.metadata?.step === "number" ? run.metadata.step : 0;

  return (
    <div className="flex flex-col gap-3">
      <span className="eyebrow flex items-center gap-2 text-brand">
        <LiveDot />
        Step {step + 1} of {remixSteps.length}
      </span>
      <ol className="flex flex-col gap-2.5">
        {remixSteps.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5 text-[13px]",
              index === step ? "font-semibold" : index > step && "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex size-[18px] shrink-0 items-center justify-center rounded-full border-2",
                index < step && "border-foreground bg-foreground text-background",
                index === step && "border-brand",
              )}
              aria-hidden
            >
              {index < step && <CheckIcon className="size-2.5" strokeWidth={4} />}
            </span>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function InProgress({ generation }: { generation: SavedGeneration }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="eyebrow flex items-center gap-2 text-brand">
        <LiveDot />
        In progress
      </span>
      <span className="text-xs text-muted-foreground">
        Started {formatTime(generation.startedAt)} by {generation.userName}. You can close this page.
      </span>
    </div>
  );
}

function LiveDot() {
  return <span className="size-2 animate-pulse rounded-full bg-brand motion-reduce:animate-none" aria-hidden />;
}
