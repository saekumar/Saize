import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, real, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GenerationRequest } from "@/lib/generation/request";

/** One row per video, image or voice-over. Written before the paid work starts, so none can get lost. */
export const generations = pgTable(
  "generations",
  {
    /** Chosen by the browser, so the page can list it before the server answers. */
    id: uuid().primaryKey(),
    /** Clerk organization id. The whole team shares its library and credits. */
    orgId: text().notNull(),
    /** Clerk user id of the member who made it, and their name at the time. */
    userId: text().notNull(),
    userName: text().notNull(),
    /** The Trigger.dev run doing the work. Empty until it is queued. */
    runId: text().unique(),
    status: text({ enum: ["queued", "rendering", "completed", "failed", "cancelled"] })
      .notNull()
      .default("queued"),
    request: jsonb().$type<GenerationRequest>().notNull(),
    /** Hash of the member and the request, to spot the same click arriving twice. */
    fingerprint: text().notNull(),
    modelName: text().notNull(),
    /** Credits charged. The ledger has the entries themselves. */
    cost: integer().notNull(),
    warnings: jsonb().$type<string[]>().notNull().default([]),
    /** Why it failed, if it did. */
    error: text(),
    /** Gemini's id for a finished video, which is what lets it be extended. */
    interactionId: text(),
    /** Length of the finished video. */
    seconds: real(),
    /** The provider's own copy, which it deletes after a while (48 hours for Google). */
    sourceUrl: text(),
    /** Our permanent copy in Vercel Blob. Empty until it is saved. */
    storagePath: text(),
    /** A smaller copy of a video, which is what the page plays. Empty until it is made. */
    lightPath: text(),
    mediaType: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Set when someone removes it from the library. The file is kept. */
    hiddenAt: timestamp({ withTimezone: true }),
  },
  (table) => [index().on(table.orgId, table.createdAt.desc())],
);

export type Generation = typeof generations.$inferSelect;

/**
 * Every credit an organization got or spent. Rows are only ever added, and the balance is
 * their sum. The unique reference makes each event count once, however often it is retried.
 */
export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Clerk organization id. */
    orgId: text().notNull(),
    kind: text({ enum: ["grant", "spend", "refund", "expire"] }).notNull(),
    /** Positive adds credits, negative takes them. */
    amount: integer().notNull(),
    reference: text().notNull().unique(),
    /** What the activity list shows. */
    note: text().notNull(),
    userName: text(),
    /** For grants: when the paid month ends, and with it whatever is left. */
    expiresAt: timestamp({ withTimezone: true }),
    /** The clock rather than the start of the transaction, so entries made together keep their order. */
    createdAt: timestamp({ withTimezone: true }).notNull().default(sql`clock_timestamp()`),
  },
  (table) => [
    index().on(table.orgId, table.createdAt.desc()),
    check("credit_ledger_sign", sql`(${table.kind} in ('grant', 'refund')) = (${table.amount} > 0)`),
  ],
);

export type LedgerEntry = typeof creditLedger.$inferSelect;

/** One row per file a member was allowed to upload, to limit how much of our storage a workspace can fill. */
export const uploads = pgTable(
  "uploads",
  {
    path: text().primaryKey(),
    /** Clerk organization id. */
    orgId: text().notNull(),
    /** The most the file can be. The upload itself is held to it. */
    bytes: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.orgId, table.createdAt)],
);
