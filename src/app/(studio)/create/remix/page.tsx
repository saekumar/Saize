import type { Metadata } from "next";
import { RemixForm } from "@/components/saize/video-forms";

export const metadata: Metadata = { title: "Remix — Saize" };

export default function Page() {
  return <RemixForm />;
}
