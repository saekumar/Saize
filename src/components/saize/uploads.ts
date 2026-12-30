import { upload } from "@vercel/blob/client";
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

async function send(orgId: string, file: Blob, extension: string, onProgress?: (percent: number) => void) {
  const { pathname } = await upload(`uploads/${orgId}/${crypto.randomUUID()}.${extension}`, file, {
    access: "private",
    handleUploadUrl: "/api/uploads",
    contentType: file.type,
    multipart: file.size > SEND_IN_PARTS_ABOVE,
    onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
  });
  return pathname;
}

export async function uploadImage(orgId: string, file: File) {
  if (!imageTypes[file.type]) throw new FileProblem("Use a JPG, PNG or WebP image.");
  if (file.size > MAX_IMAGE_BYTES) throw new FileProblem("Images can be up to 10 MB.");
  const image = await shrink(file).catch(() => {
    throw new FileProblem("This image could not be read. Try a different one.");
  });
  return send(orgId, image, imageTypes[image.type]);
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

export async function uploadClip(orgId: string, file: File, onProgress: (percent: number) => void): Promise<Clip> {
  const extension = clipTypes[file.type];
  if (!extension) throw new FileProblem("Use an MP4, MOV or WebM clip.");
  if (file.size > MAX_CLIP_BYTES) throw new FileProblem("Clips can be up to 200 MB.");
  const { seconds, portrait } = await measure(file);
  if (seconds > MAX_CLIP_SECONDS) throw new FileProblem(`Clips can be up to ${MAX_CLIP_SECONDS} seconds long. Trim it first.`);
  if (seconds < 1) throw new FileProblem("Clips must be at least 1 second long.");
  const path = await send(orgId, file, extension, onProgress);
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
