"use client";

import { useEffect, useState } from "react";
import { useRealtimeRun } from "@trigger.dev/react-hooks";
import { AlertTriangleIcon, DownloadIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useGenerations, type Generation } from "@/components/saize/generations";
import { syncGenerations, updateGenerations } from "@/components/saize/generations-store";
import { failureMessage, warningsOf } from "@/lib/video/request";
import { cn } from "@/lib/utils";
import type { generateVideo } from "@/trigger/generate-video";

/** The signed-in user's real renders, newest first, above the History rows. */
export function LiveTakes() {
  const { generations, loading } = useGenerations();
  if (loading) {
    return (
      <div role="status" className="aspect-video w-full max-w-[680px] animate-pulse rounded-[14px] border bg-card">
        <span className="sr-only">Loading your videos…</span>
      </div>
    );
  }
  if (generations.length === 0) return null;

  return (
    <>
      {generations.map((g) => (
        <LiveTakeRow key={g.id} generation={g} />
      ))}
    </>
  );
}

type Take = {
  status: "starting" | "queued" | "rendering" | "completed" | "error";
  url?: string;
  error?: string;
  warnings: string[];
};

/** Follows a render's Trigger.dev run live, without polling our own server. */
function useTake({ id, userId, run: started, error, completed, warnings: savedWarnings }: Generation): Take {
  const finished = completed || error !== undefined;
  const { run, error: connectionError } = useRealtimeRun<typeof generateVideo>(started?.runId, {
    accessToken: started?.accessToken,
    enabled: started?.accessToken !== undefined && !finished,
    // The prompt is already on screen and the video is played from our own route.
    skipColumns: ["payload", "output"],
  });
  const warnings = run ? warningsOf(run.metadata) : (savedWarnings ?? []);

  // Remember a finished video, so it shows straight away after a reload.
  const justFinished = run?.isSuccess === true && !completed;
  useEffect(() => {
    if (!justFinished) return;
    updateGenerations((list) => list.map((g) => (g.id === id ? { ...g, completed: true, warnings } : g)));
  });

  // Losing the live connection says nothing about the render, so check on it through our server instead.
  const connectionLost = connectionError !== undefined && !finished && !run?.isCompleted;
  useEffect(() => {
    if (!connectionLost) return;
    void syncGenerations(userId);
    const timer = setInterval(() => syncGenerations(userId), 10_000);
    return () => clearInterval(timer);
  }, [connectionLost, userId]);

  if (error) return { status: "error", error, warnings };
  if (!started) return { status: "starting", warnings };
  if (completed || run?.isSuccess) return { status: "completed", url: `/api/videos/${started.runId}`, warnings };
  if (run?.isCompleted) return { status: "error", error: failureMessage(run), warnings };
  return { status: run?.startedAt ? "rendering" : "queued", warnings };
}

function LiveTakeRow({ generation: g }: { generation: Generation }) {
  const { dismiss } = useGenerations();
  const take = useTake(g);
  const aspectClass =
    g.request.aspect === "9:16" ? "aspect-[9/16] max-h-[420px]" : g.request.aspect === "1:1" ? "aspect-square max-h-[420px]" : "aspect-video";

  return (
    <article className="flex flex-wrap gap-5">
      <div className="flex max-w-[680px] min-w-[min(100%,280px)] flex-[1.9] justify-center">
        {take.status === "completed" ? (
          <video
            src={take.url}
            controls
            playsInline
            loop
            className={cn("w-full rounded-[14px] bg-black object-contain", aspectClass)}
          />
        ) : take.status === "error" ? (
          <div className={cn("flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-destructive/40 bg-card p-6 text-center", aspectClass)}>
            <AlertTriangleIcon className="size-6 text-destructive" aria-hidden />
            <p className="text-sm font-semibold">Render failed</p>
            <p className="max-w-sm text-xs text-muted-foreground">{take.error}</p>
          </div>
        ) : (
          <RenderingState generation={g} status={take.status} className={aspectClass} />
        )}
      </div>

      <div className="flex min-w-[300px] flex-1 flex-col gap-3.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          {take.status === "completed" ? (
            <span className="eyebrow">
              {new Date(g.startedAt).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}
            </span>
          ) : take.status === "error" ? (
            <span className="text-xs font-semibold tracking-[0.08em] text-destructive uppercase">Failed</span>
          ) : (
            <span className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] uppercase">
              <span className="size-2 animate-pulse rounded-full bg-brand" aria-hidden />
              {take.status === "rendering" ? "In progress" : "Queued"}
            </span>
          )}
          {(take.status === "completed" || take.status === "error") && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7 rounded-lg text-muted-foreground"
              onClick={() => dismiss(g.id)}
            >
              <XIcon className="size-3.5" />
              <span className="sr-only">Remove from list</span>
            </Button>
          )}
        </div>

        <p className="text-sm leading-[21px]">{g.request.prompt}</p>

        <div className="flex flex-wrap gap-1.5">
          {[g.modelName, g.presetName, `${g.request.duration}s`, `${g.request.aspect} · ${g.request.resolution}`]
            .filter(Boolean)
            .map((value) => (
              <Badge key={value} variant="secondary" className="h-6 rounded-md px-2 text-xs">
                {value}
              </Badge>
            ))}
        </div>

        {take.warnings.length > 0 && (
          <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
            {take.warnings.map((w) => (
              <li key={w}>Note: {w}</li>
            ))}
          </ul>
        )}

        {take.status === "completed" && (
          <div className="flex flex-wrap gap-1.5">
            <Button
              nativeButton={false}
              render={<a href={`${take.url}?download`} download={`saize-${g.id.slice(0, 8)}.mp4`} />}
              className="h-[34px] gap-1.5 rounded-[9px] px-3 text-[13px] font-bold"
            >
              <DownloadIcon className="size-3.5" />
              Download
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

/** The video APIs report no percentage, so show elapsed time instead of a fake bar. */
function RenderingState({
  generation,
  status,
  className,
}: {
  generation: Generation;
  status: Take["status"];
  className?: string;
}) {
  const elapsed = useElapsed(generation.startedAt);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative flex w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[14px] border bg-card",
        className,
      )}
    >
      <div
        className="absolute inset-0 animate-pulse opacity-40"
        style={{ backgroundImage: "radial-gradient(60% 70% at 60% 40%, #7A3A1C 0%, transparent 70%)" }}
        aria-hidden
      />
      <span className="display-type relative text-[40px] normal-case tabular-nums">
        {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
      </span>
      <p className="relative text-[13px] text-muted-foreground">
        {status === "rendering" ? "Rendering · usually a few minutes" : "Waiting for a render worker…"}
      </p>
    </div>
  );
}

function useElapsed(since: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.floor((now - since) / 1000));
}
