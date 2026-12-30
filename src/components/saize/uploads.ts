import { put } from "@vercel/blob/client";
import type { UploadPermit } from "@/app/api/uploads/route";
import {
  clipTypes,
  imageTypes,
  MAX_CLIP_BYTES,
  MAX_CLIP_SECONDS,
  MAX_IMAGE_BYTES,
  type Clip,
} from "@/lib/generation/request";

/** No model we use looks at more detail than this. */
const LONGEST_SIDE = 2048;
const SEND_IN_PARTS_ABOVE = 8 * 1024 * 1024;

/** A problem with the file the user picked, in words for them. */
export class FileProblem extends Error {}

/** Where the page can load a stored file from. */
export function fileUrl(path: string) {
  return `/api/uploads?path=${encodeURIComponent(path)}`;
}

/** Asks for a place in the active workspace's storage, then sends the file straight there. */
async function send(file: Blob, onProgress?: (percent: number) => void) {
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: file.type, bytes: file.size }),
  });
  const answer = (await res.json()) as UploadPermit & { error?: string };
  if (!res.ok) throw new FileProblem(answer.error ?? "Could not upload this file. Try again.");

  await put(answer.path, file, {
    access: "private",
    token: answer.token,
    contentType: file.type,
    multipart: file.size > SEND_IN_PARTS_ABOVE,
    onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
  });
  return answer.path;
}

export async function uploadImage(file: File) {
  if (!imageTypes[file.type]) throw new FileProblem("Use a JPG, PNG or WebP image.");
  if (file.size > MAX_IMAGE_BYTES) throw new FileProblem("Images can be up to 10 MB.");
  const image = await shrink(file).catch(() => {
    throw new FileProblem("This image could not be read. Try a different one.");
  });
  return send(image);
}

async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = LONGEST_SIDE / Math.max(image.width, image.height);
  if (scale >= 1) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  // PNGs may be cut-outs, which JPEG would put on black.
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Empty image"))), type, 0.9),
  );
}

export async function uploadClip(file: File, onProgress: (percent: number) => void): Promise<Clip> {
  if (!clipTypes[file.type]) throw new FileProblem("Use an MP4, MOV or WebM clip.");
  if (file.size > MAX_CLIP_BYTES) throw new FileProblem("Clips can be up to 200 MB.");
  const { seconds, portrait } = await measure(file);
  if (seconds > MAX_CLIP_SECONDS) throw new FileProblem(`Clips can be up to ${MAX_CLIP_SECONDS} seconds long. Trim it first.`);
  if (seconds < 1) throw new FileProblem("Clips must be at least 1 second long.");
  const path = await send(file, onProgress);
  return { path, name: file.name.slice(-200), seconds, portrait };
}

function measure(file: File) {
  return new Promise<{ seconds: number; portrait: boolean }>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    const done = (finish: () => void) => {
      URL.revokeObjectURL(url);
      finish();
    };
    const unreadable = () =>
      done(() => reject(new FileProblem("This clip could not be read. Try exporting it as an MP4.")));
    video.onerror = unreadable;
    video.onloadedmetadata = () => {
      const { duration, videoWidth, videoHeight } = video;
      if (!Number.isFinite(duration)) unreadable();
      else done(() => resolve({ seconds: Math.round(duration * 100) / 100, portrait: videoHeight > videoWidth }));
    };
    video.src = url;
  });
}
