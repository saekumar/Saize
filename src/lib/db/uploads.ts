import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { UPLOAD_DAYS } from "@/lib/generation/request";

/**
 * Sets aside room for a file, unless the organization's stored uploads would then go over the
 * limit. Uploads take turns, so several at once can't slip past it together.
 */
export async function reserveUpload(orgId: string, path: string, bytes: number, limit: number): Promise<boolean> {
  const [, , added] = await db().batch([
    db().execute(sql`select pg_advisory_xact_lock(hashtextextended('uploads:' || ${orgId}::text, 0))`),
    // Our storage has deleted these files by now. The extra day is because it does so once a day.
    db().execute(sql`
      delete from uploads
      where org_id = ${orgId} and created_at < now() - make_interval(days => ${UPLOAD_DAYS + 1}::int)`),
    db().execute(sql`
      insert into uploads (path, org_id, bytes)
      select ${path}, ${orgId}, ${bytes}::int
      where (select coalesce(sum(bytes), 0) from uploads where org_id = ${orgId}) + ${bytes}::int <= ${limit}::bigint
      returning path`),
  ]);
  return added.rows.length > 0;
}
