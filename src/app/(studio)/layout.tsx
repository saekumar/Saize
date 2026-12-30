import { StudioSync } from "@/components/saize/studio";
import { TopNav } from "@/components/saize/top-nav";

/** Shell for every product screen: top nav + a full-height work area. */
export default function StudioLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <StudioSync />
      <TopNav />
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
