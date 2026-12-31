import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
}

/** Errors nothing caught, in pages, API routes and the proxy. */
export const onRequestError: Instrumentation.onRequestError = async (...details) => {
  Sentry.captureRequestError(...details);
  await Sentry.flush(2000);
};
