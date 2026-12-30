import { get, put } from "@vercel/blob";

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

/** A whole stored file in memory, for handing to a model. */
export async function readStoredFile(pathname: string) {
  const file = await get(pathname, { access: "private" });
  if (!file?.stream) throw new Error("One of the files you added is no longer stored. Add it again.");
  return {
    bytes: new Uint8Array(await new Response(file.stream).arrayBuffer()),
    mediaType: file.blob.contentType ?? "application/octet-stream",
  };
}
