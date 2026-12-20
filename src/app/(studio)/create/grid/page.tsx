import { TakeGrid } from "@/components/saize/takes";
import { takesByDay } from "@/lib/mock-data";

/** History, grid view: every take grouped by day. */
export default function CreateGridPage() {
  return <TakeGrid groups={takesByDay()} />;
}
