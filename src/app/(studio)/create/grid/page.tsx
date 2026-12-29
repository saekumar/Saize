import { LiveTakes } from "@/components/saize/live-takes";
import { TakeGrid } from "@/components/saize/takes";
import { takesByDay } from "@/lib/mock-data";

/** History, grid view: the user's real renders, then the finished sample takes grouped by day. */
export default function CreateGridPage() {
  const samples = takesByDay().map((group) => ({ ...group, takes: group.takes.filter((t) => t.status === "done") }));

  return (
    <div className="flex flex-col gap-6">
      <LiveTakes />
      <TakeGrid groups={samples} />
    </div>
  );
}
