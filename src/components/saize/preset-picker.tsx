"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowLeftRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PresetCard } from "@/components/saize/preset-card";
import { findPreset, presetCategories, presetImage, presets } from "@/lib/presets";

export type PresetFilter = "All" | (typeof presetCategories)[number];

export function PresetFilters({ value, onChange }: { value: PresetFilter; onChange: (value: PresetFilter) => void }) {
  return (
    <ToggleGroup
      aria-label="Kind of preset"
      value={[value]}
      onValueChange={([next]) => next && onChange(next as PresetFilter)}
      className="flex-wrap"
    >
      {["All", ...presetCategories].map((name) => (
        <ToggleGroupItem
          key={name}
          value={name}
          className="h-[34px] rounded-full! border px-3.5 text-[13px] font-semibold aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
        >
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function filterPresets(filter: PresetFilter) {
  return filter === "All" ? presets : presets.filter((preset) => preset.category === filter);
}

/** The preset at the top of the Create video form, and the dialog to change it. */
export function PresetPicker({
  presetId,
  onChange,
}: {
  presetId?: string;
  onChange: (presetId: string | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<PresetFilter>("All");
  const preset = findPreset(presetId);

  function pick(id: string | undefined) {
    onChange(id);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="relative h-28 shrink-0 overflow-hidden rounded-[14px] border bg-card">
        {preset && (
          <>
            <Image src={presetImage(preset.id)} alt="" fill sizes="308px" className="object-cover" />
            <span className="absolute inset-0 bg-linear-to-b from-black/10 to-black/75" aria-hidden />
          </>
        )}
        <DialogTrigger
          render={
            <Button
              size="sm"
              className="absolute top-3 right-3 h-[26px] gap-1.5 rounded-[7px] bg-black/60 px-2.5 text-xs font-semibold text-foreground hover:bg-black/80"
            />
          }
        >
          <ArrowLeftRightIcon className="size-3" />
          {preset ? "Change" : "Choose"}
        </DialogTrigger>
        <span className="absolute inset-x-3 bottom-3 flex flex-col gap-0.5">
          <span className="display-type text-xl leading-tight">{preset?.name ?? "No preset"}</span>
          <span className="text-xs text-foreground/80">
            {preset ? `${preset.category} · ${preset.description}` : "Your prompt decides the camera"}
          </span>
        </span>
      </div>

      <DialogContent className="flex max-h-[calc(100dvh-4rem)] flex-col gap-4 rounded-[20px] bg-card p-6 sm:max-w-[860px]">
        <DialogTitle className="display-type text-2xl leading-tight">Choose a preset</DialogTitle>
        <DialogDescription className="sr-only">Sets how the camera moves, or how the film looks.</DialogDescription>
        <PresetFilters value={filter} onChange={setFilter} />
        <div className="-m-1 grid min-h-0 grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3">
          {filterPresets(filter).map((option) => (
            <PresetCard
              key={option.id}
              preset={option}
              selected={option.id === presetId}
              onPick={() => pick(option.id)}
              className="aspect-[262/160]"
            />
          ))}
        </div>
        <Button
          variant="ghost"
          onClick={() => pick(undefined)}
          className="-ml-2.5 self-start text-sm font-semibold"
        >
          Shoot without a preset
        </Button>
      </DialogContent>
    </Dialog>
  );
}
