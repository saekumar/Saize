import { z } from "zod";

/** Settings the Create panel can send. Shared by the client form and the API route. */
export const durations = [5, 10] as const;
export const aspects = ["16:9", "9:16", "1:1"] as const;
export const resolutions = ["720p", "1080p"] as const;

/** Uploaded frames travel as data URLs; ~10 MB of image is plenty for a still. */
const frameImage = z
  .string()
  .startsWith("data:image/")
  .max(14_000_000)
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

/** What POST /api/videos returns. `operation` is opaque; send it back to check status. */
export type StartVideoResponse = {
  operation: unknown;
  warnings: string[];
};

/** What POST /api/videos/status returns. */
export type VideoStatusResponse =
  | { status: "pending" }
  | { status: "completed"; url: string; mediaType: string; warnings: string[] }
  | { status: "error"; error: string };
