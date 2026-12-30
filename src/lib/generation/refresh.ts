import { NotFoundError, runs } from "@trigger.dev/sdk";
import { failGeneration } from "@/lib/credits/ledger";
import { updateGeneration } from "@/lib/db/generations";
import type { Generation } from "@/lib/db/schema";
import type { generateVideo } from "@/trigger/generate-video";
import { failureMessage, isUnfinished } from "./request";
import { queueSave } from "./save";

/** Tasks report their own progress. Only check up on one after giving it time to. */
const TRUST_FOR_MS = 60 * 1000;
/** Queueing takes seconds. Without a run by now, the server stopped halfway. */
const QUEUED_AFTER_MS = 5 * 60 * 1000;
/** Tasks give up after 30 minutes, so by now it has certainly ended. */
const LOST_AFTER_MS = 60 * 60 * 1000;
/** Google deletes its copy of a video after this long. */
const COPY_LASTS_MS = 48 * 60 * 60 * 1000;

/**
 * Catches up a generation whose run ended without telling the database, e.g. because it was
 * cancelled or no worker picked it up. Reads the run, and never starts any paid work.
 */
export async function refreshGeneration(generation: Generation): Promise<Generation> {
  const age = Date.now() - generation.createdAt.getTime();
  if (age < TRUST_FOR_MS) return generation;

  try {
    if (!isUnfinished(generation.status)) {
      await saveIfMissed(generation, age);
      return generation;
    }
    return { ...generation, ...(await catchUp(generation.id, generation.runId, age)) };
  } catch (error) {
    console.error("[generations] could not check on", generation.id, error);
    return generation;
  }
}

/** A finished video whose copy was never queued would be lost once Google deletes its own. */
async function saveIfMissed({ id, status, storagePath, sourceUrl, mediaType, interactionId }: Generation, age: number) {
  if (status !== "completed" || storagePath || !sourceUrl || !mediaType || age > COPY_LASTS_MS) return;
  await queueSave({ generationId: id, url: sourceUrl, mediaType, interactionId: interactionId ?? undefined });
}

async function catchUp(generationId: string, runId: string | null, age: number): Promise<Partial<Generation>> {
  const fail = async (status: "failed" | "cancelled", error: string, options?: { onlyIfUnstarted: boolean }) =>
    // It may have moved on since we read it. Then the next look shows how.
    (await failGeneration(generationId, status, error, options)) ? { status, error } : {};

  if (!runId) {
    if (age < QUEUED_AFTER_MS) return {};
    return fail("failed", "This never started, so your credits were returned. Try again.", { onlyIfUnstarted: true });
  }

  let run;
  try {
    run = await runs.retrieve<typeof generateVideo>(runId);
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    // Local development and the live site share the database, but can't see each other's runs.
    return age > LOST_AFTER_MS ? fail("failed", "This never finished. Try again.") : {};
  }

  if (!run.isCompleted) return {};
  if (run.status === "CANCELED") return fail("cancelled", failureMessage(run));
  if (!run.isSuccess || !run.output) return fail("failed", failureMessage(run));

  const { url, mediaType, interactionId } = run.output;
  // Images and voice-overs are stored before their run succeeds, so the database is about to catch up.
  if (!url) return {};
  const change = { status: "completed" as const, sourceUrl: url, mediaType, interactionId };
  await updateGeneration(generationId, change);
  // If this fails, saveIfMissed tries again the next time someone looks.
  await queueSave({ generationId, url, mediaType, interactionId });
  return change;
}
