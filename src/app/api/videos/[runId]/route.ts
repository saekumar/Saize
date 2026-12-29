import { auth } from "@clerk/nextjs/server";
import { NotFoundError, runs } from "@trigger.dev/sdk";
import { downloadGeminiFile, isGeminiFile } from "@/lib/video/gemini-omni";
import { ownerTag } from "@/lib/video/owner";
import type { generateVideo } from "@/trigger/generate-video";

const PASSED_HEADERS = ["content-type", "content-length", "content-range"];

/** Plays or downloads the finished video of a generate-video run, for the user who made it. */
export async function GET(request: Request, ctx: RouteContext<"/api/videos/[runId]">) {
  const { userId } = await auth();
  if (!userId) return new Response("Sign in to watch this video.", { status: 401 });

  const { runId } = await ctx.params;

  let run;
  try {
    run = await runs.retrieve<typeof generateVideo>(runId);
  } catch (error) {
    if (error instanceof NotFoundError) return new Response("Video not found.", { status: 404 });
    console.error("[videos] could not read the run", error);
    return new Response("Could not load the video.", { status: 502 });
  }
  // Someone else's video looks the same as one that doesn't exist.
  if (run.taskIdentifier !== "generate-video" || !run.tags.includes(ownerTag(userId)) || !run.output) {
    return new Response("Video not found.", { status: 404 });
  }

  const { url, mediaType } = run.output;

  if (url.startsWith("data:")) {
    const bytes = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
    return new Response(bytes, { headers: { "content-type": mediaType } });
  }
  if (!isGeminiFile(url)) return Response.redirect(url);

  const range = request.headers.get("range");
  const file = await downloadGeminiFile(url, {
    range,
    signal: request.signal,
  });
  if (!file.ok) {
    console.error("[videos] Google returned", file.status, "for the file of", runId);
    await file.body?.cancel();
    // Google deletes generated files after 48 hours.
    const gone = file.status === 403 || file.status === 404;
    return new Response(gone ? "This video has expired." : "Could not load the video.", { status: gone ? 410 : 502 });
  }

  const headers = new Headers({ "accept-ranges": "bytes", "cache-control": "private, max-age=3600" });
  for (const name of PASSED_HEADERS) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }

  // Players open with "bytes=0-". Google answers that with a plain 200, which tells them they can't skip ahead.
  const size = file.headers.get("content-length");
  if (range === "bytes=0-" && file.status === 200 && size) {
    headers.set("content-range", `bytes 0-${Number(size) - 1}/${size}`);
    return new Response(file.body, { status: 206, headers });
  }
  return new Response(file.body, { status: file.status, headers });
}
