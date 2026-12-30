import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  UPLOAD_DAYS,
  type Clip,
  type GenerationRequest,
  type RequestOf,
  type SavedGeneration,
} from "@/lib/generation/request";

/** What the user has set up in each form but not necessarily generated yet. */
export type Drafts = {
  video: Omit<RequestOf<"video">, "kind"> & { inputs: "frames" | "references" };
  edit: Omit<RequestOf<"edit">, "kind" | "clip"> & { clip?: Clip };
  remix: Omit<RequestOf<"remix">, "kind" | "clip"> & { clip?: Clip };
  image: Omit<RequestOf<"image">, "kind">;
  speech: Omit<RequestOf<"speech">, "kind">;
};

type Tool = keyof Drafts;

const initial: Drafts = {
  video: {
    prompt: "",
    presetId: undefined,
    duration: 5,
    aspect: "16:9",
    resolution: "720p",
    sound: true,
    enhance: true,
    inputs: "frames",
    references: [],
  },
  edit: { prompt: "", references: [], resolution: "720p" },
  remix: { mode: "motion", prompt: "", references: [], resolution: "720p" },
  image: { prompt: "", references: [], aspect: "4:3", size: "1K" },
  speech: { prompt: "", voice: "Charon", delivery: "" },
};

const KEY = "saize:drafts:v2";
const listeners = new Set<() => void>();
let current: Drafts | null = null;

function getDrafts(): Drafts {
  if (current) return current;
  let saved: Partial<Drafts> = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    // Blocked or damaged storage: start with empty forms.
  }
  const merge = <T extends Tool>(tool: T): Drafts[T] => ({ ...initial[tool], ...saved[tool] });
  return (current = {
    video: merge("video"),
    edit: merge("edit"),
    remix: merge("remix"),
    image: merge("image"),
    speech: merge("speech"),
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Changes a form from anywhere, e.g. from a preset or from "Reuse". */
export function updateDraft<T extends Tool>(tool: T, patch: Partial<Drafts[T]>) {
  const drafts = getDrafts();
  current = { ...drafts, [tool]: { ...drafts[tool], ...patch } };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage is full or blocked: the form still works until the page reloads.
  }
  listeners.forEach((listener) => listener());
}

/** One form's values. Kept in this tab, so a refresh or a sign-in redirect doesn't reset them. */
export function useDraft<T extends Tool>(tool: T) {
  const { orgId } = useAuth();
  const draft = useSyncExternalStore(subscribe, () => getDrafts()[tool], () => initial[tool]);
  const update = useCallback((patch: Partial<Drafts[T]>) => updateDraft(tool, patch), [tool]);
  // Files belong to a workspace, so they don't come along to another one.
  const usable = useMemo(() => withoutForeignFiles(draft, orgId), [draft, orgId]);
  return [usable, update] as const;
}

function withoutForeignFiles<D extends Drafts[Tool]>(draft: D, orgId: string | null | undefined): D {
  const own = (path: string | undefined) => path !== undefined && path.includes(`/${orgId}/`);
  const result = { ...draft };
  if ("references" in result) result.references = result.references.filter(own);
  if ("clip" in result && !own(result.clip?.path)) result.clip = undefined;
  if ("startFrame" in result && !own(result.startFrame)) result.startFrame = undefined;
  if ("endFrame" in result && !own(result.endFrame)) result.endFrame = undefined;
  return result;
}

/** Puts an earlier generation's settings back into its form. Returns the form's address. */
export function reuse({ request, startedAt }: SavedGeneration): string | null {
  // Uploads are deleted after a while. Results are kept.
  const expired = Date.now() - startedAt > (UPLOAD_DAYS - 1) * 24 * 60 * 60 * 1000;
  const kept = (path: string | undefined) => (expired && path?.startsWith("uploads/") ? undefined : path);
  const keptAll = (paths: string[]) => paths.filter(kept);

  switch (request.kind) {
    case "video": {
      updateDraft("video", {
        ...request,
        presetId: request.presetId,
        inputs: request.references.length > 0 ? "references" : "frames",
        references: keptAll(request.references),
        startFrame: kept(request.startFrame),
        endFrame: kept(request.endFrame),
      });
      return "/create";
    }
    case "edit":
    case "remix": {
      const { kind, ...settings } = request;
      updateDraft(kind, {
        ...settings,
        references: keptAll(settings.references),
        clip: kept(settings.clip.path) ? settings.clip : undefined,
      });
      return kind === "edit" ? "/create/edit" : "/create/remix";
    }
    case "image": {
      updateDraft("image", { ...request, references: keptAll(request.references) });
      return "/image";
    }
    case "speech": {
      updateDraft("speech", request);
      return "/audio";
    }
    case "extend":
      return null;
  }
}

/** Turns a form into the request for it. Whichever inputs aren't showing stay behind. */
export function videoRequest({ inputs, ...draft }: Drafts["video"]): RequestOf<"video"> {
  return {
    kind: "video",
    ...draft,
    ...(inputs === "frames" ? { references: [] } : { startFrame: undefined, endFrame: undefined }),
  };
}

/** Null until there is a clip. */
export function clipRequest<K extends "edit" | "remix">(kind: K, draft: Drafts[K]): GenerationRequest | null {
  const { clip } = draft;
  return clip ? ({ kind, ...draft, clip } as GenerationRequest) : null;
}
