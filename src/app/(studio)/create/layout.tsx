import { VideoHistory } from "@/components/saize/history";
import { ToolLayout } from "@/components/saize/tool-layout";
import { VideoTabs } from "@/components/saize/video-tabs";

/** The video tools share one history, which stays put while switching between them. */
export default function CreateLayout({ children }: LayoutProps<"/create">) {
  return (
    <ToolLayout history={<VideoHistory />}>
      <VideoTabs />
      {children}
    </ToolLayout>
  );
}
