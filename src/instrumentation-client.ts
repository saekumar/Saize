import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./lib/sentry";

Sentry.init({
  ...sentryOptions,
  integrations: [
    ...sentryOptions.integrations,
    // Clicks are recorded with the label of what was clicked, and pictures are labelled with their prompt.
    Sentry.breadcrumbsIntegration({ dom: false }),
  ],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
