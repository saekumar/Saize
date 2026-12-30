import { logger, metadata, retry, schemaTask, wait } from "@trigger.dev/sdk";
import {
  APICallError,
  experimental_getVideoStatus as getVideoStatus,
  experimental_startVideo as startVideo,
} from "ai";
import { finishVideo, updateVideo } from "@/lib/db/videos";
import { buildPrompt, outputSize, videoBackend, warningMessages } from "@/lib/video/model";
import { renderVideoRequest } from "@/lib/video/request";
import { storeVideo } from "@/lib/video/storage";
import { saveVideo } from "@/trigger/save-video";

/** Waits over 5 seconds pause the run, so the render time itself uses no compute. */
const CHECK_EVERY_SECONDS = 10;
const GIVE_UP_AFTER_MS = 30 * 60 * 1000;
const STORAGE_RETRY = { maxAttempts: 6, factor: 3, minTimeoutInMs: 1_000, maxTimeoutInMs: 60_000 };
const DATABASE_RETRY = { maxAttempts: 5, factor: 2, minTimeoutInMs: 500, maxTimeoutInMs: 8_000 };

export type GenerateVideoOutput = {
  /** The video service's own copy, which it deletes after a while. Null if it sent the file itself. */
  url: string | null;
  mediaType: string;
};

/**
 * Renders one video on the active videoBackend. Runs on Trigger.dev, so it
 * carries on when the browser tab closes or the Next.js server restarts.
 */
export const generateVideo = schemaTask({
  id: "generate-video",
  schema: renderVideoRequest,
  // Every start is a paid render, so never rerun the whole task. Failed status checks are retried below.
  retry: { maxAttempts: 1 },
  run: async ({ videoId, ...input }, { ctx }): Promise<GenerateVideoOutput> => {
    // Before paying for anything, make sure there is somewhere to save it.
    await retry.onThrow(
      () => updateVideo(videoId, { runId: ctx.run.id, status: "rendering", error: null }),
      DATABASE_RETRY,
    );

    const frameImages = [
      ...(input.startFrame ? [{ image: input.startFrame, frameType: "first_frame" as const }] : []),
      ...(input.endFrame ? [{ image: input.endFrame, frameType: "last_frame" as const }] : []),
    ];

    const started = await startVideo({
      model: videoBackend.model,
      prompt: buildPrompt(input),
      duration: input.duration,
      ...(videoBackend.supportsAudio && { generateAudio: input.sound }),
      // With a start frame the output inherits the image's shape.
      aspectRatio: input.startFrame ? "adaptive" : input.aspect,
      resolution: outputSize(input),
      ...(frameImages.length > 0 && { frameImages }),
    }).catch((error: unknown) => {
      throw new Error(startErrorMessage(error), { cause: error });
    });

    logger.info("Render started", { model: videoBackend.label });
    const startWarnings = warningMessages(started.warnings);
    metadata.set("warnings", startWarnings);

    const deadline = Date.now() + GIVE_UP_AFTER_MS;
    while (Date.now() < deadline) {
      await wait.for({ seconds: CHECK_EVERY_SECONDS });

      const result = await getVideoStatus(videoBackend.model, { operation: started.operation }).catch(
        (error: unknown) => {
          // A rejected request will never succeed. Anything else may be a blip, so check again.
          if (APICallError.isInstance(error) && !error.isRetryable) throw error;
          logger.warn("Status check failed, trying again", { error: String(error) });
          return null;
        },
      );
      if (!result || result.status === "pending") continue;
      if (result.status === "error") throw new Error(result.error);

      const video = result.videos[0];
      if (!video || video.type === "uploaded") throw new Error("The model finished without a playable video.");

      const { mediaType } = video;
      const warnings = [...startWarnings, ...warningMessages(result.warnings)];
      metadata.set("warnings", warnings);
      if (video.type === "url") {
        await keep(videoId, { url: video.url, mediaType }, warnings);
        return { url: video.url, mediaType };
      }

      // The file itself instead of a link. This is the only copy, so it goes straight into our storage.
      const bytes = Buffer.from(video.data as string, video.type === "base64" ? "base64" : undefined);
      const storagePath = await retry.onThrow(() => storeVideo(videoId, bytes, mediaType), STORAGE_RETRY);
      await retry.onThrow(
        () => updateVideo(videoId, { status: "completed", storagePath, mediaType, sizeBytes: bytes.length, warnings }),
        DATABASE_RETRY,
      );
      return { url: null, mediaType };
    }

    throw new Error("The render took longer than 30 minutes, so we stopped waiting.");
  },
  onFailure: async ({ payload, error }) => {
    const message = error instanceof Error ? error.message : "The render failed. Try again.";
    await finishVideo(payload.videoId, { status: "failed", error: message });
  },
});

/**
 * Records the finished video and has it copied into our storage. The render is paid for by now, so
 * trouble here must not fail it: the video list repeats both steps from this run's output if needed.
 */
async function keep(videoId: string, { url, mediaType }: { url: string; mediaType: string }, warnings: string[]) {
  try {
    await retry.onThrow(
      () => updateVideo(videoId, { status: "completed", sourceUrl: url, mediaType, warnings }),
      DATABASE_RETRY,
    );
  } catch (error) {
    logger.error("Could not record the finished video", { videoId, error: String(error) });
  }
  try {
    await saveVideo.trigger({ videoId, url, mediaType }, { idempotencyKey: `save-${videoId}` });
  } catch (error) {
    logger.error("Could not start saving the finished video", { videoId, error: String(error) });
  }
}

function startErrorMessage(error: unknown) {
  if (APICallError.isInstance(error) && (error.statusCode === 401 || error.statusCode === 403)) {
    return `The video service rejected the key. Check ${videoBackend.keyName}.`;
  }
  return error instanceof Error ? error.message : "Could not start the video.";
}
