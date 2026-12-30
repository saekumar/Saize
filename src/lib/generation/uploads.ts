import { del, head } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { UPLOAD_DAYS } from "./request";

type FinishedEvent = Extract<HandleUploadBody, { type: "blob.upload-completed" }>;

/** Whether this is our storage saying a file has arrived, rather than a browser asking to send one. */
export function isFinishedEvent(body: unknown): body is FinishedEvent {
  return (body as FinishedEvent | null)?.type === "blob.upload-completed";
}

/** Lets whoever has the returned token store this one file, for an hour. */
export async function allowUpload(request: Request, path: string, type: string, bytes: number): Promise<string> {
  const answer = await handleUpload({
    request,
    body: { type: "blob.generate-client-token", payload: { pathname: path, clientPayload: null, multipart: true } },
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: [type],
      maximumSizeInBytes: bytes,
      ttlDays: UPLOAD_DAYS,
      tokenPayload: String(bytes),
    }),
    // Has storage call the address of this request once the file is there. It can't reach localhost.
    onUploadCompleted: deleteIfTooBig,
  });
  if (answer.type !== "blob.generate-client-token") throw new Error("Storage gave no token.");
  return answer.clientToken;
}

/** Handles storage's call. Throws if it isn't signed by our storage. */
export function finishUpload(request: Request, body: FinishedEvent) {
  return handleUpload({
    request,
    body,
    onBeforeGenerateToken: async () => {
      throw new Error("This is not a request for a token.");
    },
    onUploadCompleted: deleteIfTooBig,
  });
}

/** Storage only holds files sent whole to their size. Ones sent in parts can be any size, so check what arrived. */
async function deleteIfTooBig({ blob, tokenPayload }: { blob: { pathname: string }; tokenPayload?: string | null }) {
  const { size } = await head(blob.pathname);
  if (size <= Number(tokenPayload)) return;
  console.warn("[uploads] deleting a file bigger than it said it was", blob.pathname, size);
  await del(blob.pathname);
}
