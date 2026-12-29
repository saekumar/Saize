import { APICallError, experimental_startVideo as startVideo } from "ai";
import { buildPrompt, outputSize, videoBackend, warningMessages } from "@/lib/video/model";
import { startVideoRequest, type StartVideoResponse } from "@/lib/video/request";

/**
 * Starts a render on the active videoBackend and returns at once with an
 * opaque operation reference. The client polls POST /api/videos/status with it,
 * so no request has to stay open for the minutes a render takes.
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
  const frameImages = [
    ...(input.startFrame ? [{ image: input.startFrame, frameType: "first_frame" as const }] : []),
    ...(input.endFrame ? [{ image: input.endFrame, frameType: "last_frame" as const }] : []),
  ];

  try {
    const result = await startVideo({
      model: videoBackend.model,
      prompt: buildPrompt(input),
      duration: input.duration,
      ...(videoBackend.supportsAudio && { generateAudio: input.sound }),
      // With a start frame the output inherits the image's shape.
      aspectRatio: input.startFrame ? "adaptive" : input.aspect,
      resolution: outputSize(input),
      ...(frameImages.length > 0 && { frameImages }),
    });

    return Response.json({
      operation: result.operation,
      warnings: warningMessages(result.warnings),
    } satisfies StartVideoResponse);
  } catch (error) {
    console.error("[videos] start failed", error);
    const status = APICallError.isInstance(error) ? (error.statusCode ?? 502) : 502;
    return Response.json({ error: errorMessage(error) }, { status });
  }
}

function errorMessage(error: unknown) {
  if (APICallError.isInstance(error) && (error.statusCode === 401 || error.statusCode === 403)) {
    return `The video service rejected the key. Check ${videoBackend.keyName} in .env.`;
  }
  return error instanceof Error ? error.message : "Could not start the video.";
}
