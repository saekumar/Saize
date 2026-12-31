import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";
import { sentryOptions } from "./lib/sentry";

const client = Sentry.init(sentryOptions);

// Vercel may freeze the server as soon as it has responded. This keeps it up until the report is out.
client?.on("beforeSendEvent", () => {
  try {
    after(() => Sentry.flush(2000));
  } catch {
    // Not inside a request, so there is no response to wait behind.
  }
});
