<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Building blocks

When a prompt is big or vague, don't invent your own solution. Pick the matching block below, load its skill or MCP first, and only ask the user if nothing on the list fits.

| Need | Use | Here |
| --- | --- | --- |
| Research | Firecrawl MCP | Current docs, models and prices, instead of memory |
| Design | Paper or Figma MCP to design; Mobbin or Pixlpin MCP for real app screens | Screens are built from shadcn/ui in `src/components/ui` (read `.agents/skills/shadcn/SKILL.md`) |
| Framework | Next.js 16, App Router | Bundled docs, as described above |
| Auth, organizations, billing | Clerk (https://clerk.com/SKILL.md) | Sign-in only so far. Each protected route checks `auth()` itself |
| Deployment, database, object storage, any other service | Vercel (`deploy-to-vercel` skill), including its Marketplace | Neon Postgres with Drizzle in `src/lib/db` (`neon-postgres` skill), private Vercel Blob in `src/lib/video/storage.ts` |
| Durability, background jobs, agent sessions | Trigger.dev (`trigger-*` skills) | Tasks in `src/trigger`, deployed separately from Vercel |
| AI tooling and model providers | Gemini through the AI SDK (`ai-sdk` skill) | Backends in `src/lib/video/model.ts`, Gemini adapter in `gemini-omni.ts` |

Keys go in `.env` only, not `.env.local`, with their names in `.env.example`.
