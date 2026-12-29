import { auth, tasks } from "@trigger.dev/sdk";
import { videoBackend } from "@/lib/video/model";
import { startVideoRequest, type StartVideoResponse } from "@/lib/video/request";
import type { generateVideo } from "@/trigger/generate-video";

/**
 * Queues a render as a generate-video run on Trigger.dev and returns at once.
 * The browser follows the run live with the returned read-only token.
 */
export async function POST(request: Request) {
  const parsed = startVideoRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join(".");
    return Response.json(
      { error: issue ? `${field ? `${field}: ` : ""}${issue.message}` : "Invalid request." },
      { status: 400 },
    );
  }

  const input = parsed.data;
  if (!input.startFrame && !videoBackend.aspects.includes(input.aspect)) {
    return Response.json({ error: `${videoBackend.label} can't render ${input.aspect}.` }, { status: 400 });
  }
  if (!process.env.TRIGGER_SECRET_KEY) {
    return Response.json({ error: "TRIGGER_SECRET_KEY is not set in .env." }, { status: 500 });
  }

  try {
    const run = await tasks.trigger<typeof generateVideo>("generate-video", input);
    const accessToken = await auth.createPublicToken({
      scopes: { read: { runs: [run.id] } },
      // As long as Google keeps the finished video.
      expirationTime: "48hr",
    });
    return Response.json({ runId: run.id, accessToken } satisfies StartVideoResponse);
  } catch (error) {
    console.error("[videos] could not queue the render", error);
    return Response.json({ error: "Could not queue the render. Try again." }, { status: 502 });
  }
}
