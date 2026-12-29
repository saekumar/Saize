import type { SavedVideo, StartVideoResponse, VideoSettings } from "@/lib/video/request";

export type Generation = {
  id: string;
  /** The signed-in user who started it, so people sharing a browser don't see each other's. */
  userId: string;
  request: VideoSettings;
  presetName?: string;
  /** Display name of the model, e.g. "Seedance 1.0 Pro". */
  modelName: string;
  startedAt: number;
  /** The Trigger.dev run doing the render, once queued. Its live status comes from useRealtimeRun. */
  run?: StartVideoResponse;
  /** Known to have finished, so there is nothing left to follow live. */
  completed?: boolean;
  /** Why there is no video: the render failed, or could not be queued at all. */
  error?: string;
  warnings?: string[];
  /** Removed from the list by the user. Kept so the server's copy doesn't bring it back. */
  dismissed?: boolean;
};

const STORAGE_KEY = "saize:generations:v1";
/** Google deletes finished videos after 48 hours, and the run's read token expires then too. */
const KEEP_MS = 48 * 60 * 60 * 1000;
/** How long to wait for a render nobody confirmed, e.g. because the page was reloaded right after Generate. */
const CONFIRM_MS = 60 * 1000;

const EMPTY: Generation[] = [];
const listeners = new Set<() => void>();
let current: Generation[] | null = null;

/** Renders saved in this browser, so the list shows at once and a reload right after Generate loses nothing. */
function load(): Generation[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return (saved as Generation[]).filter((g) => g?.id && g.userId && g.request && Date.now() - g.startedAt < KEEP_MS);
  } catch {
    return [];
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return;
  // Another tab changed the list. Keep what only this tab knows about.
  current = [...getGenerations().filter((g) => g.error && !g.run), ...load()];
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current.filter((g) => g.run || !g.error)));
  } catch {
    // Storage is full or blocked: the list still works until the page reloads.
  }
  listeners.forEach((listener) => listener());
}

function sameRequest(a: VideoSettings, b: VideoSettings) {
  return (Object.keys(a) as (keyof VideoSettings)[]).every((key) => a[key] === b[key]);
}

/** Brings in the signed-in user's renders from the server, which knows about all of them. */
export async function syncGenerations() {
  const res = await fetch("/api/videos").catch(() => null);
  if (!res?.ok) return;
  const saved = (await res.json()) as SavedVideo[];

  updateGenerations((list) => {
    const missing = new Map(saved.map((video) => [video.run.runId, video]));
    const known = list.flatMap((g): Generation[] => {
      const video = saved.find((v) => v.id === g.id || v.run.runId === g.run?.runId);
      if (video) {
        missing.delete(video.run.runId);
        return [
          { ...g, run: g.run ?? video.run, completed: video.completed, error: video.error, warnings: video.warnings },
        ];
      }
      if (!g.run && !g.error && Date.now() - g.startedAt > CONFIRM_MS) {
        // A repeat of a video that was already running never gets a run of its own.
        if (saved.some((v) => sameRequest(v.request, g.request))) return [];
        return [{ ...g, error: "This video never started. Try again." }];
      }
      return [g];
    });
    return [...known, ...missing.values()].sort((a, b) => b.startedAt - a.startedAt);
  });
}
