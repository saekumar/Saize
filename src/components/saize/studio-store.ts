import type { CreditSummary } from "@/app/api/credits/route";
import { creditCost } from "@/lib/credits/pricing";
import {
  modelName,
  type GenerationRequest,
  type SavedGeneration,
  type StartedGeneration,
} from "@/lib/generation/request";

/**
 * What the page knows about the active workspace. The database has the real list and balance.
 * The browser itself only remembers what it asked for and got no answer to yet, so a reload
 * right after Generate loses nothing.
 */
type StudioState = {
  orgId: string | null;
  /** Null until the first answer. */
  saved: SavedGeneration[] | null;
  pending: SavedGeneration[];
  balance: number | null;
};

const EMPTY: StudioState = { orgId: null, saved: null, pending: [], balance: null };
const PENDING_KEY = "saize:pending:v1";
/** How long to wait for a generation nobody confirmed. */
const CONFIRM_MS = 60 * 1000;

const listeners = new Set<() => void>();
let state = EMPTY;

function setState(change: Partial<StudioState>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const getState = () => state;
export const getServerState = () => EMPTY;

function readPending(): SavedGeneration[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function setPending(change: (list: SavedGeneration[]) => SavedGeneration[]) {
  const all = change(readPending());
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(all));
  } catch {
    // Storage is full or blocked: the list still works until the page reloads.
  }
  setState({ pending: all.filter((g) => g.orgId === state.orgId) });
}

/** Switches to a workspace, or to none. */
export function openWorkspace(orgId: string | null) {
  if (state.orgId === orgId) return;
  setState({ ...EMPTY, orgId, pending: readPending().filter((g) => g.orgId === orgId) });
  if (!orgId) return;
  void refreshList();
  void refreshBalance();
}

export async function refreshList() {
  const { orgId } = state;
  const res = await fetch("/api/generations").catch(() => null);
  if (!res?.ok || state.orgId !== orgId) return;
  const saved = (await res.json()) as SavedGeneration[];
  if (state.orgId !== orgId) return;

  setState({ saved });
  if (state.pending.length === 0) return;
  const known = new Set(saved.map((g) => g.id));
  setPending((list) =>
    list
      .filter((g) => !known.has(g.id))
      .map((g) =>
        g.orgId === orgId && Date.now() - g.startedAt > CONFIRM_MS
          ? { ...g, error: "This never started, and nothing was charged. Try again." }
          : g,
      ),
  );
}

export async function refreshBalance() {
  const { orgId } = state;
  const res = await fetch("/api/credits").catch(() => null);
  if (!res?.ok) return;
  const { balance } = (await res.json()) as CreditSummary;
  if (state.orgId === orgId) setState({ balance });
}

/** Coming back to the tab fires several events at once. */
const REFRESH_AT_MOST_EVERY_MS = 10 * 1000;
let lastLook = 0;

/** Catches up with what teammates made and spent while this tab was in the background. */
export function lookAgain() {
  if (!state.orgId || Date.now() - lastLook < REFRESH_AT_MOST_EVERY_MS) return;
  lastLook = Date.now();
  void refreshList();
  void refreshBalance();
}

const UNSURE = "Lost the connection. Checking whether it started…";

/** Asks the server to start a generation. Resolves with something to tell the user, or null. */
export async function start(
  request: GenerationRequest,
  user: { id: string; name: string },
  sourceSeconds?: number,
): Promise<string | null> {
  const { orgId } = state;
  if (!orgId) return "Create or pick a workspace first.";

  const id = crypto.randomUUID();
  const generation: SavedGeneration = {
    id,
    orgId,
    userId: user.id,
    userName: user.name,
    request,
    modelName: modelName(request.kind),
    cost: creditCost(request, sourceSeconds),
    startedAt: Date.now(),
    completed: false,
    extendable: false,
    warnings: [],
  };
  // Listed before the server answers, and remembered, so reloading now doesn't lose it.
  setPending((list) => [generation, ...list]);
  const forget = () => setPending((list) => list.filter((g) => g.id !== id));

  const res = await fetch("/api/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, request }),
  }).catch(() => null);
  const answer = (await res?.json().catch(() => null)) as (StartedGeneration & { error?: string; balance?: number }) | null;

  // It may have started anyway, so leave it to the list to find out.
  if (!res || !answer || res.status === 503 || res.status === 409) return answer?.error ?? UNSURE;
  if (!res.ok) {
    forget();
    if (answer.balance !== undefined) setState({ balance: answer.balance });
    return answer.error ?? "Could not start this. Try again.";
  }
  if (state.orgId !== orgId) return null;

  if (answer.id !== id) {
    forget();
    void refreshList();
    return "You started this same one moments ago, so you weren't charged again. For another version, change something or wait 5 minutes.";
  }
  setState({
    saved: [{ ...generation, run: answer.run }, ...(state.saved ?? []).filter((g) => g.id !== id)],
    balance: state.balance === null ? null : state.balance - generation.cost,
  });
  forget();
  return null;
}

/** Takes a generation out of the library, for the whole workspace. */
export async function remove(id: string): Promise<string | null> {
  if (state.pending.some((g) => g.id === id)) {
    setPending((list) => list.filter((g) => g.id !== id));
    return null;
  }
  const before = state.saved;
  setState({ saved: before?.filter((g) => g.id !== id) ?? null });
  const res = await fetch(`/api/generations/${id}`, { method: "DELETE" }).catch(() => null);
  if (res?.ok) return null;
  void refreshList();
  const answer = (await res?.json().catch(() => null)) as { error?: string } | null;
  return answer?.error ?? "Could not remove this. Try again.";
}
