import type { StartVideoRequest, StartVideoResponse } from "@/lib/video/request";

export type Generation = {
  id: string;
  /** The settings used, without the uploaded frames, which are too big to keep. */
  request: Omit<StartVideoRequest, "startFrame" | "endFrame">;
  presetName?: string;
  /** Display name of the model, e.g. "Seedance 1.0 Pro". */
  modelName: string;
  startedAt: number;
  /** The Trigger.dev run doing the render, once queued. Its live status comes from useRealtimeRun. */
  run?: StartVideoResponse;
  /** Set when the render could not be queued at all. */
  error?: string;
};

const STORAGE_KEY = "saize:generations:v1";
/** Google deletes finished videos after 48 hours, and the run's read token expires then too. */
const KEEP_MS = 48 * 60 * 60 * 1000;

const EMPTY: Generation[] = [];
const listeners = new Set<() => void>();
let current: Generation[] | null = null;

/** Queued renders saved in this browser, so they survive a reload or a closed tab. */
function load(): Generation[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return (saved as Generation[]).filter((g) => g?.run?.runId && g.request && Date.now() - g.startedAt < KEEP_MS);
  } catch {
    return [];
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return;
  // Another tab changed the list. Keep what only this tab knows about.
  current = [...getGenerations().filter((g) => !g.run), ...load()];
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function getGenerations() {
  return (current ??= load());
}

export function getServerGenerations() {
  return EMPTY;
}

export function updateGenerations(change: (list: Generation[]) => Generation[]) {
  current = change(getGenerations());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current.filter((g) => g.run)));
  } catch {
    // Storage is full or blocked: the list still works until the page reloads.
  }
  listeners.forEach((listener) => listener());
}
