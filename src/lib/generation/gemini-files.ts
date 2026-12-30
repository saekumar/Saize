import { z } from "zod";
import { callGoogle, GOOGLE_API, googleKey, type CallOptions } from "./google-api";

/** True for files stored by Google, which only open with our API key. */
export function isGeminiFile(url: string) {
  return url.startsWith(`${GOOGLE_API}/files/`);
}

/** Fetches a generated file. Only ever sends the key to Google's own API. */
export function downloadGeminiFile(url: string, options: { range: string | null; signal: AbortSignal }) {
  if (!isGeminiFile(url)) throw new Error("Not a Gemini file.");
  return fetch(url, {
    headers: { "x-goog-api-key": googleKey(), ...(options.range && { range: options.range }) },
    signal: options.signal,
    cache: "no-store",
  });
}

const fileSchema = z.object({
  state: z.string(),
  videoMetadata: z.object({ videoDuration: z.string().nullish() }).nullish(),
});

/** What Google knows about a file: whether it is ready, and its length if it's a video. */
export async function geminiFile(uri: string, options: CallOptions = {}) {
  const id = /\/files\/([\w-]+)/.exec(uri)?.[1];
  if (!id) throw new Error("Gemini returned a file link we don't recognise.");
  const { value } = await callGoogle(`${GOOGLE_API}/files/${id}`, fileSchema, options);
  // Written as "5s" or "5.042s".
  const seconds = parseFloat(value.videoMetadata?.videoDuration ?? "");
  return { state: value.state, seconds: Number.isFinite(seconds) ? seconds : undefined };
}

const uploadedSchema = z.object({ file: z.object({ uri: z.string() }) });

/**
 * Lends Google a file for 48 hours so its models can use it, which is free.
 * They can only read it once geminiFile() says it is ACTIVE.
 */
export async function uploadToGemini(bytes: Uint8Array<ArrayBuffer>, mediaType: string) {
  const start = await fetch(`${new URL(GOOGLE_API).origin}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": googleKey(),
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.length),
      "X-Goog-Upload-Header-Content-Type": mediaType,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) throw new Error(`Google did not accept the clip (HTTP ${start.status}).`);

  const finish = await fetch(uploadUrl, {
    method: "POST",
    headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
    body: bytes,
  });
  if (!finish.ok) throw new Error(`Google did not accept the clip (HTTP ${finish.status}).`);
  return uploadedSchema.parse(await finish.json()).file.uri;
}
