import { z } from "zod";
import { hasEverPaid } from "@/lib/credits/ledger";
import { reserveUpload } from "@/lib/db/uploads";
import {
  clipTypes,
  imageTypes,
  MAX_CLIP_BYTES,
  MAX_IMAGE_BYTES,
  MAX_STORED_BYTES,
  UPLOAD_DAYS,
} from "@/lib/generation/request";
import { serveStoredFile } from "@/lib/generation/serve";
import { belongsTo } from "@/lib/generation/storage";
import { allowUpload, finishUpload, isFinishedEvent } from "@/lib/generation/uploads";
import { requireMember } from "@/lib/workspace";

const newUpload = z
  .object({ type: z.string(), bytes: z.int().positive() })
  .refine(({ type }) => clipTypes[type] || imageTypes[type], "This kind of file can't be added.")
  .refine(({ type, bytes }) => bytes <= (clipTypes[type] ? MAX_CLIP_BYTES : MAX_IMAGE_BYTES), "This file is too big.");

export type UploadPermit = { path: string; token: string };

/**
 * Lets a member's browser send one clip or image straight to our storage, into their workspace's
 * folder. Storage calls the same address once the file has arrived.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (isFinishedEvent(body)) {
    try {
      return Response.json(await finishUpload(request, body));
    } catch (error) {
      console.error("[uploads] could not check a finished upload", error);
      return Response.json({ error: "Could not check this upload." }, { status: 400 });
    }
  }

  const member = await requireMember();
  if (member instanceof Response) return member;

  const parsed = newUpload.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }
  const { type, bytes } = parsed.data;

  try {
    const path = `uploads/${member.orgId}/${crypto.randomUUID()}.${clipTypes[type] ?? imageTypes[type]}`;
    const paid = await hasEverPaid(member.orgId);
    if (!(await reserveUpload(member.orgId, path, bytes, MAX_STORED_BYTES[paid ? "paid" : "free"]))) {
      const error = paid
        ? `Your workspace's upload space is full. Uploads are cleared after ${UPLOAD_DAYS} days.`
        : "Your workspace's free upload space is full. Pick a plan for more.";
      return Response.json({ error }, { status: 403 });
    }
    const token = await allowUpload(request, path, type, bytes);
    return Response.json({ path, token } satisfies UploadPermit);
  } catch (error) {
    console.error("[uploads] could not allow an upload", error);
    return Response.json({ error: "Could not upload this file. Try again." }, { status: 502 });
  }
}

/** Shows an uploaded file to its workspace, e.g. as the thumbnail in a form. */
export async function GET(request: Request) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  const pathname = new URL(request.url).searchParams.get("path") ?? "";
  if (!belongsTo(member.orgId, pathname) || pathname.includes("..")) return new Response("Not found.", { status: 404 });
  try {
    return await serveStoredFile(pathname, request);
  } catch (error) {
    console.error("[uploads] could not open", error);
    return new Response("Could not load this file.", { status: 502 });
  }
}
