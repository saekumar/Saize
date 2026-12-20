import { CreatePanel } from "@/components/saize/create-panel";
import { HistoryHeader } from "@/components/saize/history-header";

/**
 * The Create workspace. The settings panel and the History header stay put
 * while /create, /create/grid and /create/how-it-works swap the output area.
 */
export default function CreateLayout({ children }: LayoutProps<"/create">) {
  return (
    <div className="flex min-h-0 flex-1">
      <CreatePanel />
      <section aria-label="Your takes" className="flex min-w-0 flex-1 flex-col gap-4 px-6 pt-4">
        <HistoryHeader />
        <div className="-mx-6 min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
      </section>
    </div>
  );
}
