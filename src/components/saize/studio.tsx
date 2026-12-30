"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useAuth, useOrganization, useUser } from "@clerk/nextjs";
import {
  getServerState,
  getState,
  lookAgain,
  openWorkspace,
  refreshBalance,
  refreshList,
  start,
  subscribe,
} from "@/components/saize/studio-store";
import { mediaOf, type GenerationRequest, type Media } from "@/lib/generation/request";

/** Loads the active workspace, and follows it as the user switches between them. Rendered once, in the layout. */
export function StudioSync() {
  const { isLoaded, orgId } = useAuth();
  const pathname = usePathname();
  const { saved, pending } = useStudioState();

  useEffect(() => {
    if (isLoaded) openWorkspace(orgId ?? null);
  }, [isLoaded, orgId]);

  // Someone who just subscribed, or came back from the billing pages, sees their new balance.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === "/plans" && pathname !== "/plans") void refreshBalance();
    previousPath.current = pathname;
  }, [pathname]);

  // If a reload or a dropped connection cut off the answer to Generate, keep asking until it shows up.
  // This only reads. It never starts anything.
  const unconfirmed = [...pending, ...(saved ?? [])].some((g) => !g.run && !g.completed && !g.error);
  useEffect(() => {
    if (!unconfirmed) return;
    const timer = setInterval(refreshList, 3000);
    return () => clearInterval(timer);
  }, [unconfirmed]);

  // Editing and remixing a new video need our own copy of it, which is ready moments after the video is.
  const saving = saved?.some((g) => g.saving) ?? false;
  useEffect(() => {
    if (!saving) return;
    const timer = setInterval(refreshList, 5000);
    return () => clearInterval(timer);
  }, [saving]);

  // Teammates share the library and the credits. On return rather than on a timer, so that a
  // forgotten tab doesn't keep the database awake.
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible") lookAgain();
    };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);

  return null;
}

export function useStudioState() {
  return useSyncExternalStore(subscribe, getState, getServerState);
}

/** The workspace's generations, newest first, or null while they load. */
export function useGenerations(media?: Media) {
  const { orgId } = useAuth();
  const { saved, pending, orgId: loadedOrgId } = useStudioState();
  return useMemo(() => {
    if (orgId === null || orgId === undefined) return orgId === null ? [] : null;
    if (loadedOrgId !== orgId || (saved === null && pending.length === 0)) return null;
    const known = new Set((saved ?? []).map((g) => g.id));
    return [...pending.filter((g) => !known.has(g.id)), ...(saved ?? [])]
      .filter((g) => !media || mediaOf(g.request.kind) === media)
      .sort((a, b) => b.startedAt - a.startedAt);
  }, [orgId, loadedOrgId, saved, pending, media]);
}

/** Starts generations as the signed-in member, one click at a time. */
export function useGenerate() {
  const { user } = useUser();
  const [starting, setStarting] = useState(false);
  const busy = useRef(false);

  const generate = useCallback(
    async (request: GenerationRequest, sourceSeconds?: number) => {
      // Clicks can arrive faster than the button gets disabled.
      if (!user || busy.current) return null;
      busy.current = true;
      setStarting(true);
      try {
        return await start(request, { id: user.id, name: user.firstName ?? "You" }, sourceSeconds);
      } finally {
        busy.current = false;
        setStarting(false);
      }
    },
    [user],
  );
  return { generate, starting };
}

export function useWorkspaceName() {
  return useOrganization().organization?.name ?? "This workspace";
}
