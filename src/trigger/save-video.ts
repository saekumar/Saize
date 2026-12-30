import { AbortTaskRunError, logger, schemaTask } from "@trigger.dev/sdk";
import { z } from "zod";
import { updateVideo } from "@/lib/db/videos";
import { downloadGeminiFile, isGeminiFile } from "@/lib/video/gemini-omni";
import { storeVideo } from "@/lib/video/storage";

/**
 * Copies a finished video from the service that made it into our own storage, because the
 * service deletes its copy. Separate from the render, so it can be retried without paying again.
 */
export const saveVideo = schemaTask({
  id: "save-video",
  schema: z.object({ videoId: z.uuid(), url: z.url(), mediaType: z.string() }),
  // Keeps trying for about 16 hours, well before Google deletes its copy at 48.
  retry: { maxAttempts: 12, factor: 3, minTimeoutInMs: 5_000, maxTimeoutInMs: 4 * 60 * 60 * 1000 },
  run: async ({ videoId, url, mediaType }, { signal }) => {
    // The render does this too, but it may not have reached the database.
    await updateVideo(videoId, { status: "completed", sourceUrl: url, mediaType, error: null });

    const file = isGeminiFile(url)
      ? await downloadGeminiFile(url, { range: null, signal })
      : await fetch(url, { signal });
    if (!file.ok || !file.body) {
      await file.body?.cancel();
      const message = `The video service returned HTTP ${file.status} for the file.`;
      if (file.status === 404 || file.status === 410) throw new AbortTaskRunError(message);
      throw new Error(message);
    }

    const storagePath = await storeVideo(videoId, file.body, mediaType);
    const sizeBytes = Number(file.headers.get("content-length")) || null;
    await updateVideo(videoId, { storagePath, sizeBytes });

    logger.info("Video saved", { storagePath, sizeBytes });
    return { storagePath, sizeBytes };
  },
});
