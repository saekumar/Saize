import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PresetBrowser } from "@/components/saize/preset-browser";
import { presets, selectedPresetId } from "@/lib/mock-data";

const selected = presets.find((p) => p.id === selectedPresetId)!;

/** Opens the preset browser in a dialog from any trigger element. */
export function PresetPickerDialog({ trigger }: { trigger: React.ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent
        showCloseButton={false}
        className="flex h-[min(740px,calc(100dvh-4rem))] w-[1120px] max-w-[calc(100%-4rem)] flex-col gap-0 overflow-hidden rounded-[20px] bg-card p-0 shadow-[0_40px_100px_rgba(0,0,0,0.6)] ring-border sm:max-w-[calc(100%-4rem)]"
      >
        <DialogTitle className="sr-only">Choose a preset</DialogTitle>
        <DialogDescription className="sr-only">
          Pick a camera move or look to apply to your start frame.
        </DialogDescription>

        <PresetBrowser
          toolbarEnd={
            <DialogClose
              render={<Button variant="secondary" size="icon-lg" className="size-10 rounded-[10px]" />}
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </DialogClose>
          }
        />

        <footer className="ml-[220px] flex h-[72px] shrink-0 items-center justify-between border-t border-l pr-4 pl-6">
          <p className="text-[13px] text-muted-foreground">
            Selected: <span className="font-semibold text-foreground">{selected.name}</span> · best
            with a clear subject
          </p>
          <div className="flex gap-2">
            <DialogClose render={<Button variant="secondary" className="h-11 rounded-[10px] px-[18px] text-sm font-semibold" />}>
              Cancel
            </DialogClose>
            <DialogClose render={<Button className="h-11 rounded-[10px] px-[18px] text-sm font-bold" />}>
              Use preset
            </DialogClose>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
