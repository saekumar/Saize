"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  getGenerations,
  getServerGenerations,
  subscribe,
  syncGenerations,
  updateGenerations,
  type Generation,
} from "@/components/saize/generations-store";
import type { StartVideoRequest, StartVideoResponse } from "@/lib/video/request";

export type { Generation };

type GenerationsContextValue = {
  generations: Generation[];
  /** There are saved renders, but we don't know yet who is signed in to see them. */
  loading: boolean;
  /** A render was asked for and isn't confirmed yet, even if the page was reloaded since. */
  starting: boolean;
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

/** Lists the signed-in user's renders. The renders themselves run on Trigger.dev. */
export function GenerationsProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const [posting, setPosting] = useState(false);
  const busy = useRef(false);
  const all = useSyncExternalStore(subscribe, getGenerations, getServerGenerations);
  const generations = useMemo(() => all.filter((g) => g.userId === userId && !g.dismissed), [all, userId]);

  // Ask the server once per visit. If a reload or a dropped connection cut off its answer
  // to Generate, keep asking until the render shows up. This only reads, it never starts one.
  const unconfirmed = generations.some((g) => !g.run && !g.error);
  useEffect(() => {
    if (!userId) return;
    void syncGenerations(userId);
    if (!unconfirmed || posting) return;
    const timer = setInterval(() => syncGenerations(userId), 3000);
    return () => clearInterval(timer);
  }, [userId, unconfirmed, posting]);

  const generate = useCallback<GenerationsContextValue["generate"]>(async (request, { modelName, presetName }) => {
    if (!userId) return "Sign in to generate videos.";
    // Clicks can arrive faster than the button gets disabled.
    if (busy.current) return null;
    busy.current = true;
    const id = crypto.randomUUID();
    const update = (patch: Partial<Generation>) =>
      updateGenerations((list) => list.map((g) => (g.id === id ? { ...g, ...patch } : g)));

    const settings = { ...request, startFrame: undefined, endFrame: undefined };
    // Saved before the server answers, so reloading the page now doesn't lose it.
    updateGenerations((list) => [
      { id, userId, request: settings, modelName, presetName, startedAt: Date.now() },
      ...list,
    ]);

    // It may have been queued anyway, so leave it to syncGenerations to find out.
    const unsure = "Lost the connection. Checking whether your video started…";
    setPosting(true);
    try {
      const res = await fetch("/api/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...request, id }),
      });
      if (res.status === 502) return unsure;
      const data = (await res.json()) as StartVideoResponse | { error: string };
      if (!res.ok || "error" in data) {
        const error = "error" in data ? data.error : "Could not start the video.";
        update({ error });
        return error;
      }
      if (getGenerations().some((g) => g.id !== id && g.run?.runId === data.runId)) {
        // The server returned a render that is already listed.
        updateGenerations((list) =>
          list.filter((g) => g.id !== id).map((g) => (g.run?.runId === data.runId ? { ...g, dismissed: false } : g)),
        );
        return "You started this same video moments ago, so you weren't charged again. For another version, change something or wait 5 minutes.";
      }
      update({ run: data, error: undefined });
      return null;
    } catch {
      return unsure;
    } finally {
      busy.current = false;
      setPosting(false);
    }
  }, [userId]);

  const dismiss = useCallback((id: string) => {
    const runId = getGenerations().find((g) => g.id === id)?.run?.runId;
    updateGenerations((list) => list.map((g) => (g.id === id ? { ...g, dismissed: true } : g)));
    // If this fails, the video stays hidden in this browser only.
    if (runId) void fetch(`/api/videos/${runId}`, { method: "DELETE", keepalive: true }).catch(() => {});
  }, []);

  return (
    <GenerationsContext
      value={{
        generations,
        loading: !isLoaded && all.some((g) => !g.dismissed),
        starting: posting || unconfirmed,
        generate,
        dismiss,
      }}
    >
      {children}
    </GenerationsContext>
  );
}
