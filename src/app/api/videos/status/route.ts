import { APICallError, experimental_getVideoStatus as getVideoStatus } from "ai";
import { z } from "zod";
import { videoBackend, warningMessages } from "@/lib/video/model";
import type { VideoStatusResponse } from "@/lib/video/request";

const body = z.object({ operation: z.json() });

/** One status check for a generation started by POST /api/videos. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.operation == null) {
    return Response.json({ error: "Missing operation." }, { status: 400 });
  }

  try {
    const result = await getVideoStatus(videoBackend.model, { operation: parsed.data.operation });

    if (result.status === "pending") {
      return Response.json({ status: "pending" } satisfies VideoStatusResponse);
    }
    if (result.status === "error") {
      return Response.json({ status: "error", error: result.error } satisfies VideoStatusResponse);
    }

    const video = result.videos[0];
    if (!video || video.type === "uploaded") {
      return Response.json({
        status: "error",
        error: "The model finished without a playable video.",
      } satisfies VideoStatusResponse);
    }

    return Response.json({
      status: "completed",
      url: playableUrl(video),
      mediaType: video.mediaType,
      warnings: warningMessages(result.warnings),
    } satisfies VideoStatusResponse);
  } catch (error) {
    console.error("[videos] status check failed", error);
    const message = error instanceof Error ? error.message : "Status check failed.";
    // A rejected request will never succeed, so stop the client polling. Anything else may be a blip.
    if (APICallError.isInstance(error) && !error.isRetryable) {
      return Response.json({ status: "error", error: message } satisfies VideoStatusResponse);
    }
    return Response.json({ error: message }, { status: 502 });
  }
}

type VideoData = Exclude<Extract<Awaited<ReturnType<typeof getVideoStatus>>, { status: "completed" }>["videos"][number], { type: "uploaded" }>;

/** Gateway usually returns a hosted URL; inline data becomes a data URL. */
function playableUrl(video: VideoData) {
  if (video.type === "url") return video.url;
  const base64 = video.type === "base64" ? video.data : Buffer.from(video.data).toString("base64");
  return `data:${video.mediaType};base64,${base64}`;
}
