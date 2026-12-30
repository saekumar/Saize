import type { Metadata } from "next";
import { EditForm } from "@/components/saize/video-forms";

export const metadata: Metadata = { title: "Edit video — Saize" };

export default function Page() {
  return <EditForm />;
}
