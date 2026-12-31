import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  org: "saee",
  project: "javascript-nextjs",
  // With this key, builds upload source maps, so errors show our own code instead of the minified one.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Commits carry their authors' names and emails, so they stay out of Sentry.
  release: { setCommits: false },
  silent: !process.env.CI,
  telemetry: false,
});
