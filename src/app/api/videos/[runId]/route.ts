import { auth } from "@clerk/nextjs/server";
import type { Video } from "@/lib/db/schema";
import { findVideo, setVideoHidden } from "@/lib/db/videos";
import { downloadGeminiFile, isGeminiFile } from "@/lib/video/gemini-omni";
import { openStoredVideo, videoLink } from "@/lib/video/storage";

const PASSED_HEADERS = ["content-type", "content-length", "content-range"];

/** Plays a finished video for the user who made it, or downloads it with ?download. */
export async function GET(request: Request, ctx: RouteContext<"/api/videos/[runId]">) {
  const { userId } = await auth();
  if (!userId) return new Response("Sign in to watch this video.", { status: 401 });

  const { runId } = await ctx.params;
  let video: Video | undefined;
  try {
    video = await findVideo(userId, { runId });
  } catch (error) {
    console.error("[videos] could not look up", runId, error);
    return new Response("Could not load the video.", { status: 502 });
  }
  // Someone else's video looks the same as one that doesn't exist.
  if (!video || (!video.storagePath && !video.sourceUrl)) return new Response("Video not found.", { status: 404 });

  const download = new URL(request.url).searchParams.has("download");
  const response = video.storagePath
    ? await fromStorage(video.storagePath, download)
    : await fromSource(video.sourceUrl!, runId, request);
  if (download && response.ok) {
    response.headers.set("content-disposition", `attachment; filename="saize-${video.id.slice(0, 8)}.mp4"`);
  }
  return response;
}

async function fromStorage(pathname: string, download: boolean) {
  try {
    if (!download) {
      // The browser plays it straight from storage, which also handles skipping ahead.
      const link = await videoLink(pathname);
      return new Response(null, { status: 302, headers: { location: link, "cache-control": "private, max-age=300" } });
    }
    // Browsers only save under our file name when the file comes from our own address.
    const file = await openStoredVideo(pathname);
    if (!file) return new Response("Video not found.", { status: 404 });
    const headers = new Headers({ "content-type": file.contentType, "cache-control": "private, no-store" });
    if (file.size) headers.set("content-length", String(file.size));
    return new Response(file.stream, { headers });
  } catch (error) {
    console.error("[videos] could not read", pathname, "from storage", error);
    return new Response("Could not load the video.", { status: 502 });
  }
}

/** The video service's own copy, for the moments before ours is saved. */
async function fromSource(url: string, runId: string, request: Request) {
  if (!isGeminiFile(url)) return new Response(null, { status: 302, headers: { location: url } });

  const range = request.headers.get("range");
  const file = await downloadGeminiFile(url, { range, signal: request.signal });
  if (!file.ok) {
    console.error("[videos] Google returned", file.status, "for the file of", runId);
    await file.body?.cancel();
    // Google deletes generated files after 48 hours.
    const gone = file.status === 403 || file.status === 404;
    return new Response(gone ? "This video has expired." : "Could not load the video.", { status: gone ? 410 : 502 });
  }

  // Not cached, so the browser moves on to the saved copy as soon as there is one.
  const headers = new Headers({ "accept-ranges": "bytes", "cache-control": "private, no-store" });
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

/** Takes a video off the user's list, on every device. The file is kept. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/videos/[runId]">) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Sign in to change your videos." }, { status: 401 });

  try {
    await setVideoHidden(userId, (await ctx.params).runId, true);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[videos] could not remove a video from the list", error);
    return Response.json({ error: "Could not remove the video." }, { status: 502 });
  }
}
