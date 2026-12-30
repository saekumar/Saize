import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { VideoSettings } from "@/lib/video/request";

/** One row per video a user asked for. Written before the paid render starts, so none can get lost. */
export const videos = pgTable(
  "videos",
  {
    /** Chosen by the browser, so the page can list the video before the server answers. */
    id: uuid().primaryKey(),
    /** Clerk user id. */
    userId: text().notNull(),
    /** The Trigger.dev run doing the render. Empty until it is queued. */
    runId: text().unique(),
    status: text({ enum: ["queued", "rendering", "completed", "failed", "cancelled"] })
      .notNull()
      .default("queued"),
    settings: jsonb().$type<VideoSettings>().notNull(),
    modelName: text().notNull(),
    warnings: jsonb().$type<string[]>().notNull().default([]),
    /** Why the render failed, if it did. */
    error: text(),
    /** The video service's own copy, which it deletes after a while (48 hours for Google). */
    sourceUrl: text(),
    /** Our permanent copy in Vercel Blob. Empty until it is saved. */
    storagePath: text(),
    mediaType: text(),
    sizeBytes: integer(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Set when the user removes the video from their list. The file is kept. */
    hiddenAt: timestamp({ withTimezone: true }),
  },
  (table) => [index().on(table.userId, table.createdAt.desc())],
);

export type Video = typeof videos.$inferSelect;
