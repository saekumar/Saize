import { logger, metadata, retry, wait } from "@trigger.dev/sdk";
import {
  APICallError,
  experimental_getVideoStatus as getVideoStatus,
  experimental_startVideo as startVideo,
} from "ai";
import { failGeneration } from "@/lib/credits/ledger";
import { claimGeneration, updateGeneration } from "@/lib/db/generations";
import type { Generation } from "@/lib/db/schema";
import { geminiFile, uploadToGemini } from "@/lib/generation/gemini-files";
import { interactionIdOf } from "@/lib/generation/gemini-omni";
import { videoModel, warningMessages } from "@/lib/generation/models";
import { MAX_CLIP_SECONDS, type Clip, type GenerationKind, type RequestOf } from "@/lib/generation/request";
import { readStoredFile, storeResult } from "@/lib/generation/storage";
import { saveGeneration } from "@/trigger/save-generation";

/** Waits over 5 seconds pause the run, so the render time itself uses no compute. */
const CHECK_EVERY_SECONDS = 10;
const GIVE_UP_AFTER_MS = 30 * 60 * 1000;
/** For steps that cost nothing to repeat. */
export const FREE_RETRY = { maxAttempts: 5, factor: 2, minTimeoutInMs: 500, maxTimeoutInMs: 8_000 };
const STORAGE_RETRY = { maxAttempts: 6, factor: 3, minTimeoutInMs: 1_000, maxTimeoutInMs: 60_000 };

/** What is left to do if a run ends before the database heard about its result. */
export type GenerationOutput = { url: string | null; mediaType: string; interactionId?: string };

/**
 * Loads the generation and marks it as started. Happens before paying for anything, to make
 * sure there is somewhere to save it and that its credits weren't returned.
 */
export async function begin<K extends GenerationKind>(
  generationId: string,
  runId: string,
  ...kinds: K[]
): Promise<Generation & { request: RequestOf<K> }> {
  const generation = await retry.onThrow(() => claimGeneration(generationId, runId), FREE_RETRY);
  if (!generation) throw new Error("This was cancelled before it started.");
  if (!(kinds as string[]).includes(generation.request.kind)) {
    throw new Error(`This task can't make a ${generation.request.kind}.`);
  }
  return generation as Generation & { request: RequestOf<K> };
}

/** For each task's onFailure: records why, and gives the credits back. */
export async function giveUp({ payload, error }: { payload: { generationId: string }; error: unknown }) {
  const message = error instanceof Error ? error.message : "This failed. Try again.";
  await retry.onThrow(() => failGeneration(payload.generationId, "failed", message), FREE_RETRY);
}

export function readFiles(paths: string[]) {
  return Promise.all(paths.map((path) => retry.onThrow(() => readStoredFile(path), FREE_RETRY)));
}

export async function readReferences(paths: string[]) {
  return (await readFiles(paths)).map(({ bytes, mediaType }) => ({ data: bytes, mediaType }));
}

/**
 * Lends Google the clip and waits until it can be used. Also checks its real length: the
 * price was worked out from what the browser said.
 */
export async function lendClip(clip: Clip) {
  const [{ bytes, mediaType }] = await readFiles([clip.path]);
  const uri = await retry.onThrow(() => uploadToGemini(bytes, mediaType), FREE_RETRY);

  for (let attempt = 0; attempt < 30; attempt++) {
    const file = await retry.onThrow(() => geminiFile(uri), FREE_RETRY);
    if (file.state === "FAILED") throw new Error("Google could not read this clip. Try exporting it as an MP4.");
    if (file.state === "ACTIVE") {
      const seconds = file.seconds ?? clip.seconds;
      if (seconds > MAX_CLIP_SECONDS + 0.5 || seconds > Math.ceil(clip.seconds) + 0.5) {
        throw new Error("This clip is longer than it said it was. Upload it again.");
      }
      return { uri, mediaType };
    }
    await wait.for({ seconds: 6 });
  }
  throw new Error("Google took too long to read this clip. Try again.");
}

type VideoInputs = Omit<Parameters<typeof startVideo>[0], "model">;

/** Starts one paid render, waits for it, and records the result. */
export async function renderVideo(generation: Generation, inputs: VideoInputs): Promise<GenerationOutput> {
  const started = await startVideo({ model: videoModel, ...inputs }).catch(explain);
  const interactionId = interactionIdOf(started.operation);
  logger.info("Render started", { interactionId });
  const startWarnings = warningMessages(started.warnings);

  const deadline = Date.now() + GIVE_UP_AFTER_MS;
  while (Date.now() < deadline) {
    await wait.for({ seconds: CHECK_EVERY_SECONDS });

    const result = await getVideoStatus(videoModel, { operation: started.operation }).catch((error: unknown) => {
      // A rejected request will never succeed. Anything else may be a blip, so check again.
      if (APICallError.isInstance(error) && !error.isRetryable) throw error;
      logger.warn("Status check failed, trying again", { error: String(error) });
      return null;
    });
    if (!result || result.status === "pending") continue;
    if (result.status === "error") throw new Error(result.error);

    const video = result.videos[0];
    if (video?.type !== "url") throw new Error("The model finished without a playable video.");
    const output = { url: video.url, mediaType: video.mediaType, interactionId };
    await keepVideo(generation.id, output, [...startWarnings, ...warningMessages(result.warnings)]);
    return output;
  }
  throw new Error("The render took longer than 30 minutes, so we stopped waiting.");
}

/**
 * Records the finished video and has it copied into our storage. The render is paid for by now, so
 * trouble here must not fail it: the library repeats both steps from this run's output if needed.
 */
async function keepVideo(
  generationId: string,
  { url, mediaType, interactionId }: { url: string; mediaType: string; interactionId: string },
  warnings: string[],
) {
  try {
    const { seconds } = await retry.onThrow(() => geminiFile(url), FREE_RETRY).catch(() => ({ seconds: null }));
    await retry.onThrow(
      () =>
        updateGeneration(generationId, { status: "completed", sourceUrl: url, mediaType, interactionId, seconds, warnings }),
      FREE_RETRY,
    );
  } catch (error) {
    logger.error("Could not record the finished video", { generationId, error: String(error) });
  }
  try {
    await saveGeneration.trigger(
      { generationId, url, mediaType, interactionId },
      { idempotencyKey: `save-${generationId}` },
    );
  } catch (error) {
    logger.error("Could not start saving the finished video", { generationId, error: String(error) });
  }
}

/** Saves a result the model sent us directly. This is the only copy, so it goes straight into our storage. */
export async function keepFile(
  generation: Generation,
  bytes: Uint8Array,
  mediaType: string,
  warnings: string[],
): Promise<GenerationOutput> {
  const storagePath = await retry.onThrow(
    () => storeResult(generation, Buffer.from(bytes), mediaType),
    STORAGE_RETRY,
  );
  await retry.onThrow(
    () => updateGeneration(generation.id, { status: "completed", storagePath, mediaType, warnings }),
    FREE_RETRY,
  );
  return { url: null, mediaType };
}

/** Turns a refused request into something the user can act on. */
export function explain(error: unknown): never {
  if (APICallError.isInstance(error) && (error.statusCode === 401 || error.statusCode === 403)) {
    throw new Error("Google rejected our key. Check GEMINI_API_KEY.", { cause: error });
  }
  throw error instanceof Error ? error : new Error("The model could not be reached. Try again.");
}

/** Tells the page which step a multi-step run is on. */
export function reportStep(index: number) {
  metadata.set("step", index);
}
