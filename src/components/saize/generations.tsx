"use client";

import { createContext, use, useCallback, useSyncExternalStore } from "react";
import {
  getGenerations,
  getServerGenerations,
  subscribe,
  updateGenerations,
  type Generation,
} from "@/components/saize/generations-store";
import type { StartVideoRequest, StartVideoResponse } from "@/lib/video/request";

export type { Generation };

type GenerationsContextValue = {
  generations: Generation[];
  /** Queues a render. Resolves with an error message, or null once the run exists. */
  generate: (request: StartVideoRequest, meta: { modelName: string; presetName?: string }) => Promise<string | null>;
  dismiss: (id: string) => void;
};

const GenerationsContext = createContext<GenerationsContextValue | null>(null);

export function useGenerations() {
  const value = use(GenerationsContext);
  if (!value) throw new Error("useGenerations must be used inside <GenerationsProvider>.");
  return value;
}

/** Remembers which renders this browser started. The renders themselves run on Trigger.dev. */
export function GenerationsProvider({ children }: { children: React.ReactNode }) {
  const generations = useSyncExternalStore(subscribe, getGenerations, getServerGenerations);

  const generate = useCallback<GenerationsContextValue["generate"]>(async (request, { modelName, presetName }) => {
    const id = crypto.randomUUID();
    const update = (patch: Partial<Generation>) =>
      updateGenerations((list) => list.map((g) => (g.id === id ? { ...g, ...patch } : g)));

    const settings = { ...request, startFrame: undefined, endFrame: undefined };
    updateGenerations((list) => [
      { id, request: settings, modelName, presetName, startedAt: Date.now() },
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
        update({ error });
        return error;
      }
      update({ run: data });
      return null;
    } catch {
      const error = "Network error. Try again.";
      update({ error });
      return error;
    }
  }, []);

  const dismiss = useCallback((id: string) => {
    updateGenerations((list) => list.filter((g) => g.id !== id));
  }, []);

  return (
    <GenerationsContext value={{ generations, generate, dismiss }}>{children}</GenerationsContext>
  );
}
