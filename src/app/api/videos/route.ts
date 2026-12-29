import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { auth as triggerAuth, runs, tasks } from "@trigger.dev/sdk";
import { presets } from "@/lib/mock-data";
import { videoBackend } from "@/lib/video/model";
import { ownerTag } from "@/lib/video/owner";
import {
  failureMessage,
  queueVideoRequest,
  videoSettings,
  warningsOf,
  type SavedVideo,
  type StartVideoResponse,
  type VideoSettings,
} from "@/lib/video/request";
import type { generateVideo } from "@/trigger/generate-video";

const modelName = videoBackend.label.split(" · ")[0];

/** Read-only, and valid for as long as Google keeps the finished video. */
function readToken(runIds: string[]) {
  return triggerAuth.createPublicToken({ scopes: { read: { runs: runIds } }, expirationTime: "48hr" });
}

/** The signed-in user's videos from the last 48 hours, newest first. */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Sign in to see your videos." }, { status: 401 });

  try {
    const { data } = await runs.list({
      tag: ownerTag(userId),
      taskIdentifier: "generate-video",
      period: "2d",
      limit: 50,
    });
    // Cancelled renders have nothing to show.
    const listed = data.filter((run) => !run.isCancelled);
    if (listed.length === 0) return Response.json([] satisfies SavedVideo[]);

    const accessToken = await readToken(listed.map((run) => run.id));
    const videos = await Promise.all(
      listed.map(async (run): Promise<SavedVideo | null> => {
        const request = await settingsOf(run);
        if (!request) return null;
        return {
          id: typeof run.metadata?.id === "string" ? run.metadata.id : run.id,
          userId,
          request,
          presetName: presets.find((p) => p.id === request.presetId)?.name,
          modelName: typeof run.metadata?.modelName === "string" ? run.metadata.modelName : modelName,
          startedAt: run.createdAt.getTime(),
          run: { runId: run.id, accessToken },
          completed: run.isSuccess,
          // The list leaves out why a run failed, so look that up.
          error: run.isCompleted && !run.isSuccess ? failureMessage(await runs.retrieve(run.id)) : undefined,
          warnings: warningsOf(run.metadata),
        };
      }),
    );
    return Response.json(videos.filter((v) => v !== null));
  } catch (error) {
    console.error("[videos] could not list the renders", error);
    return Response.json({ error: "Could not load your videos." }, { status: 502 });
  }
}

async function settingsOf(run: { id: string; metadata?: Record<string, unknown> }): Promise<VideoSettings | undefined> {
  const saved = videoSettings.safeParse(run.metadata?.settings);
  if (saved.success) return saved.data;
  // Runs queued without that metadata still have the settings in their input.
  const { payload } = await runs.retrieve(run.id);
  return videoSettings.safeParse(payload).data;
}

/**
 * Queues a render as a generate-video run on Trigger.dev and returns at once.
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

  try {
    const run = await tasks.trigger<typeof generateVideo>("generate-video", input, {
      tags: [ownerTag(userId)],
      idempotencyKey: createHash("sha256").update(JSON.stringify([userId, input])).digest("hex"),
      idempotencyKeyTTL: "5m",
      metadata: { id, modelName, settings: videoSettings.parse(input) },
    });
    return Response.json({ runId: run.id, accessToken: await readToken([run.id]) } satisfies StartVideoResponse);
  } catch (error) {
    console.error("[videos] could not queue the render", error);
    return Response.json({ error: "Could not queue the render. Try again." }, { status: 502 });
  }
}
