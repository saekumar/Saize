import { openStoredFile } from "@/lib/generation/read-stored";

/** Players ask for "everything from here on". They get this much, and come back for the next piece. */
const PIECE_BYTES = 2 * 1024 * 1024;

/**
 * Sends a stored file through our own address. Check who is asking first. Links straight to
 * storage are simpler, but on some networks they freeze after about 1 MB, a second of video.
 */
export async function serveStoredFile(pathname: string, request: Request, { whole = false } = {}): Promise<Response> {
  const range = whole ? undefined : pieceOf(request.headers.get("range"));
  const file = await openStoredFile(pathname, range, request.signal);
  if (!file) return new Response("Not found.", { status: 404 });

  const headers = new Headers({
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=3600",
    "content-type": file.mediaType,
    "content-length": String(file.end - file.start + 1),
  });
  if (range) headers.set("content-range", `bytes ${file.start}-${file.end}/${file.size}`);
  return new Response(file.stream, { status: range ? 206 : 200, headers });
}

/** Shortens a requested range to one piece. Other kinds of ranges are rare, and valid to answer with the whole file. */
function pieceOf(range: string | null) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
  if (!match) return undefined;
  const start = Number(match[1]);
  const lastOfPiece = start + PIECE_BYTES - 1;
  return { start, end: match[2] ? Math.min(Number(match[2]), lastOfPiece) : lastOfPiece };
}
