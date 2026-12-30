/**
 * Credits each paid plan adds per month. The keys are the plans' slugs in Clerk's
 * dashboard, which holds everything else about them, including the prices.
 */
export const planCredits: Record<string, { name: string; credits: number }> = {
  team: { name: "Team", credits: 4_900 },
  scale: { name: "Scale", credits: 22_000 },
};
