import { useSyncExternalStore } from "react";
import { z } from "zod";
import { startVideoRequest, videoSettings, type StartVideoRequest } from "@/lib/video/request";

/** What the user has set up in the Create panel but not necessarily generated yet. */
export type Draft = Omit<StartVideoRequest, "presetId">;

const initial: Draft = { prompt: "", duration: 5, aspect: "16:9", resolution: "720p", sound: true };

const SETTINGS_KEY = "saize:draft:v1";
/** Separate, because the frames are big and shouldn't be rewritten on every keystroke. */
const FRAMES_KEY = "saize:draft-frames:v1";

const savedSettings = videoSettings.omit({ presetId: true }).extend({ prompt: z.string().max(2000) });
const savedFrames = startVideoRequest.pick({ startFrame: true, endFrame: true });

const listeners = new Set<() => void>();
let current: Draft | null = null;

function read<T>(key: string, schema: z.ZodType<T>): T | undefined {
  try {
    return schema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? "null")).data;
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the form still works until the page reloads.
  }
}

function getDraft() {
  return (current ??= { ...initial, ...read(SETTINGS_KEY, savedSettings), ...read(FRAMES_KEY, savedFrames) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function updateDraft(patch: Partial<Draft>) {
  current = { ...getDraft(), ...patch };
  const { startFrame, endFrame, ...settings } = current;
  if ("startFrame" in patch || "endFrame" in patch) write(FRAMES_KEY, { startFrame, endFrame });
  else write(SETTINGS_KEY, settings);
  listeners.forEach((listener) => listener());
}

/** The Create form's values. Kept in this tab, so a refresh or a sign-in redirect doesn't reset them. */
export function useDraft() {
  return [useSyncExternalStore(subscribe, getDraft, () => initial), updateDraft] as const;
}
