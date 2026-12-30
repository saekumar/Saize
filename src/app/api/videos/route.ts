import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { auth as triggerAuth, runs, tasks } from "@trigger.dev/sdk";
import type { Video } from "@/lib/db/schema";
import { createVideo, discardVideo, findVideo, listVideos, setVideoHidden, updateVideo } from "@/lib/db/videos";
import { presets } from "@/lib/mock-data";
import { videoBackend } from "@/lib/video/model";
import { ownerTag } from "@/lib/video/owner";
import { refreshVideo } from "@/lib/video/refresh";
import {
  isUnfinished,
  queueVideoRequest,
  videoSettings,
  type SavedVideo,
  type StartVideoResponse,
} from "@/lib/video/request";
import type { generateVideo } from "@/trigger/generate-video";

const modelName = videoBackend.label.split(" · ")[0];

/** Read-only, and far longer than any render takes. */
function readToken(runIds: string[]) {
  return triggerAuth.createPublicToken({ scopes: { read: { runs: runIds } }, expirationTime: "48hr" });
}

/** The signed-in user's videos, newest first. */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Sign in to see your videos." }, { status: 401 });

  try {
    const videos = await Promise.all((await listVideos(userId)).map(refreshVideo));
    const following = videos.flatMap((v) => (v.runId && isUnfinished(v.status) ? [v.runId] : []));
    const accessToken = following.length > 0 ? await readToken(following) : undefined;
    return Response.json(videos.flatMap((video) => toSavedVideo(video, accessToken)));
  } catch (error) {
    console.error("[videos] could not list the videos", error);
    return Response.json({ error: "Could not load your videos." }, { status: 502 });
  }
}

function toSavedVideo(video: Video, accessToken: string | undefined): SavedVideo[] {
  // Cancelled renders have nothing to show.
  if (!video.runId || video.status === "cancelled") return [];
  return [
    {
      id: video.id,
      userId: video.userId,
      request: video.settings,
      presetName: presets.find((p) => p.id === video.settings.presetId)?.name,
      modelName: video.modelName,
      startedAt: video.createdAt.getTime(),
      run: { runId: video.runId, accessToken: isUnfinished(video.status) ? accessToken : undefined },
      completed: video.status === "completed",
      error: video.status === "failed" ? (video.error ?? "The render failed. Try again.") : undefined,
      warnings: video.warnings,
    },
  ];
}

/**
 * Saves the video in the database, queues its render on Trigger.dev and returns at once.
 * Signed-in users only, since every render costs money. For the same reason, asking
 * for the same video again within 5 minutes returns the render already started, so a
 * double click, a second tab or a refresh can't pay twice. Failed renders don't count.
 * The browser follows the run live with the returned read-only token.
 */
export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Sign in to generate videos." }, { status: 401 });

  const parsed = queueVideoRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join(".");
    return Response.json(
      { error: issue ? `${field ? `${field}: ` : ""}${issue.message}` : "Invalid request." },
      { status: 400 },
    );
  }

  const { id, ...input } = parsed.data;
  if (!input.startFrame && !videoBackend.aspects.includes(input.aspect)) {
    return Response.json({ error: `${videoBackend.label} can't render ${input.aspect}.` }, { status: 400 });
  }
  if (!process.env.TRIGGER_SECRET_KEY) {
    return Response.json({ error: "TRIGGER_SECRET_KEY is not set in .env." }, { status: 500 });
  }

  // First of all, so there is never a paid render we have no record of.
  try {
    if (!(await createVideo({ id, userId, settings: videoSettings.parse(input), modelName }))) {
      const existing = await findVideo(userId, { id });
      if (!existing?.runId) return Response.json({ error: "This video is already being started." }, { status: 409 });
      return Response.json(await startedVideo(existing.runId));
    }
  } catch (error) {
    console.error("[videos] could not save the video", error);
    return Response.json({ error: "Could not reach the database, so nothing was started. Try again." }, { status: 503 });
  }

  try {
    const run = await tasks.trigger<typeof generateVideo>(
      "generate-video",
      { ...input, videoId: id },
      {
        tags: [ownerTag(userId)],
        idempotencyKey: createHash("sha256").update(JSON.stringify([userId, input])).digest("hex"),
        idempotencyKeyTTL: "5m",
        metadata: { videoId: id },
      },
    );
    const [response, { metadata }] = await Promise.all([startedVideo(run.id), runs.retrieve(run.id)]);
    if (metadata?.videoId === id) {
      await updateVideo(id, { runId: run.id });
    } else {
      // Trigger.dev returned the render that was already going, so this one isn't needed.
      await Promise.all([discardVideo(id), setVideoHidden(userId, run.id, false)]);
    }
    return Response.json(response);
  } catch (error) {
    console.error("[videos] could not queue the render", error);
    return Response.json({ error: "Could not queue the render. Try again." }, { status: 502 });
  }
}

async function startedVideo(runId: string): Promise<StartVideoResponse> {
  return { runId, accessToken: await readToken([runId]) };
}
