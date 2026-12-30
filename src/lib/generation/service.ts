import { createHash } from "node:crypto";
import { auth as triggerAuth, tasks } from "@trigger.dev/sdk";
import { chargeGeneration, failGeneration, type ChargeResult } from "@/lib/credits/ledger";
import { creditCost } from "@/lib/credits/pricing";
import { syncCredits } from "@/lib/credits/subscription";
import { findGeneration, updateGeneration } from "@/lib/db/generations";
import type { Generation } from "@/lib/db/schema";
import type { generateImage } from "@/trigger/generate-image";
import type { generateSpeech } from "@/trigger/generate-speech";
import type { generateVideo } from "@/trigger/generate-video";
import type { remixVideo } from "@/trigger/remix-video";
import {
  EXTENDED_MAX_SECONDS,
  filesOf,
  isUnfinished,
  mediaOf,
  modelName,
  type GenerationRequest,
  type SavedGeneration,
  type StartedGeneration,
} from "./request";
import { belongsTo } from "./storage";

/** Google forgets how it made a video after 55 days, and with it the way to extend it. */
const EXTENDABLE_FOR_MS = 50 * 24 * 60 * 60 * 1000;

const SAVED_WITHIN_MS = 60 * 60 * 1000;
const LIGHT_WITHIN_MS = 15 * 60 * 1000;

/** Something the user can fix, with the HTTP status it goes out under. */
export class RequestProblem extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Set when they are out of credits. */
    readonly balance?: number,
  ) {
    super(message);
  }
}

type Member = { orgId: string; userId: string; userName: string };

/**
 * Charges the workspace, records the generation and queues its task, in that order, so there is
 * never paid work without a record of it. Sending the same click again returns what it started.
 */
export async function startGeneration(
  member: Member,
  id: string,
  request: GenerationRequest,
): Promise<StartedGeneration> {
  if (filesOf(request).some((path) => !belongsTo(member.orgId, path))) {
    throw new RequestProblem(400, "One of the files isn't in this workspace. Add it again.");
  }
  const generation = {
    ...member,
    id,
    request,
    modelName: modelName(request.kind),
    cost: creditCost(request, await sourceSeconds(member.orgId, request)),
    fingerprint: createHash("sha256").update(JSON.stringify(request)).digest("hex"),
  };

  let result = await chargeGeneration(generation);
  if (result.status === "short") {
    // They may have just subscribed, or started a new month.
    await syncCredits(member.orgId);
    result = await chargeGeneration(generation);
  }
  return followUp(result, generation);
}

async function followUp(
  result: ChargeResult,
  generation: { id: string; orgId: string; cost: number; request: GenerationRequest },
): Promise<StartedGeneration> {
  if (result.status === "short") {
    throw new RequestProblem(402, `This needs ${generation.cost} credits.`, result.balance);
  }
  if (result.status === "repeated") {
    // The first click may still be queueing its task.
    if (!result.runId) throw new RequestProblem(409, "This is already being started.");
    await updateGeneration(result.id, { hiddenAt: null });
    return { id: result.id, run: { runId: result.runId, accessToken: await readToken([result.runId]) } };
  }

  const { id } = generation;
  let runId: string;
  try {
    runId = await queue(generation.request, id, generation.orgId);
  } catch (error) {
    console.error("[generations] could not queue", id, error);
    // If it reached Trigger.dev after all, its run either finds this cancelled and stops before
    // costing anything, or has already claimed it. Then it is being paid for, so it isn't refunded.
    if (await failGeneration(id, "cancelled", "This could not be queued.", { onlyIfUnstarted: true })) {
      throw new RequestProblem(502, "Could not start this, so your credits were returned. Try again.");
    }
    const started = await findGeneration(generation.orgId, id);
    if (!started?.runId) throw error;
    runId = started.runId;
  }
  await updateGeneration(id, { runId });
  return { id, run: { runId, accessToken: await readToken([runId]) } };
}

async function queue(request: GenerationRequest, generationId: string, orgId: string) {
  const payload = { generationId };
  const options = { idempotencyKey: generationId, tags: [`org:${orgId}`, `kind:${request.kind}`] };
  switch (request.kind) {
    case "remix":
      return (await tasks.trigger<typeof remixVideo>("remix-video", payload, options)).id;
    case "image":
      return (await tasks.trigger<typeof generateImage>("generate-image", payload, options)).id;
    case "speech":
      return (await tasks.trigger<typeof generateSpeech>("generate-speech", payload, options)).id;
    default:
      return (await tasks.trigger<typeof generateVideo>("generate-video", payload, options)).id;
  }
}

async function sourceSeconds(orgId: string, request: GenerationRequest) {
  if (request.kind !== "extend") return 0;
  const source = await findGeneration(orgId, request.sourceId);
  if (!source || !isExtendable(source) || !source.seconds) {
    throw new RequestProblem(400, "This video can't be extended any more.");
  }
  if (source.seconds + request.duration > EXTENDED_MAX_SECONDS + 0.5) {
    throw new RequestProblem(400, `Videos can be up to ${EXTENDED_MAX_SECONDS} seconds long in total.`);
  }
  return source.seconds;
}

function isExtendable(generation: Generation) {
  return (
    generation.status === "completed" &&
    generation.interactionId !== null &&
    Date.now() - generation.createdAt.getTime() < EXTENDABLE_FOR_MS
  );
}

/** Copying a video takes seconds. After this long something is wrong, and there is no point in watching. */
function isBeingSaved(generation: Generation) {
  const age = Date.now() - generation.createdAt.getTime();
  if (generation.status !== "completed") return false;
  if (generation.storagePath === null) return age < SAVED_WITHIN_MS;
  return mediaOf(generation.request.kind) === "video" && generation.lightPath === null && age < LIGHT_WITHIN_MS;
}

/** Read-only, and far longer than any run takes. */
export function readToken(runIds: string[]) {
  return triggerAuth.createPublicToken({ scopes: { read: { runs: runIds } }, expirationTime: "48hr" });
}

export function toSaved(generation: Generation, accessToken: string | undefined): SavedGeneration {
  const following = isUnfinished(generation.status);
  return {
    id: generation.id,
    orgId: generation.orgId,
    userId: generation.userId,
    userName: generation.userName,
    request: generation.request,
    modelName: generation.modelName,
    cost: generation.cost,
    startedAt: generation.createdAt.getTime(),
    run: generation.runId ? { runId: generation.runId, ...(following && { accessToken }) } : undefined,
    completed: generation.status === "completed",
    seconds: generation.seconds ?? undefined,
    file: generation.storagePath ?? undefined,
    saving: isBeingSaved(generation),
    light: generation.lightPath !== null,
    extendable: isExtendable(generation),
    error: generation.status === "failed" ? (generation.error ?? "This failed. Try again.") : undefined,
    warnings: generation.warnings,
  };
}
