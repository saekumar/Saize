import type { Metadata } from "next";
import { LibraryView } from "@/components/saize/history";

export const metadata: Metadata = { title: "Library — Saize" };

export default function Page() {
  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-[1440px] flex-col px-6 py-8 lg:px-10">
        <LibraryView />
      </div>
    </div>
  );
}
