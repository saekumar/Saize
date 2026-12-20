import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRightToLineIcon,
  ChevronLeftIcon,
  DownloadIcon,
  HeartIcon,
  RotateCcwIcon,
  ScalingIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CreditCost } from "@/components/saize/credit-cost";
import { Frame } from "@/components/saize/frame";
import { VideoPlayer } from "@/components/saize/takes";
import { getTake, takes } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

function ActionRow({
  icon,
  label,
  cost,
}: {
  icon: React.ReactNode;
  label: string;
  cost?: number;
}) {
  return (
    <Button
      variant="secondary"
      className="h-12 w-full justify-start gap-3 rounded-xl px-3.5 text-sm font-semibold"
    >
      {icon}
      <span className="flex-1 text-left">{label}</span>
      {cost !== undefined && <CreditCost amount={cost} />}
    </Button>
  );
}

/** Reads the take id from the URL; rendered inside a Suspense boundary. */
export async function TakeView({ params }: { params: PageProps<"/takes/[id]">["params"] }) {
  const { id } = await params;
  const take = getTake(id);
  if (!take || take.status !== "done") notFound();

  const done = takes.filter((t) => t.status === "done" && t.day === take.day);
  const position = done.findIndex((t) => t.id === take.id) + 1;
  const siblings = done.filter((t) => t.id !== take.id).slice(0, 3);

  const specs: [string, string][] = [
    ["Motion", take.presetName],
    ["Model", `${take.model} · Cinematic`],
    ["Length · Aspect", `${take.duration} · ${take.aspect}`],
    ["Seed", "481 302"],
  ];

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            nativeButton={false}
            render={<Link href="/create" />}
            className="h-8 gap-1.5 rounded-lg pr-3 pl-2.5 text-[13px] font-medium"
          >
            <ChevronLeftIcon className="size-3.5" />
            Back to takes
          </Button>
          <span className="text-[13px] text-muted-foreground">
            Take {position} of {done.length}
          </span>
        </div>
        <VideoPlayer take={take} className="min-h-0 flex-1" />
      </div>

      <aside className="flex w-[360px] shrink-0 flex-col gap-6 overflow-y-auto border-l bg-card p-6">
        <div className="flex flex-col gap-2">
          <span className="eyebrow">
            Generated {take.day.toLowerCase()} · {take.time}
          </span>
          <p className="text-[17px] leading-[25px] font-medium">{take.prompt}</p>
        </div>

        <dl className="flex flex-col">
          <Separator />
          {specs.map(([term, value]) => (
            <div key={term} className="flex justify-between border-b py-3 text-[13px]">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button className="h-[46px] flex-1 gap-2 rounded-xl text-sm font-bold">
              <DownloadIcon />
              Download MP4
            </Button>
            <Button variant="secondary" size="icon" className="size-[46px] rounded-xl" aria-label="Add to favorites">
              <HeartIcon />
            </Button>
          </div>
          <ActionRow icon={<ArrowRightToLineIcon />} label="Extend by 5s" cost={20} />
          <ActionRow icon={<ScalingIcon />} label="Upscale to 4K" cost={10} />
          <ActionRow icon={<RotateCcwIcon />} label="Reuse prompt & settings" />
        </div>

        <div className="mt-auto flex flex-col gap-2.5">
          <span className="eyebrow">Other takes</span>
          <div className="grid grid-cols-4 gap-2">
            {[take, ...siblings].map((t) => (
              <Link
                key={t.id}
                href={`/takes/${t.id}`}
                aria-label={t.prompt}
                aria-current={t.id === take.id ? "page" : undefined}
              >
                <Frame
                  swatch={t.swatch}
                  className={cn("h-16 rounded-lg", t.id === take.id && "ring-2 ring-foreground")}
                />
              </Link>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
