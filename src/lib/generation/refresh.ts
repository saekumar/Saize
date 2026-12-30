import { NotFoundError, runs, tasks } from "@trigger.dev/sdk";
import { failGeneration } from "@/lib/credits/ledger";
import { updateGeneration } from "@/lib/db/generations";
import type { Generation } from "@/lib/db/schema";
import type { generateVideo } from "@/trigger/generate-video";
import type { saveGeneration } from "@/trigger/save-generation";
import { failureMessage, isUnfinished } from "./request";

/** Tasks report their own progress. Only check up on one after giving it time to. */
const TRUST_FOR_MS = 60 * 1000;
/** Queueing takes seconds. Without a run by now, the server stopped halfway. */
const QUEUED_AFTER_MS = 5 * 60 * 1000;
/** Tasks give up after 30 minutes, so by now it has certainly ended. */
const LOST_AFTER_MS = 60 * 60 * 1000;

/**
 * Catches up a generation whose run ended without telling the database, e.g. because it was
 * cancelled or no worker picked it up. Reads the run, and never starts any paid work.
 */
export async function refreshGeneration(generation: Generation): Promise<Generation> {
  const age = Date.now() - generation.createdAt.getTime();
  if (!isUnfinished(generation.status) || age < TRUST_FOR_MS) return generation;

  try {
    return { ...generation, ...(await catchUp(generation.id, generation.runId, age)) };
  } catch (error) {
    console.error("[generations] could not check on", generation.id, error);
    return generation;
  }
}

async function catchUp(generationId: string, runId: string | null, age: number): Promise<Partial<Generation>> {
  const fail = async (status: "failed" | "cancelled", error: string) => {
    await failGeneration(generationId, status, error);
    return { status, error };
  };

  if (!runId) {
    return age > QUEUED_AFTER_MS ? fail("failed", "This never started, so your credits were returned. Try again.") : {};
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
  await tasks.trigger<typeof saveGeneration>(
    "save-generation",
    { generationId, url, mediaType, interactionId },
    { idempotencyKey: `save-${generationId}` },
  );
  return change;
}
