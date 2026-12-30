import type { Metadata } from "next";
import { WorkspaceView } from "@/components/saize/workspace-views";

export const metadata: Metadata = { title: "Workspace — Saize" };

export default function Page() {
  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <div className="flex min-h-full flex-col">
        <WorkspaceView />
      </div>
    </div>
  );
}
