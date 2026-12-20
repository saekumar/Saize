import {
  ChevronDownIcon,
  ClockIcon,
  ImagePlusIcon,
  MoveDiagonalIcon,
  RectangleHorizontalIcon,
  Volume2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CreditCost } from "@/components/saize/credit-cost";
import { PresetPickerDialog } from "@/components/saize/preset-picker-dialog";
import { credits } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

function Chip({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="secondary"
      className={cn("h-9 gap-2 rounded-[10px] px-3 text-[13px] font-medium [&_svg]:text-muted-foreground", className)}
      {...props}
    />
  );
}

/** The Explore prompt box: start frame, prompt, quick settings and Generate. */
export function Composer({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex w-full max-w-[880px] flex-col gap-4 rounded-[20px] border bg-card p-4 shadow-[0_24px_60px_rgba(0,0,0,0.5)]",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label="Add a start frame"
          className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#3a3a40] text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
        >
          <ImagePlusIcon className="size-5" />
        </button>
        <Textarea
          aria-label="Describe your scene"
          placeholder="Describe a scene — a lighthouse keeper climbing spiral stairs at dusk, handheld, warm lamp light…"
          className="min-h-14 resize-none border-0 bg-transparent px-0 py-1 text-[17px] leading-[26px] shadow-none focus-visible:ring-0 md:text-[17px] dark:bg-transparent"
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip>
            <span className="size-2 rounded-[2px] bg-brand" aria-hidden />
            <span className="font-semibold">Reel 2</span>
            <ChevronDownIcon className="size-3" />
          </Chip>
          <PresetPickerDialog
            trigger={
              <Chip>
                <MoveDiagonalIcon className="size-3.5" />
                Crash zoom
              </Chip>
            }
          />
          <Chip>
            <ClockIcon className="size-3.5" />
            5s
          </Chip>
          <Chip>
            <RectangleHorizontalIcon className="size-3.5" />
            16:9
          </Chip>
          <Chip>
            <Volume2Icon className="size-3.5" />
            Sound on
          </Chip>
        </div>
        <Button variant="brand" className="h-11 gap-2.5 rounded-xl pr-4 pl-5 text-sm">
          Generate
          <CreditCost amount={credits.perGeneration} tone="onBrand" />
        </Button>
      </div>
    </div>
  );
}
