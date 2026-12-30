import { get, issueSignedToken, presignUrl, put } from "@vercel/blob";

const LINK_LASTS_MS = 6 * 60 * 60 * 1000;

/** Saves a finished video for good in our private Vercel Blob store. Safe to repeat. */
export async function storeVideo(
  videoId: string,
  file: ReadableStream<Uint8Array> | Buffer,
  mediaType: string,
): Promise<string> {
  const extension = mediaType === "video/webm" ? "webm" : "mp4";
  const { pathname } = await put(`videos/${videoId}.${extension}`, file, {
    access: "private",
    contentType: mediaType,
    // The name never changes, so a second attempt replaces the first.
    allowOverwrite: true,
    multipart: true,
  });
  return pathname;
}

/** The stored file itself, or null if there is none. */
export async function openStoredVideo(pathname: string) {
  const file = await get(pathname, { access: "private" });
  if (!file?.stream) return null;
  return { stream: file.stream, contentType: file.blob.contentType ?? "video/mp4", size: file.blob.size };
}

/** A temporary link to one stored video. Check who is asking before handing it out. */
export async function videoLink(pathname: string): Promise<string> {
  const validUntil = Date.now() + LINK_LASTS_MS;
  const token = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(token, { operation: "get", pathname, access: "private", validUntil });
  return presignedUrl;
}
