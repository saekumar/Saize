import { get, issueSignedToken, presignUrl, put } from "@vercel/blob";

const LINK_LASTS_MS = 6 * 60 * 60 * 1000;

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "audio/wav": "wav",
};

/** Saves a result for good in our private Vercel Blob store. Safe to repeat. */
export async function storeResult(
  { id, orgId }: { id: string; orgId: string },
  file: ReadableStream<Uint8Array> | Buffer,
  mediaType: string,
): Promise<string> {
  const { pathname } = await put(`generations/${orgId}/${id}.${EXTENSIONS[mediaType] ?? "mp4"}`, file, {
    access: "private",
    contentType: mediaType,
    // The name never changes, so a second attempt replaces the first.
    allowOverwrite: true,
    multipart: true,
  });
  return pathname;
}

/** Every file is kept under its organization, which is how we tell who may open it. */
export function belongsTo(orgId: string, pathname: string) {
  return pathname.startsWith(`uploads/${orgId}/`) || pathname.startsWith(`generations/${orgId}/`);
}

/** The stored file itself, or null if there is none. */
export async function openStoredFile(pathname: string) {
  const file = await get(pathname, { access: "private" });
  if (!file?.stream) return null;
  return {
    stream: file.stream,
    contentType: file.blob.contentType ?? "application/octet-stream",
    size: file.blob.size,
  };
}

/** A whole stored file in memory, for handing to a model. */
export async function readStoredFile(pathname: string) {
  const file = await openStoredFile(pathname);
  if (!file) throw new Error("One of the files you added is no longer stored. Add it again.");
  return { bytes: new Uint8Array(await new Response(file.stream).arrayBuffer()), mediaType: file.contentType };
}

/** A temporary link to one stored file. Check who is asking before handing it out. */
export async function fileLink(pathname: string): Promise<string> {
  const validUntil = Date.now() + LINK_LASTS_MS;
  const token = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(token, { operation: "get", pathname, access: "private", validUntil });
  return presignedUrl;
}
