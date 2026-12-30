import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { logger, schemaTask } from "@trigger.dev/sdk";
import { getGeneration, updateGeneration } from "@/lib/db/generations";
import { generationPayload } from "@/lib/generation/request";
import { readStoredFile, storeLightCopy } from "@/lib/generation/storage";

/** At most 1280 pixels on the longest side, about what the page shows. */
const FIT = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";

/**
 * Makes a small copy of a finished video for watching on the page. Originals need about
 * 15 Mbps at 1080p, which many connections don't have. This needs about 2, and downloads
 * still get the original. Costs a few seconds of compute, and never a render.
 */
export const makeLightCopy = schemaTask({
  id: "make-light-copy",
  schema: generationPayload,
  machine: "medium-1x",
  retry: { maxAttempts: 4, factor: 3, minTimeoutInMs: 5_000, maxTimeoutInMs: 60_000 },
  run: async ({ generationId }) => {
    const generation = await getGeneration(generationId);
    if (!generation.storagePath) throw new Error("The original isn't saved yet.");

    const folder = await mkdtemp(join(tmpdir(), "light-"));
    try {
      const [original, light] = [join(folder, "original"), join(folder, "light.mp4")];
      await writeFile(original, (await readStoredFile(generation.storagePath)).bytes);
      await shrink(original, light);
      const lightPath = await storeLightCopy(generation, await readFile(light));
      await updateGeneration(generationId, { lightPath });
      logger.info("Light copy saved", {
        lightPath,
        originalBytes: (await stat(original)).size,
        lightBytes: (await stat(light)).size,
      });
      return { lightPath };
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  },
});

async function shrink(from: string, to: string) {
  // The build puts ffmpeg here. Locally, whichever one is installed.
  await promisify(execFile)(process.env.FFMPEG_PATH ?? "ffmpeg", [
    ...["-v", "error", "-y", "-i", from],
    ...["-vf", FIT, "-c:v", "libx264", "-preset", "fast", "-pix_fmt", "yuv420p"],
    // Good quality, but never more than a slow connection can keep up with.
    ...["-crf", "26", "-maxrate", "2000k", "-bufsize", "4M"],
    ...["-c:a", "aac", "-b:a", "96k"],
    // Puts what a player needs first at the start, so it can begin before the rest arrives.
    ...["-movflags", "+faststart", "-map_metadata", "-1", to],
  ]);
}
