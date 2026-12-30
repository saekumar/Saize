import { z } from "zod";
import { findGeneration, updateGeneration } from "@/lib/db/generations";
import { downloadGeminiFile } from "@/lib/generation/gemini-files";
import { fileLink, openStoredFile } from "@/lib/generation/storage";
import { requireMember } from "@/lib/workspace";

const PASSED_HEADERS = ["content-type", "content-length", "content-range"];

async function find(orgId: string, ctx: RouteContext<"/api/generations/[id]">) {
  const id = z.uuid().safeParse((await ctx.params).id);
  // Another workspace's generation looks the same as one that doesn't exist.
  return id.success ? findGeneration(orgId, id.data) : undefined;
}

/** Shows a finished video, image or voice-over to its workspace, or downloads it with ?download. */
export async function GET(request: Request, ctx: RouteContext<"/api/generations/[id]">) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  try {
    const generation = await find(member.orgId, ctx);
    const { storagePath, sourceUrl } = generation ?? {};
    if (!generation || (!storagePath && !sourceUrl)) return new Response("Not found.", { status: 404 });

    const download = new URL(request.url).searchParams.has("download");
    const response = storagePath
      ? await fromStorage(storagePath, download)
      : await fromGoogle(sourceUrl!, request);
    if (download && response.ok) {
      const extension = storagePath?.split(".").pop() ?? "mp4";
      response.headers.set(
        "content-disposition",
        `attachment; filename="saize-${generation.id.slice(0, 8)}.${extension}"`,
      );
    }
    return response;
  } catch (error) {
    console.error("[generations] could not open a file", error);
    return new Response("Could not load this file.", { status: 502 });
  }
}

async function fromStorage(pathname: string, download: boolean) {
  if (!download) {
    // The browser loads it straight from storage, which also handles skipping ahead.
    const location = await fileLink(pathname);
    return new Response(null, { status: 302, headers: { location, "cache-control": "private, max-age=3600" } });
  }
  // Browsers only save under our file name when the file comes from our own address.
  const file = await openStoredFile(pathname);
  if (!file) return new Response("Not found.", { status: 404 });
  const headers = new Headers({ "content-type": file.contentType, "cache-control": "private, no-store" });
  if (file.size) headers.set("content-length", String(file.size));
  return new Response(file.stream, { headers });
}

/** Google's own copy of a video, for the moments before ours is saved. */
async function fromGoogle(url: string, request: Request) {
  const range = request.headers.get("range");
  const file = await downloadGeminiFile(url, { range, signal: request.signal });
  if (!file.ok) {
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

/** Takes something out of the library, for everyone. For its maker and admins. The file is kept. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/generations/[id]">) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  try {
    const generation = await find(member.orgId, ctx);
    if (generation && generation.userId !== member.userId && !member.isAdmin) {
      return Response.json({ error: "Only the person who made this, or an admin, can remove it." }, { status: 403 });
    }
    if (generation) await updateGeneration(generation.id, { hiddenAt: new Date() });
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("[generations] could not remove", error);
    return Response.json({ error: "Could not remove this. Try again." }, { status: 502 });
  }
}
