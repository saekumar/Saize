import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { clipTypes, imageTypes, MAX_CLIP_BYTES, MAX_IMAGE_BYTES, UPLOAD_DAYS } from "@/lib/generation/request";
import { belongsTo, fileLink } from "@/lib/generation/storage";
import { requireMember } from "@/lib/workspace";

const UPLOAD_NAME = /^uploads\/org_\w+\/[0-9a-f-]{36}\.(\w{3,4})$/;

/** Lets a member's browser send one clip or image straight to our storage, into their workspace's folder. */
export async function POST(request: Request) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  try {
    const response = await handleUpload({
      request,
      body: (await request.json()) as HandleUploadBody,
      onBeforeGenerateToken: async (pathname) => {
        const extension = UPLOAD_NAME.exec(pathname)?.[1];
        if (!extension || !belongsTo(member.orgId, pathname)) throw new Error("This file can't be stored there.");
        const isClip = Object.values(clipTypes).includes(extension);
        return {
          allowedContentTypes: Object.keys(isClip ? clipTypes : imageTypes),
          maximumSizeInBytes: isClip ? MAX_CLIP_BYTES : MAX_IMAGE_BYTES,
          ttlDays: UPLOAD_DAYS,
        };
      },
    });
    return Response.json(response);
  } catch (error) {
    console.error("[uploads] refused", error);
    return Response.json({ error: "Could not upload this file." }, { status: 400 });
  }
}

/** Shows an uploaded file to its workspace, e.g. as the thumbnail in a form. */
export async function GET(request: Request) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  const pathname = new URL(request.url).searchParams.get("path") ?? "";
  if (!belongsTo(member.orgId, pathname) || pathname.includes("..")) return new Response("Not found.", { status: 404 });
  try {
    const location = await fileLink(pathname);
    return new Response(null, { status: 302, headers: { location, "cache-control": "private, max-age=3600" } });
  } catch (error) {
    console.error("[uploads] could not open", error);
    return new Response("Could not load this file.", { status: 502 });
  }
}
