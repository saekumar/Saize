"use client";

import { createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { StartVideoRequest, StartVideoResponse, VideoStatusResponse } from "@/lib/video/request";

const POLL_MS = 5000;

export type Generation = {
  id: string;
  request: StartVideoRequest;
  presetName?: string;
  /** Display name of the model, e.g. "Seedance 1.0 Pro". */
  modelName: string;
  startedAt: number;
  operation?: unknown;
  status: "starting" | "pending" | "completed" | "error";
  url?: string;
  error?: string;
  warnings: string[];
};

type GenerationsContextValue = {
  generations: Generation[];
  /** Starts a render. Resolves with an error message, or null once the job is queued. */
  generate: (request: StartVideoRequest, meta: { modelName: string; presetName?: string }) => Promise<string | null>;
  dismiss: (id: string) => void;
};

const GenerationsContext = createContext<GenerationsContextValue | null>(null);

export function useGenerations() {
  const value = use(GenerationsContext);
  if (!value) throw new Error("useGenerations must be used inside <GenerationsProvider>.");
  return value;
}

/** Holds this session's renders and polls the server until each one finishes. */
export function GenerationsProvider({ children }: { children: React.ReactNode }) {
  const [generations, setGenerations] = useState<Generation[]>([]);
  const latest = useRef(generations);
  useEffect(() => {
    latest.current = generations;
  }, [generations]);

  const update = useCallback((id: string, patch: Partial<Generation>) => {
    setGenerations((list) => list.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }, []);

  const generate = useCallback<GenerationsContextValue["generate"]>(
    async (request, { modelName, presetName }) => {
      const id = crypto.randomUUID();
      setGenerations((list) => [
        { id, request, modelName, presetName, startedAt: Date.now(), status: "starting", warnings: [] },
        ...list,
      ]);

      try {
        const res = await fetch("/api/videos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        });
        const data = (await res.json()) as StartVideoResponse | { error: string };
        if (!res.ok || "error" in data) {
          const error = "error" in data ? data.error : "Could not start the video.";
          update(id, { status: "error", error });
          return error;
        }
        update(id, { status: "pending", operation: data.operation, warnings: data.warnings });
        return null;
      } catch {
        const error = "Network error. Try again.";
        update(id, { status: "error", error });
        return error;
      }
    },
    [update],
  );

  const dismiss = useCallback((id: string) => {
    setGenerations((list) => list.filter((g) => g.id !== id));
  }, []);

  const hasPending = generations.some((g) => g.status === "pending");

  useEffect(() => {
    if (!hasPending) return;
    let busy = false;

    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      const pending = latest.current.filter((g) => g.status === "pending");
      await Promise.all(
        pending.map(async (g) => {
          try {
            const res = await fetch("/api/videos/status", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ operation: g.operation }),
            });
            if (!res.ok) return; // transient; try again on the next tick
            const data = (await res.json()) as VideoStatusResponse;
            if (data.status === "completed") {
              update(g.id, { status: "completed", url: data.url, warnings: [...g.warnings, ...data.warnings] });
            } else if (data.status === "error") {
              update(g.id, { status: "error", error: data.error });
            }
          } catch {
            // Network blip: keep polling.
          }
        }),
      );
      busy = false;
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [hasPending, update]);

  return (
    <GenerationsContext value={{ generations, generate, dismiss }}>{children}</GenerationsContext>
  );
}
