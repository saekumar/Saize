import { logger, metadata, schemaTask, wait } from "@trigger.dev/sdk";
import {
  APICallError,
  experimental_getVideoStatus as getVideoStatus,
  experimental_startVideo as startVideo,
} from "ai";
import { buildPrompt, outputSize, videoBackend, warningMessages } from "@/lib/video/model";
import { startVideoRequest } from "@/lib/video/request";

/** Waits over 5 seconds pause the run, so the render time itself uses no compute. */
const CHECK_EVERY_SECONDS = 10;
const GIVE_UP_AFTER_MS = 30 * 60 * 1000;

export type GenerateVideoOutput = {
  /** Where the finished video lives. Google's needs our API key, so browsers use /api/videos/[runId]. */
  url: string;
  mediaType: string;
};

/**
 * Renders one video on the active videoBackend. Runs on Trigger.dev, so it
 * carries on when the browser tab closes or the Next.js server restarts.
 */
export const generateVideo = schemaTask({
  id: "generate-video",
  schema: startVideoRequest,
  // Every start is a paid render, so never rerun the whole task. Failed status checks are retried below.
  retry: { maxAttempts: 1 },
  run: async (input): Promise<GenerateVideoOutput> => {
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
    const warnings = warningMessages(started.warnings);
    metadata.set("warnings", warnings);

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

      metadata.set("warnings", [...warnings, ...warningMessages(result.warnings)]);
      if (video.type === "url") return { url: video.url, mediaType: video.mediaType };
      const base64 = video.type === "base64" ? video.data : Buffer.from(video.data).toString("base64");
      return { url: `data:${video.mediaType};base64,${base64}`, mediaType: video.mediaType };
    }

    throw new Error("The render took longer than 30 minutes, so we stopped waiting.");
  },
});

function startErrorMessage(error: unknown) {
  if (APICallError.isInstance(error) && (error.statusCode === 401 || error.statusCode === 403)) {
    return `The video service rejected the key. Check ${videoBackend.keyName}.`;
  }
  return error instanceof Error ? error.message : "Could not start the video.";
}
