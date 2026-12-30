import { AbortTaskRunError, idempotencyKeys, logger, schemaTask } from "@trigger.dev/sdk";
import { z } from "zod";
import { getGeneration, updateGeneration } from "@/lib/db/generations";
import { downloadGeminiFile } from "@/lib/generation/gemini-files";
import { storeResult } from "@/lib/generation/storage";
import { makeLightCopy } from "@/trigger/make-light-copy";

/**
 * Copies a finished video from Google into our own storage, because Google deletes its
 * copy. Separate from the render, so it can be retried without paying again.
 */
export const saveGeneration = schemaTask({
  id: "save-generation",
  schema: z.object({
    generationId: z.uuid(),
    url: z.url(),
    mediaType: z.string(),
    interactionId: z.string().optional(),
  }),
  // Keeps trying for about 16 hours, well before Google deletes its copy at 48.
  retry: { maxAttempts: 12, factor: 3, minTimeoutInMs: 5_000, maxTimeoutInMs: 4 * 60 * 60 * 1000 },
  run: async ({ generationId, url, mediaType, interactionId }, { signal }) => {
    // The render does this too, but it may not have reached the database.
    await updateGeneration(generationId, { status: "completed", sourceUrl: url, mediaType, interactionId, error: null });

    const file = await downloadGeminiFile(url, { range: null, signal });
    if (!file.ok || !file.body) {
      await file.body?.cancel();
      const message = `Google returned HTTP ${file.status} for the file.`;
      if (file.status === 404 || file.status === 410) throw new AbortTaskRunError(message);
      throw new Error(message);
    }

    const storagePath = await storeResult(await getGeneration(generationId), file.body, mediaType);
    await updateGeneration(generationId, { storagePath });
    logger.info("Video saved", { storagePath });

    try {
      const idempotencyKey = await idempotencyKeys.create(`light-${generationId}`, { scope: "global" });
      await makeLightCopy.trigger({ generationId }, { idempotencyKey });
    } catch (error) {
      // The page plays the original instead, so this isn't worth saving the video all over again.
      logger.error("Could not start the light copy", { generationId, error: String(error) });
    }
    return { storagePath };
  },
});
