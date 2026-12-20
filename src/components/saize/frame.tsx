import { cn } from "@/lib/utils";
import { swatches, type Swatch } from "@/lib/mock-data";

/** A color-field placeholder for a video frame or thumbnail. */
export function Frame({
  swatch,
  className,
  children,
}: {
  swatch: Swatch;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn("relative overflow-hidden rounded-xl", className)}
      style={{ backgroundImage: swatches[swatch] }}
    >
      {children}
    </div>
  );
}

/** Small dark label that sits on top of a frame (duration, resolution…). */
export function FrameTag({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-md bg-black/55 px-2 text-[11px] font-semibold tabular-nums text-foreground backdrop-blur-sm",
        className,
      )}
    >
      {children}
    </span>
  );
}
