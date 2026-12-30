import { z } from "zod";

/** What each tool can ask for. Shared by the forms, the API route and the tasks. */
export const aspects = ["16:9", "9:16"] as const;
export const resolutions = ["360p", "720p", "1080p", "4k"] as const;
export const editResolutions = ["720p", "1080p"] as const;
export const imageAspects = ["1:1", "4:3", "3:4", "3:2", "2:3", "16:9", "9:16", "21:9"] as const;
export const imageSizes = ["1K", "2K", "4K"] as const;
export const remixModes = ["motion", "swap"] as const;

export const VIDEO_SECONDS = { min: 3, max: 15 };
/** Gemini Omni's limit when a video has both a start and an end frame. */
export const TWO_FRAME_MAX_SECONDS = 10;
export const EXTEND_SECONDS = { min: 3, max: 10 };
export const EXTENDED_MAX_SECONDS = 30;
export const MAX_REFERENCES = 6;
export const MAX_PROMPT = 2000;
/** Longest clip Gemini Omni can edit. */
export const MAX_CLIP_SECONDS = 15;
export const MAX_CLIP_BYTES = 200 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Uploads are deleted from our storage after this long. Results are kept. */
export const UPLOAD_DAYS = 30;
/** How much a workspace can have uploaded at once. Little until it first picks a plan, because anyone can create one. */
export const MAX_STORED_BYTES = { free: 500 * 1024 * 1024, paid: 5 * 1024 * 1024 * 1024 };

/** File extension per accepted type. */
export const imageTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const clipTypes: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };

/** Where a file sits in our private storage. The server also checks that it belongs to the workspace. */
const storedFile = z.string().regex(/^(uploads|generations)\/org_\w+\/[\w-]+\.\w{3,4}$/, "Upload the file again.");

const prompt = z.string().trim().min(1, "Describe it first.").max(MAX_PROMPT);
const references = z.array(storedFile).max(MAX_REFERENCES);

const clip = z.object({
  path: storedFile,
  name: z.string().max(200),
  /** As measured by the browser. It sets the price, so the task measures again before rendering. */
  seconds: z
    .number()
    .min(1, "Clips must be at least 1 second long.")
    .max(MAX_CLIP_SECONDS, `Clips can be up to ${MAX_CLIP_SECONDS} seconds long.`),
  portrait: z.boolean(),
});

export type Clip = z.infer<typeof clip>;

const videoRequest = z.object({
  kind: z.literal("video"),
  prompt,
  presetId: z.string().max(40).optional(),
  duration: z.number().int().min(VIDEO_SECONDS.min).max(VIDEO_SECONDS.max),
  aspect: z.enum(aspects),
  resolution: z.enum(resolutions),
  sound: z.boolean(),
  /** Have a text model fill in the prompt before rendering. */
  enhance: z.boolean(),
  startFrame: storedFile.optional(),
  endFrame: storedFile.optional(),
  /** People, products or places to keep looking the same. Can't be combined with frames. */
  references,
});

const editRequest = z.object({
  kind: z.literal("edit"),
  prompt,
  clip,
  references,
  resolution: z.enum(editResolutions),
});

const remixRequest = z.object({
  kind: z.literal("remix"),
  /** "motion" keeps the movement and rebuilds the scene. "swap" changes one thing and keeps the rest. */
  mode: z.enum(remixModes),
  prompt,
  clip,
  references,
  resolution: z.enum(editResolutions),
});

const extendRequest = z.object({
  kind: z.literal("extend"),
  prompt,
  /** The generation to continue. */
  sourceId: z.uuid(),
  duration: z.number().int().min(EXTEND_SECONDS.min).max(EXTEND_SECONDS.max),
  resolution: z.enum(resolutions),
});

const imageRequest = z.object({
  kind: z.literal("image"),
  prompt,
  references,
  aspect: z.enum(imageAspects),
  size: z.enum(imageSizes),
});

const speechRequest = z.object({
  kind: z.literal("speech"),
  /** The words to say. */
  prompt,
  voice: z.string().regex(/^[A-Z][a-z]+$/),
  /** How to say them. */
  delivery: z.string().trim().max(200),
});

export const generationRequest = z
  .discriminatedUnion("kind", [videoRequest, editRequest, remixRequest, extendRequest, imageRequest, speechRequest])
  .superRefine((request, ctx) => {
    if (request.kind !== "video") return;
    if (request.references.length > 0 && (request.startFrame || request.endFrame)) {
      ctx.addIssue({ code: "custom", message: "Use either frames or references, not both." });
    }
    if (request.startFrame && request.endFrame && request.duration > TWO_FRAME_MAX_SECONDS) {
      ctx.addIssue({
        code: "custom",
        message: `With a start and an end frame, a video can be up to ${TWO_FRAME_MAX_SECONDS} seconds long.`,
      });
    }
  });

export type GenerationRequest = z.infer<typeof generationRequest>;
export type GenerationKind = GenerationRequest["kind"];
export type RequestOf<K extends GenerationKind> = Extract<GenerationRequest, { kind: K }>;

/** What POST /api/generations accepts: the request, plus the id the browser already lists it under. */
export const newGeneration = z.object({ id: z.uuid(), request: generationRequest });

/** All a task gets. The request itself is in the database. */
export const generationPayload = z.object({ generationId: z.uuid() });

/** What POST /api/generations returns. The id is an earlier one if this was the same click again. */
export type StartedGeneration = { id: string; run: RunAccess };

/** The Trigger.dev run doing the work, and a token that can only read that run. */
export type RunAccess = { runId: string; accessToken?: string };

/** One of the workspace's generations, as GET /api/generations lists it. */
export type SavedGeneration = {
  id: string;
  orgId: string;
  userId: string;
  userName: string;
  request: GenerationRequest;
  modelName: string;
  cost: number;
  startedAt: number;
  /** The token is only there while there is something left to follow. */
  run?: RunAccess;
  completed: boolean;
  /** Length of the finished video. */
  seconds?: number;
  /** Set once the result is in our own storage, so it can be used as an input. */
  file?: string;
  /** The result can be shown already, but a copy of it is still being made. */
  saving?: boolean;
  /** Whether there is a small copy of the video to watch. */
  light?: boolean;
  /** Whether Gemini can still continue this video. */
  extendable: boolean;
  /** Why it failed, if it did. */
  error?: string;
  warnings: string[];
};

export type Media = "video" | "image" | "audio";

export function modelName(kind: GenerationKind) {
  if (kind === "image") return "Nano Banana 3";
  if (kind === "speech") return "Gemini 3.8 Flash TTS";
  return "Gemini Omni 1.2 Flash";
}

export function mediaOf(kind: GenerationKind): Media {
  return kind === "image" ? "image" : kind === "speech" ? "audio" : "video";
}

export function isUnfinished(status: string) {
  return status === "queued" || status === "rendering";
}

/** Every stored file a request uses. */
export function filesOf(request: GenerationRequest): string[] {
  switch (request.kind) {
    case "video":
      return [request.startFrame, request.endFrame, ...request.references].filter((path) => path !== undefined);
    case "edit":
    case "remix":
      return [request.clip.path, ...request.references];
    case "image":
      return request.references;
    case "extend":
    case "speech":
      return [];
  }
}

export function kindLabel(request: GenerationRequest) {
  switch (request.kind) {
    case "video":
      return "Video";
    case "edit":
      return "Edit";
    case "remix":
      return request.mode === "motion" ? "Motion transfer" : "Element swap";
    case "extend":
      return "Extension";
    case "image":
      return "Image";
    case "speech":
      return "Speech";
  }
}

/** One line for the credit activity, e.g. "Video, 5s 720p". */
export function describeRequest(request: GenerationRequest) {
  const label = kindLabel(request);
  switch (request.kind) {
    case "video":
    case "extend":
      return `${label}, ${request.duration}s ${request.resolution}`;
    case "edit":
    case "remix":
      return `${label}, ${Math.ceil(request.clip.seconds)}s ${request.resolution}`;
    case "image":
      return `${label}, ${request.size}`;
    case "speech":
      return label;
  }
}

/** What to tell the user about a run that ended without a result. */
export function failureMessage(run: { status: string; error?: { message: string } }) {
  if (run.status === "EXPIRED") return "No worker picked this up in time. Check that Trigger.dev is running.";
  if (run.status === "CANCELED") return "This was cancelled.";
  return run.error?.message || "This failed. Try again.";
}

/** What a remix goes through, in order. The task reports how far it is in the run's metadata. */
export const remixSteps = [
  "Prepare your clip",
  "Study the motion and camera",
  "Plan the new scene",
  "Render the video",
  "Save to your library",
] as const;
