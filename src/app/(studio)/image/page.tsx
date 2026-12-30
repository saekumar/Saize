import type { Metadata } from "next";
import { ImageHistory } from "@/components/saize/history";
import { ImageForm } from "@/components/saize/media-forms";
import { ToolLayout } from "@/components/saize/tool-layout";

export const metadata: Metadata = { title: "Image — Saize" };

export default function Page() {
  return (
    <ToolLayout history={<ImageHistory />}>
      <ImageForm />
    </ToolLayout>
  );
}
