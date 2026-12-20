import { TakeRow } from "@/components/saize/takes";
import { takes } from "@/lib/mock-data";

/** History, list view: newest takes as large rows. */
export default function CreateListPage() {
  return (
    <div className="flex flex-col gap-6">
      {takes
        .filter((take) => take.day === "Today")
        .map((take) => (
          <TakeRow key={take.id} take={take} />
        ))}
    </div>
  );
}
