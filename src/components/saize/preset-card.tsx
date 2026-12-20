import { CheckIcon, PlayIcon } from "lucide-react";
import { Frame, FrameTag } from "@/components/saize/frame";
import type { Preset } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

/**
 * A motion preset. "gallery" is the tall card on Explore and Motion presets,
 * with its caption on the frame; "tile" is the pickable version in the picker.
 */
export function PresetCard({
  preset,
  variant = "gallery",
  selected = false,
  className,
}: {
  preset: Preset;
  variant?: "gallery" | "tile";
  selected?: boolean;
  className?: string;
}) {
  if (variant === "tile") {
    return (
      <button
        type="button"
        aria-pressed={selected}
        className={cn("group flex flex-col gap-2 text-left outline-none", className)}
      >
        <Frame
          swatch={preset.swatch}
          className={cn(
            "aspect-[4/5] w-full transition-shadow group-hover:ring-2 group-hover:ring-foreground/30 group-focus-visible:ring-2 group-focus-visible:ring-ring",
            selected && "ring-2 ring-brand group-hover:ring-brand",
          )}
        >
          {selected && (
            <span className="absolute top-2 right-2 flex size-[22px] items-center justify-center rounded-full bg-brand text-brand-foreground">
              <CheckIcon className="size-3" strokeWidth={3} aria-hidden />
            </span>
          )}
        </Frame>
        <span className="display-type text-[15px]">{preset.name}</span>
      </button>
    );
  }

  return (
    <Frame
      swatch={preset.swatch}
      className={cn("flex aspect-[256/300] flex-col justify-between rounded-2xl p-3.5", className)}
    >
      <div className="flex justify-end">
        <FrameTag>
          <PlayIcon className="size-2.5 fill-current" aria-hidden />
          0:05
        </FrameTag>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="display-type text-lg">{preset.name}</span>
        <span className="text-xs text-foreground/75">{preset.description}</span>
      </div>
    </Frame>
  );
}
