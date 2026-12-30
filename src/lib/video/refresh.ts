import { NotFoundError, runs, tasks } from "@trigger.dev/sdk";
import type { Video } from "@/lib/db/schema";
import { finishVideo } from "@/lib/db/videos";
import { failureMessage, isUnfinished } from "@/lib/video/request";
import type { generateVideo } from "@/trigger/generate-video";
import type { saveVideo } from "@/trigger/save-video";

/** Renders report their own progress. Only check up on one after giving it time to. */
const TRUST_FOR_MS = 60 * 1000;
/** Renders give up after 30 minutes, so by now it has certainly ended. */
const LOST_AFTER_MS = 60 * 60 * 1000;

/**
 * Catches up a video whose render ended without telling the database, e.g. because it
 * was cancelled or no worker picked it up. Reads the run, and never starts a render.
 */
export async function refreshVideo(video: Video): Promise<Video> {
  const age = Date.now() - video.createdAt.getTime();
  if (!video.runId || !isUnfinished(video.status) || age < TRUST_FOR_MS) return video;

  try {
    const change = await outcomeOf(video.id, video.runId, age);
    if (!change) return video;
    await finishVideo(video.id, change);
    return { ...video, ...change };
  } catch (error) {
    console.error("[videos] could not check on", video.runId, error);
    return video;
  }
}

async function outcomeOf(videoId: string, runId: string, age: number): Promise<Partial<Video> | null> {
  let run;
  try {
    run = await runs.retrieve<typeof generateVideo>(runId);
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    // Local development and the live site share the database, but can't see each other's runs.
    return age > LOST_AFTER_MS ? { status: "failed", error: "This render never finished. Try again." } : null;
  }

  if (!run.isCompleted) return null;
  if (run.status === "CANCELED") return { status: "cancelled" };
  if (!run.isSuccess || !run.output) return { status: "failed", error: failureMessage(run) };

  const { url, mediaType } = run.output;
  if (!url) return { status: "failed", error: "The finished video could not be found. Check the run on Trigger.dev." };
  await tasks.trigger<typeof saveVideo>(
    "save-video",
    { videoId, url, mediaType },
    { idempotencyKey: `save-${videoId}` },
  );
  return { status: "completed", sourceUrl: url, mediaType };
}
