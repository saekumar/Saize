import Link from "next/link";
import {
  ArrowRightToLineIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  HeartIcon,
  MaximizeIcon,
  PlayIcon,
  RotateCcwIcon,
  Trash2Icon,
  Volume2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { CreditCost } from "@/components/saize/credit-cost";
import { Frame, FrameTag } from "@/components/saize/frame";
import type { Take } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

/** Big round play button laid over a frame. */
function PlayButton({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cn(
        "flex items-center justify-center rounded-full bg-foreground/92 text-background",
        size === "sm" && "size-10",
        size === "md" && "size-16",
        size === "lg" && "size-[72px]",
      )}
    >
      <PlayIcon className={cn("fill-current", size === "sm" ? "size-3.5" : "size-6")} aria-hidden />
    </span>
  );
}

/** A finished take as a playable frame with a static scrubber. */
export function VideoPlayer({
  take,
  className,
  controls = true,
}: {
  take: Take;
  className?: string;
  controls?: boolean;
}) {
  return (
    <Frame swatch={take.swatch} className={cn("flex flex-col justify-between rounded-2xl", className)}>
      <div className="flex justify-end p-3.5">
        <FrameTag>{take.resolution} · 24fps</FrameTag>
      </div>
      <div className="flex justify-center">
        <PlayButton size={controls ? "lg" : "md"} />
      </div>
      {controls ? (
        <div className="flex items-center gap-3.5 bg-gradient-to-t from-black/70 to-transparent px-[18px] py-3.5 text-xs font-semibold tabular-nums">
          <span>0:03</span>
          <span className="relative flex h-1 flex-1 items-center rounded-full bg-foreground/25">
            <span className="h-1 w-3/5 rounded-full bg-foreground" />
            <span className="size-3 -translate-x-1.5 rounded-full bg-foreground" />
          </span>
          <span>0:{take.duration === "10s" ? "10" : "05"}</span>
          <Volume2Icon className="size-4" aria-label="Volume" />
          <MaximizeIcon className="size-4" aria-label="Full screen" />
        </div>
      ) : (
        <div />
      )}
    </Frame>
  );
}

/** Progress state shown while a take is still rendering. */
export function RenderingFrame({ take, compact = false }: { take: Take; compact?: boolean }) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-[14px] border bg-card",
        compact ? "gap-2.5" : "gap-3.5",
      )}
    >
      <div
        className="absolute inset-0 opacity-40"
        style={{ backgroundImage: "radial-gradient(60% 70% at 60% 40%, #7A3A1C 0%, transparent 70%)" }}
        aria-hidden
      />
      <span className={cn("display-type relative normal-case tabular-nums", compact ? "text-2xl" : "text-[40px]")}>
        {take.progress}%
      </span>
      <Progress
        value={take.progress ?? 0}
        aria-label="Rendering progress"
        className={cn("relative *:h-1 *:bg-secondary [&_[data-slot=progress-indicator]]:bg-brand", compact ? "w-[120px]" : "w-60")}
      />
      {!compact && (
        <p className="relative text-[13px] text-muted-foreground">Rendering frames · about 15s left</p>
      )}
    </div>
  );
}

function SettingBadges({ take }: { take: Take }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {[take.model, take.presetName, take.duration, `${take.aspect} · ${take.resolution}`].map((value) => (
        <Badge key={value} variant="secondary" className="h-6 rounded-md px-2 text-xs">
          {value}
        </Badge>
      ))}
    </div>
  );
}

export function TakeMoreMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="secondary" size="icon" className="size-[34px] rounded-[9px]" />}
      >
        <EllipsisIcon />
        <span className="sr-only">More actions</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem>
          <HeartIcon />
          Add to favorites
        </DropdownMenuItem>
        <DropdownMenuItem>
          <CopyIcon />
          Copy prompt
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2Icon />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One row of the History list: frame on the left, details and actions on the right. */
export function TakeRow({ take }: { take: Take }) {
  const rendering = take.status === "rendering";

  return (
    <article className="flex flex-wrap gap-5">
      {rendering ? (
        <div className="grid aspect-video max-w-[680px] min-w-[min(100%,280px)] flex-[1.9]">
          <RenderingFrame take={take} />
        </div>
      ) : (
        <Link href={`/takes/${take.id}`} className="max-w-[680px] min-w-[min(100%,280px)] flex-[1.9]" aria-label="Open take">
          <Frame swatch={take.swatch} className="flex aspect-video items-center justify-center rounded-[14px]">
            <PlayButton />
          </Frame>
        </Link>
      )}

      <div className="flex min-w-[300px] flex-1 flex-col gap-3.5 pt-1">
        {rendering ? (
          <span className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] uppercase">
            <span className="size-2 rounded-full bg-brand" aria-hidden />
            In progress
          </span>
        ) : (
          <span className="eyebrow">
            {take.day} · {take.time}
          </span>
        )}
        <p className="text-sm leading-[21px]">{take.prompt}</p>
        <SettingBadges take={take} />

        {rendering ? (
          <p className="text-xs text-muted-foreground">
            Started {take.time} ·{" "}
            <button type="button" className="underline-offset-2 hover:text-foreground hover:underline">
              Cancel
            </button>
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            <Button className="h-[34px] gap-1.5 rounded-[9px] px-3 text-[13px] font-bold">
              <DownloadIcon className="size-3.5" />
              Download
            </Button>
            <Button variant="secondary" className="h-[34px] gap-1.5 rounded-[9px] px-3 text-[13px] font-semibold">
              <RotateCcwIcon className="size-3.5" />
              Reuse
            </Button>
            <Button variant="secondary" className="h-[34px] gap-1.5 rounded-[9px] px-3 text-[13px] font-semibold">
              <ArrowRightToLineIcon className="size-3.5" />
              Extend
              <CreditCost amount={20} />
            </Button>
            <TakeMoreMenu />
          </div>
        )}
      </div>
    </article>
  );
}

/** Thumbnail for the History grid and Library. */
export function TakeCard({ take }: { take: Take }) {
  if (take.status === "rendering") {
    return (
      <div className="grid aspect-video">
        <RenderingFrame take={take} compact />
      </div>
    );
  }

  return (
    <Link
      href={`/takes/${take.id}`}
      className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={take.prompt}
    >
      <Frame
        swatch={take.swatch}
        className="flex aspect-video items-end justify-end p-2 transition-[filter] group-hover:brightness-110"
      >
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <PlayButton size="sm" />
        </span>
        <FrameTag>0:{take.duration === "10s" ? "10" : "05"}</FrameTag>
      </Frame>
    </Link>
  );
}

/** Takes grouped under date headings ("Today", "Yesterday"…). */
export function TakeGrid({
  groups,
  columns = 4,
}: {
  groups: { day: string; takes: Take[] }[];
  columns?: 4 | 5;
}) {
  return (
    <div className="flex flex-col gap-6">
      {groups.map(({ day, takes }) => (
        <section key={day} className="flex flex-col gap-3">
          <h2 className="flex items-baseline gap-2.5">
            <span className="display-type text-lg">{day}</span>
            <span className="text-[13px] text-muted-foreground">{takes.length} videos</span>
          </h2>
          <div className={cn("grid gap-3", columns === 4 ? "grid-cols-4" : "grid-cols-5")}>
            {takes.map((take) => (
              <TakeCard key={take.id} take={take} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
