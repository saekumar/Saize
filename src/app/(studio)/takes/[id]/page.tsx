import { Suspense } from "react";
import { takes } from "@/lib/mock-data";
import { TakeView } from "./take-view";

// Every mock take is known ahead of time, so all viewer pages prerender.
export function generateStaticParams() {
  return takes.filter((t) => t.status === "done").map((t) => ({ id: t.id }));
}

/** Placeholder with the viewer's shape, so nothing shifts when the take streams in. */
function TakeSkeleton() {
  return (
    <div className="flex min-h-0 flex-1" aria-busy="true">
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <div className="h-8 w-36 rounded-lg bg-secondary" />
        <div className="min-h-0 flex-1 animate-pulse rounded-2xl bg-card" />
      </div>
      <div className="flex w-[360px] shrink-0 flex-col gap-6 border-l bg-card p-6">
        <div className="h-20 rounded-lg bg-secondary" />
        <div className="h-44 rounded-lg bg-secondary/60" />
        <div className="h-52 rounded-lg bg-secondary/60" />
      </div>
    </div>
  );
}

export default function TakePage({ params }: PageProps<"/takes/[id]">) {
  return (
    <Suspense fallback={<TakeSkeleton />}>
      <TakeView params={params} />
    </Suspense>
  );
}
