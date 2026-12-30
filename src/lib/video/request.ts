import { z } from "zod";

/** Settings the Create panel can send. Shared by the client form and the API route. */
export const durations = [5, 10] as const;
export const aspects = ["16:9", "9:16", "1:1"] as const;
export const resolutions = ["720p", "1080p"] as const;

/** Frames travel as data URLs. Trigger.dev caps a task's input at 3 MB, so two frames must fit in that. */
export const MAX_FRAME_CHARS = 1_400_000;

const frameImage = z
  .string()
  .startsWith("data:image/")
  .max(MAX_FRAME_CHARS)
  .optional();

export const startVideoRequest = z.object({
  prompt: z.string().trim().min(1, "Describe the shot first.").max(2000),
  presetId: z.string().optional(),
  duration: z.union(durations.map((d) => z.literal(d))),
  aspect: z.enum(aspects),
  resolution: z.enum(resolutions),
  sound: z.boolean(),
  startFrame: frameImage,
  endFrame: frameImage,
});

export type StartVideoRequest = z.infer<typeof startVideoRequest>;

/** What POST /api/videos accepts: the settings, plus the id the browser already lists the video under. */
export const queueVideoRequest = startVideoRequest.extend({ id: z.uuid() });

/** What the generate-video task gets: the settings, plus the database row to keep up to date. */
export const renderVideoRequest = startVideoRequest.extend({ videoId: z.uuid() });

/** The settings worth showing again later. The frames are too big to keep. */
export const videoSettings = startVideoRequest.omit({ startFrame: true, endFrame: true });

export type VideoSettings = z.infer<typeof videoSettings>;

/** What POST /api/videos returns: the Trigger.dev run, and a token that can only read that run. */
export type StartVideoResponse = {
  runId: string;
  accessToken: string;
};

/** One of the signed-in user's videos, as GET /api/videos lists it. */
export type SavedVideo = {
  id: string;
  userId: string;
  request: VideoSettings;
  presetName?: string;
  modelName: string;
  startedAt: number;
  /** The token is only there while there is something left to follow. */
  run: { runId: string; accessToken?: string };
  completed: boolean;
  /** Why the render failed, if it did. */
  error?: string;
  warnings: string[];
};

export function isUnfinished(status: string) {
  return status === "queued" || status === "rendering";
}

/** What to tell the user about a run that ended without a video. */
export function failureMessage(run: { status: string; error?: { message: string } }) {
  if (run.status === "EXPIRED") return "No worker picked this render up in time. Check that Trigger.dev is running.";
  if (run.status === "CANCELED") return "This render was cancelled.";
  return run.error?.message || "The render failed. Try again.";
}

export function warningsOf(metadata: Record<string, unknown> | undefined) {
  return Array.isArray(metadata?.warnings) ? metadata.warnings.map(String) : [];
}
