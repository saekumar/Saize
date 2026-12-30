/** A form on the left, and what came out of it on the right. */
export function ToolLayout({ history, children }: { history: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <aside
        aria-label="Settings"
        className="relative flex shrink-0 flex-col gap-4 border-b p-4 lg:w-[340px] lg:overflow-y-auto lg:border-r lg:border-b-0"
      >
        {children}
      </aside>
      {history}
    </div>
  );
}
