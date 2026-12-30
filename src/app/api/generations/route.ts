import { currentUser } from "@clerk/nextjs/server";
import { listGenerations } from "@/lib/db/generations";
import { refreshGeneration } from "@/lib/generation/refresh";
import { isUnfinished, newGeneration } from "@/lib/generation/request";
import { readToken, RequestProblem, startGeneration, toSaved } from "@/lib/generation/service";
import { requireMember } from "@/lib/workspace";

/** The workspace's generations, newest first. */
export async function GET() {
  const member = await requireMember();
  if (member instanceof Response) return member;

  try {
    const generations = (await Promise.all((await listGenerations(member.orgId)).map(refreshGeneration)))
      // Cancelled ones have nothing to show.
      .filter((generation) => generation.status !== "cancelled");
    const following = generations.flatMap((g) => (g.runId && isUnfinished(g.status) ? [g.runId] : []));
    const accessToken = following.length > 0 ? await readToken(following) : undefined;
    return Response.json(generations.map((generation) => toSaved(generation, accessToken)));
  } catch (error) {
    console.error("[generations] could not list", error);
    return Response.json({ error: "Could not load your library." }, { status: 502 });
  }
}

/** Starts a generation and returns at once. The browser follows its run with the returned token. */
export async function POST(request: Request) {
  const member = await requireMember();
  if (member instanceof Response) return member;

  const parsed = newGeneration.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  try {
    const user = await currentUser();
    const { userId, orgId } = member;
    const userName = user?.firstName || user?.username || "A member";
    return Response.json(await startGeneration({ userId, orgId, userName }, parsed.data.id, parsed.data.request));
  } catch (error) {
    if (error instanceof RequestProblem) {
      return Response.json({ error: error.message, balance: error.balance }, { status: error.status });
    }
    console.error("[generations] could not start", error);
    return Response.json({ error: "Could not start this. Try again." }, { status: 503 });
  }
}
