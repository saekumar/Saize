import { LiveTakes } from "@/components/saize/live-takes";
import { TakeRow } from "@/components/saize/takes";
import { takes } from "@/lib/mock-data";

/** History, list view: this session's real renders, then the sample takes. */
export default function CreateListPage() {
  return (
    <div className="flex flex-col gap-6">
      <LiveTakes />
      {takes
        .filter((take) => take.day === "Today")
        .map((take) => (
          <TakeRow key={take.id} take={take} />
        ))}
    </div>
  );
}
