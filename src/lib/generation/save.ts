import { idempotencyKeys, tasks } from "@trigger.dev/sdk";
import type { saveGeneration } from "@/trigger/save-generation";

export type FinishedVideo = { generationId: string; url: string; mediaType: string; interactionId?: string };

/** Has a finished video copied into our storage. Safe to repeat: the same video is only copied once. */
export async function queueSave(video: FinishedVideo) {
  // Global, so the render task and the library asking for the same video count as one.
  const idempotencyKey = await idempotencyKeys.create(`save-${video.generationId}`, { scope: "global" });
  await tasks.trigger<typeof saveGeneration>("save-generation", video, { idempotencyKey });
}
