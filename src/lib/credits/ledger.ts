import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { creditLedger, type Generation } from "@/lib/db/schema";
import { describeRequest } from "@/lib/generation/request";

/** The same request from the same member within this time counts as one click. */
const SAME_CLICK = sql`interval '5 minutes'`;

/** Makes everything that touches one organization's credits take turns, until the end of the transaction. */
function takeTurns(orgId: string) {
  return db().execute(sql`select pg_advisory_xact_lock(hashtextextended(${`credits:${orgId}`}, 0))`);
}

function balanceOf(orgId: string) {
  return sql`(select coalesce(sum(amount), 0)::int from credit_ledger where org_id = ${orgId})`;
}

/** Takes what is left of the last grant once its month is over. */
function expireLeftovers(orgId: string) {
  return db().execute(sql`
    insert into credit_ledger (org_id, kind, amount, reference, note)
    select ${orgId}, 'expire', -${balanceOf(orgId)}, 'expire:' || last_grant.reference, 'Unused credits expired'
    from (
      select reference, expires_at from credit_ledger
      where org_id = ${orgId} and kind = 'grant'
      order by created_at desc limit 1
    ) last_grant
    where last_grant.expires_at <= now() and ${balanceOf(orgId)} > 0
    on conflict (reference) do nothing`);
}

function readBalance(orgId: string) {
  return db().execute<{ balance: number }>(sql`select ${balanceOf(orgId)} as balance`);
}

/** What the organization can spend right now. */
export async function getBalance(orgId: string) {
  const [, , balance] = await db().batch([takeTurns(orgId), expireLeftovers(orgId), readBalance(orgId)]);
  return balance.rows[0].balance;
}

export type Grant = { orgId: string; reference: string; credits: number; note: string; expiresAt: Date };

/** Adds a paid month's credits, once. They replace whatever was left of the month before. */
export async function grantCredits({ orgId, reference, credits, note, expiresAt }: Grant) {
  await db().batch([
    takeTurns(orgId),
    db().execute(sql`
      insert into credit_ledger (org_id, kind, amount, reference, note)
      select ${orgId}, 'expire', -${balanceOf(orgId)}, ${`expire-before:${reference}`}, 'Unused credits expired'
      where ${balanceOf(orgId)} > 0
        and not exists (select 1 from credit_ledger where reference = ${reference})
      on conflict (reference) do nothing`),
    db()
      .insert(creditLedger)
      .values({ orgId, kind: "grant", amount: credits, reference, note, expiresAt })
      .onConflictDoNothing({ target: creditLedger.reference }),
  ]);
}

export type NewGeneration = Pick<
  Generation,
  "id" | "orgId" | "userId" | "userName" | "request" | "fingerprint" | "modelName" | "cost"
>;

export type ChargeResult =
  | { status: "charged" }
  /** The same click arrived before. This is the generation it already started. */
  | { status: "repeated"; id: string; runId: string | null }
  | { status: "short"; balance: number };

/**
 * Records a generation and takes its credits, both or neither. One organization's charges
 * take turns, so two at once can't spend the same credits or start the same click twice.
 */
export async function chargeGeneration(generation: NewGeneration): Promise<ChargeResult> {
  const { id, orgId, userId, userName, request, fingerprint, modelName, cost } = generation;
  const repeated = sql`
    select id, run_id from generations
    where org_id = ${orgId} and user_id = ${userId}
      and (id = ${id} or (
        fingerprint = ${fingerprint} and status not in ('failed', 'cancelled') and created_at > now() - ${SAME_CLICK}
      ))
    order by created_at desc limit 1`;

  const [, , before, added, , balance] = await db().batch([
    takeTurns(orgId),
    expireLeftovers(orgId),
    db().execute<{ id: string; run_id: string | null }>(repeated),
    db().execute<{ id: string }>(sql`
      insert into generations (id, org_id, user_id, user_name, request, fingerprint, model_name, cost)
      select ${id}::uuid, ${orgId}, ${userId}, ${userName}, ${JSON.stringify(request)}::jsonb, ${fingerprint}, ${modelName}, ${cost}::int
      where ${balanceOf(orgId)} >= ${cost}::int and not exists (${repeated})
      on conflict (id) do nothing
      returning id`),
    // Only pays for a row that is there, and the reference keeps it to once.
    db().execute(sql`
      insert into credit_ledger (org_id, kind, amount, reference, note, user_name)
      select org_id, 'spend', -cost, 'spend:' || id, ${describeRequest(request)}, user_name
      from generations where id = ${id} and org_id = ${orgId}
      on conflict (reference) do nothing`),
    readBalance(orgId),
  ]);

  if (added.rows.length > 0) return { status: "charged" };
  const first = before.rows[0];
  if (first) return { status: "repeated", id: first.id, runId: first.run_id };
  return { status: "short", balance: balance.rows[0].balance };
}

/**
 * Marks a generation as failed or cancelled and gives its credits back. Leaves finished
 * ones alone, so a late check can't undo a result, and is safe to repeat.
 */
export async function failGeneration(id: string, status: "failed" | "cancelled", error: string) {
  await db().batch([
    db().execute(sql`
      update generations set status = ${status}, error = ${error}
      where id = ${id} and status in ('queued', 'rendering')`),
    db().execute(sql`
      insert into credit_ledger (org_id, kind, amount, reference, note, user_name)
      select g.org_id, 'refund', -spent.amount, 'refund:' || g.id, 'Refund: ' || spent.note, g.user_name
      from generations g join credit_ledger spent on spent.reference = 'spend:' || g.id
      where g.id = ${id} and g.status in ('failed', 'cancelled')
      on conflict (reference) do nothing`),
  ]);
}

/** The latest entries, newest first. */
export function listActivity(orgId: string, limit: number) {
  return db()
    .select()
    .from(creditLedger)
    .where(eq(creditLedger.orgId, orgId))
    .orderBy(desc(creditLedger.createdAt))
    .limit(limit);
}

/** The grant the current balance came from, if its month isn't over. */
export async function currentGrant(orgId: string) {
  const [grant] = await db()
    .select()
    .from(creditLedger)
    .where(sql`${creditLedger.orgId} = ${orgId} and ${creditLedger.kind} = 'grant'`)
    .orderBy(desc(creditLedger.createdAt))
    .limit(1);
  return grant?.expiresAt && grant.expiresAt > new Date() ? grant : undefined;
}

