import { currentGrant, listActivity } from "@/lib/credits/ledger";
import { syncCredits } from "@/lib/credits/subscription";
import { requireMember } from "@/lib/workspace";

const ACTIVITY_LIMIT = 100;

export type CreditActivity = {
  id: string;
  at: string;
  note: string;
  userName: string | null;
  amount: number;
};

export type CreditSummary = {
  balance: number;
  /** Only with ?activity. */
  month?: { note: string; credits: number; endsAt: string };
  activity?: CreditActivity[];
};

/** What the workspace can spend, after adding any month it has paid for since the last look. */
export async function GET(request: Request) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  try {
    const summary: CreditSummary = { balance: await syncCredits(member.orgId) };
    if (new URL(request.url).searchParams.has("activity")) {
      const [grant, entries] = await Promise.all([
        currentGrant(member.orgId),
        listActivity(member.orgId, ACTIVITY_LIMIT),
      ]);
      if (grant?.expiresAt) {
        summary.month = { note: grant.note, credits: grant.amount, endsAt: grant.expiresAt.toISOString() };
      }
      summary.activity = entries.map(({ id, createdAt, note, userName, amount }) => ({
        id,
        at: createdAt.toISOString(),
        note,
        userName,
        amount,
      }));
    }
    return Response.json(summary);
  } catch (error) {
    console.error("[credits] could not read the balance", error);
    return Response.json({ error: "Could not load your credits." }, { status: 502 });
  }
}
