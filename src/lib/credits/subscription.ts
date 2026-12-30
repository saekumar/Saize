import { clerkClient } from "@clerk/nextjs/server";
import { getBalance, grantCredits } from "@/lib/credits/ledger";
import { planCredits } from "@/lib/credits/plans";

/**
 * Brings the ledger in line with the organization's Clerk subscription and returns its balance.
 * Every paid month has its own reference, so asking again never adds credits twice. Checking
 * when someone looks or spends, instead of on Clerk's webhooks, leaves no message to miss.
 */
export async function syncCredits(orgId: string) {
  try {
    const month = await paidMonth(orgId);
    if (month) await grantCredits({ orgId, ...month });
  } catch (error) {
    // Clerk being down shouldn't hide the credits they already have.
    console.error("[credits] could not check the subscription of", orgId, error);
  }
  return getBalance(orgId);
}

async function paidMonth(orgId: string) {
  const { billing } = await clerkClient();
  const { subscriptionItems } = await billing.getOrganizationBillingSubscription(orgId);

  const now = Date.now();
  for (const item of subscriptionItems) {
    const plan = item.plan && planCredits[item.plan.slug];
    // A cancelled plan was still paid for until the end of its month. One with an overdue payment wasn't.
    const paid = item.status === "active" || item.status === "canceled";
    if (!plan || !paid || !item.periodEnd || item.periodStart > now || item.periodEnd <= now) continue;
    return {
      reference: `grant:${item.id}:${item.periodStart}`,
      credits: plan.credits,
      note: `${plan.name} plan, monthly credits`,
      expiresAt: new Date(item.periodEnd),
    };
  }
}
