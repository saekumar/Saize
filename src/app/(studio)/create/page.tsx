import type { Metadata } from "next";
import { VideoForm } from "@/components/saize/video-forms";

export const metadata: Metadata = { title: "Create video — Saize" };

export default function Page() {
  return <VideoForm />;
}
