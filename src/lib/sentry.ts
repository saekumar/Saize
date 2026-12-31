import * as Sentry from "@sentry/nextjs";

/**
 * Shared by the browser and the server. Reports errors only, without tracing or session replay.
 * Without a DSN, nothing is sent.
 */
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // Sentry collects all of this unless told not to. An error's message, place and page are enough.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    hostName: false,
    stackFrameVariables: false,
  },
  integrations: [
    // API routes and forms catch their errors and log them, so those have to be picked up from the log.
    Sentry.captureConsoleIntegration({ levels: ["error"] }),
    // Leaves the log out of the trail before an error, as it can quote what users wrote.
    Sentry.consoleIntegration({ levels: [] }),
  ],
  beforeSend: tidy,
};

/** Takes out what users wrote, and marks crashes as such. */
function tidy(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  // A failed database query lists its values in its message, and those include prompts and names.
  for (const exception of event.exception?.values ?? []) {
    exception.value = exception.value?.replace(/\nparams: [\s\S]*/, "\nparams: [removed]");
  }
  const logged = event.extra?.arguments;
  if (event.extra && Array.isArray(logged)) {
    // Keep the label and ids, not the error, which is already above.
    const labels = logged.filter((part) => typeof part === "string");
    event.extra.arguments = labels;
    // Our own logs start with a label. React and Next.js log what nothing caught without one, or with "⨯".
    if (labels.length === 0 || labels[0].trim() === "⨯") {
      for (const { mechanism } of event.exception?.values ?? []) {
        if (mechanism) mechanism.handled = false;
      }
    }
  }
  return event;
}
