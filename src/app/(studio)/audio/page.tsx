import type { Metadata } from "next";
import { SpeechHistory } from "@/components/saize/history";
import { SpeechForm } from "@/components/saize/media-forms";
import { ToolLayout } from "@/components/saize/tool-layout";

export const metadata: Metadata = { title: "Audio — Saize" };

export default function Page() {
  return (
    <ToolLayout history={<SpeechHistory />}>
      <SpeechForm />
    </ToolLayout>
  );
}
