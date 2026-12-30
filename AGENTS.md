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
| Auth, organizations, billing | Clerk (https://clerk.com/SKILL.md) | Organizations are workspaces with a paid plan. Each API route calls `requireMember()` in `src/lib/workspace.ts`. Credits are our own Postgres ledger in `src/lib/credits`: plans add to it, every generation is charged there first and refunded if it fails |
| Deployment, database, object storage, any other service | Vercel (`deploy-to-vercel` skill), including its Marketplace | Neon Postgres with Drizzle in `src/lib/db` (`neon-postgres` skill), private Vercel Blob in `src/lib/generation/storage.ts` |
| Durability, background jobs, agent sessions | Trigger.dev (`trigger-*` skills) | Tasks in `src/trigger`, deployed separately from Vercel |
| AI tooling and model providers | Gemini through the AI SDK (`ai-sdk` skill) | Models in `src/lib/generation/models.ts`, Gemini Omni adapter in `gemini-omni.ts`. A new model needs its provider cost in `src/lib/credits/pricing.ts` |

Keys go in `.env` only, not `.env.local`, with their names in `.env.example`.

## Design before UI code

Never code UI without a design. Every UI addition or change goes through these steps, in order:

1. Find a reference: a real Higgsfield screen from Pixlpin or Mobbin.
2. Design it in Figma or Paper, in our "SAIZE- AI Video MVP" file.
3. Build it with shadcn/ui.

In the PR, map each UI change to its design screen and its reference. Check which of these tools are free to use before starting.
