import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { generations, type Generation } from "@/lib/db/schema";

const LIST_LIMIT = 200;

type GenerationChange = Partial<Omit<Generation, "id" | "orgId" | "userId">>;

export async function updateGeneration(id: string, change: GenerationChange) {
  await db().update(generations).set(change).where(eq(generations.id, id));
}

/** Marks a generation as started by this run, unless it was given up on and refunded in the meantime. */
export async function claimGeneration(id: string, runId: string): Promise<Generation | undefined> {
  const [generation] = await db()
    .update(generations)
    .set({ runId, status: "rendering" })
    .where(and(eq(generations.id, id), inArray(generations.status, ["queued", "rendering"])))
    .returning();
  return generation;
}

/** The workspace's generations, newest first. */
export function listGenerations(orgId: string) {
  return db()
    .select()
    .from(generations)
    .where(
      and(
        eq(generations.orgId, orgId),
        isNull(generations.hiddenAt),
        ne(generations.status, "cancelled"),
      ),
    )
    .orderBy(desc(generations.createdAt))
    .limit(LIST_LIMIT);
}

/** For tasks, which have already been given a checked id. */
export async function getGeneration(id: string): Promise<Generation> {
  const [generation] = await db().select().from(generations).where(eq(generations.id, id)).limit(1);
  if (!generation) throw new Error(`There is no generation ${id}.`);
  return generation;
}

/** For everything that starts with a visitor: only finds their own workspace's generations. */
export async function findGeneration(orgId: string, id: string): Promise<Generation | undefined> {
  const [generation] = await db()
    .select()
    .from(generations)
    .where(and(eq(generations.id, id), eq(generations.orgId, orgId)))
    .limit(1);
  return generation;
}
