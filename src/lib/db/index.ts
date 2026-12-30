import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return drizzle({ client: neon(url), schema, casing: "snake_case" });
}

let connection: ReturnType<typeof connect> | undefined;

/**
 * The Neon Postgres database. Queries go over HTTP, so there is no connection to
 * lose while a Trigger.dev run is paused, and none to run out of on Vercel.
 */
export function db() {
  return (connection ??= connect());
}
