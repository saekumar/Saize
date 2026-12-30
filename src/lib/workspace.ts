import { auth } from "@clerk/nextjs/server";

/** Who is asking, and for which workspace. A Response is the refusal to send back. */
export async function requireMember() {
  const { userId, orgId, orgRole } = await auth();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!orgId) return Response.json({ error: "Create or pick a workspace first." }, { status: 403 });
  return { userId, orgId, isAdmin: orgRole === "org:admin" };
}
