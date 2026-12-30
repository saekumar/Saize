import { get } from "@vercel/blob";

/** Storage is read in parts this size, because long downloads from it freeze on some networks. */
const PART_BYTES = 512 * 1024;
/** No data for this long means the connection is frozen. A new one usually works straight away. */
const FROZEN_MS = 2_500;
/** How many times in a row a part may bring nothing before we give up. */
const MAX_FAILURES = 5;

type Range = { start: number; end?: number };

/**
 * Opens a stored file, or the part of it in `range`. When a connection freezes or drops, it
 * carries on from the same byte on a new one, so the reader only notices a short wait.
 * Gives undefined if there is no such file.
 */
export async function openStoredFile(pathname: string, { start, end }: Range = { start: 0 }, signal?: AbortSignal) {
  const first = await openFirstPart(pathname, start, end, signal);
  if (!first) return undefined;
  const last = Math.min(end ?? Infinity, first.size - 1);
  const chunks = readParts(pathname, start, last, first, signal);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await chunks.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel: async () => {
      first.stop();
      await chunks.return();
    },
  });
  return { stream, start, end: last, size: first.size, mediaType: first.mediaType };
}

type Part = NonNullable<Awaited<ReturnType<typeof openPart>>>;

async function openFirstPart(pathname: string, start: number, end: number | undefined, signal?: AbortSignal) {
  for (let failures = 1; ; failures++) {
    try {
      return await openPart(pathname, start, end, signal);
    } catch (error) {
      if (signal?.aborted || failures >= MAX_FAILURES) throw error;
    }
  }
}

async function* readParts(pathname: string, start: number, last: number, first: Part, signal?: AbortSignal) {
  let part: Part | undefined = first;
  let position = start;
  let failures = 0;
  try {
    while (position <= last) {
      try {
        part ??= await openPart(pathname, position, last, signal);
        if (!part) throw new Error("The file is no longer stored.");
        const chunk = await part.read();
        if (chunk) {
          position += chunk.length;
          failures = 0;
          yield chunk;
          continue;
        }
        if (position <= part.end) throw new Error("The connection to storage ended early.");
      } catch (error) {
        part?.stop();
        if (signal?.aborted || ++failures >= MAX_FAILURES) throw error;
      }
      part = undefined;
    }
  } finally {
    part?.stop();
  }
}

/** One request to storage, for at most PART_BYTES. Waiting too long for any of it is an error. */
async function openPart(pathname: string, start: number, last = Infinity, signal?: AbortSignal) {
  const connection = new AbortController();
  const stop = () => connection.abort();
  const inTime = async <T>(work: Promise<T>) => {
    const timer = setTimeout(() => connection.abort(new Error("Storage stopped sending.")), FROZEN_MS);
    try {
      return await work;
    } finally {
      clearTimeout(timer);
    }
  };

  const file = await inTime(
    get(pathname, {
      access: "private",
      abortSignal: signal ? AbortSignal.any([signal, connection.signal]) : connection.signal,
      headers: { range: `bytes=${start}-${Math.min(start + PART_BYTES - 1, last)}` },
    }),
  );
  if (!file?.stream) return undefined;

  // Like "bytes 0-524287/9183457".
  const range = /^bytes \d+-(\d+)\/(\d+)$/.exec(file.headers.get("content-range") ?? "");
  if (!range) {
    stop();
    throw new Error("Storage did not send the part we asked for.");
  }
  const reader = file.stream.getReader();
  return {
    end: Number(range[1]),
    size: Number(range[2]),
    mediaType: file.blob.contentType ?? "application/octet-stream",
    read: async () => (await inTime(reader.read())).value,
    stop,
  };
}
