import { and, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { videos, type Video } from "@/lib/db/schema";

const LIST_LIMIT = 100;

type VideoChange = Partial<Omit<Video, "id" | "userId">>;

/** Returns false if this id is already taken, meaning the same click was sent twice. */
export async function createVideo(video: Pick<Video, "id" | "userId" | "settings" | "modelName">) {
  const added = await db().insert(videos).values(video).onConflictDoNothing().returning({ id: videos.id });
  return added.length > 0;
}

export async function updateVideo(id: string, change: VideoChange) {
  await db().update(videos).set(change).where(eq(videos.id, id));
}

/** Only touches videos still marked unfinished, so a late check can't undo a result. */
export async function finishVideo(id: string, change: VideoChange) {
  await db()
    .update(videos)
    .set(change)
    .where(and(eq(videos.id, id), inArray(videos.status, ["queued", "rendering"])));
}

/** Drops a row that never got a render of its own. */
export async function discardVideo(id: string) {
  await db()
    .delete(videos)
    .where(and(eq(videos.id, id), isNull(videos.runId)));
}

/** The user's videos, newest first. */
export function listVideos(userId: string) {
  return db()
    .select()
    .from(videos)
    .where(
      and(
        eq(videos.userId, userId),
        isNull(videos.hiddenAt),
        // Without a run it was never queued, or is being queued right now.
        isNotNull(videos.runId),
        ne(videos.status, "cancelled"),
      ),
    )
    .orderBy(desc(videos.createdAt))
    .limit(LIST_LIMIT);
}

export async function findVideo(userId: string, by: { id: string } | { runId: string }): Promise<Video | undefined> {
  const match = "id" in by ? eq(videos.id, by.id) : eq(videos.runId, by.runId);
  const [video] = await db()
    .select()
    .from(videos)
    .where(and(match, eq(videos.userId, userId)))
    .limit(1);
  return video;
}

export async function setVideoHidden(userId: string, runId: string, hidden: boolean) {
  await db()
    .update(videos)
    .set({ hiddenAt: hidden ? new Date() : null })
    .where(and(eq(videos.runId, runId), eq(videos.userId, userId)));
}
