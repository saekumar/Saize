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

/** What POST /api/videos returns: the Trigger.dev run, and a token that can only read that run. */
export type StartVideoResponse = {
  runId: string;
  accessToken: string;
};
