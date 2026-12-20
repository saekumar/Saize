import {
  ArrowLeftRightIcon,
  ClockIcon,
  PlusIcon,
  RectangleHorizontalIcon,
  SparklesIcon,
  Volume2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { CreditCost } from "@/components/saize/credit-cost";
import { Frame, FrameTag } from "@/components/saize/frame";
import { PresetPickerDialog } from "@/components/saize/preset-picker-dialog";
import { SettingSelect } from "@/components/saize/settings";
import {
  aspects,
  credits,
  durations,
  models,
  presets,
  resolutions,
  selectedPresetId,
} from "@/lib/mock-data";

const preset = presets.find((p) => p.id === selectedPresetId)!;

/** Left-hand settings column of the Create workspace. */
export function CreatePanel() {
  return (
    <aside
      aria-label="Video settings"
      className="flex w-[340px] shrink-0 flex-col gap-4 overflow-y-auto border-r p-4"
    >
      <Tabs defaultValue="create">
        <TabsList variant="line" className="h-auto w-full justify-start gap-[18px] rounded-none border-b p-0">
          {[
            ["create", "Create video"],
            ["restyle", "Restyle video"],
            ["motion", "Motion copy"],
          ].map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-auto flex-none rounded-none px-0 pb-2.5 text-[13px] data-active:font-semibold group-data-horizontal/tabs:after:bottom-[-1px]"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Selected preset */}
      <Frame
        swatch={preset.swatch}
        className="flex h-28 shrink-0 flex-col justify-between rounded-[14px] p-3"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-30% to-black/75" aria-hidden />
        <div className="relative flex justify-end">
          <PresetPickerDialog
            trigger={
              <Button
                size="sm"
                className="h-[26px] gap-1.5 rounded-[7px] bg-black/60 px-2.5 text-xs font-semibold text-foreground backdrop-blur-sm hover:bg-black/75"
              >
                <ArrowLeftRightIcon className="size-3" />
                Change
              </Button>
            }
          />
        </div>
        <div className="relative flex flex-col gap-0.5">
          <span className="display-type text-xl">{preset.name}</span>
          <span className="text-xs text-foreground/75">Camera preset · Reel 2</span>
        </div>
      </Frame>

      {/* Start / end frames */}
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Frame swatch="lamp" className="flex h-[116px] items-end p-2">
          <FrameTag>Start frame</FrameTag>
        </Frame>
        <button
          type="button"
          className="flex h-[116px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#3a3a40] transition-colors hover:border-muted-foreground"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-secondary">
            <PlusIcon className="size-3.5" aria-hidden />
          </span>
          <span className="flex flex-col items-center">
            <span className="text-xs font-semibold">End frame</span>
            <span className="text-[11px] text-muted-foreground">Optional</span>
          </span>
        </button>
      </div>

      {/* Prompt */}
      <div className="flex shrink-0 flex-col gap-3 rounded-xl border bg-card p-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prompt" className="eyebrow">
            Prompt
          </Label>
          <Textarea
            id="prompt"
            defaultValue="The keeper climbs the last stairs as the lamp ignites, dust drifting through warm light."
            className="min-h-[60px] resize-none border-0 bg-transparent p-0 text-sm leading-5 shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Toggle
            defaultPressed
            size="sm"
            className="h-7 gap-1.5 rounded-lg bg-secondary px-2 text-xs aria-pressed:bg-secondary"
          >
            <SparklesIcon className="size-3" />
            Enhance
            <span className="font-semibold text-brand group-aria-[pressed=false]/toggle:text-muted-foreground">
              On
            </span>
          </Toggle>
          <Toggle
            defaultPressed
            size="sm"
            className="h-7 gap-1.5 rounded-lg bg-secondary px-2 text-xs aria-pressed:bg-secondary"
          >
            <Volume2Icon className="size-3" />
            Sound
          </Toggle>
        </div>
      </div>

      {/* Model + format */}
      <div className="flex shrink-0 flex-col gap-2">
        <Select defaultValue="reel-2" items={models.map((m) => ({ value: m.id, label: `${m.name} · ${m.tagline}` }))}>
          <SelectTrigger
            aria-label="Model"
            className="h-12 w-full rounded-xl bg-card px-3 dark:bg-card"
          >
            <span className="size-2.5 rounded-[3px] bg-brand" aria-hidden />
            <span className="flex flex-1 flex-col items-start gap-px">
              <span className="text-[11px] text-muted-foreground">Model</span>
              <SelectValue className="text-[13px] font-semibold" />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {models.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name} · {m.tagline}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <div className="grid grid-cols-3 gap-2">
          <SettingSelect
            label="Duration"
            options={durations}
            defaultValue="5s"
            icon={<ClockIcon className="size-3 text-muted-foreground" />}
          />
          <SettingSelect
            label="Aspect ratio"
            options={aspects}
            defaultValue="16:9"
            icon={<RectangleHorizontalIcon className="size-3 text-muted-foreground" />}
          />
          <SettingSelect label="Resolution" options={resolutions} defaultValue="1080p" />
        </div>
      </div>

      {/* Generate, pinned to the bottom of the column */}
      <div className="mt-auto flex flex-col gap-2 pt-4">
        <Button variant="brand" className="h-[50px] w-full gap-2.5 rounded-xl text-[15px]">
          Generate
          <CreditCost amount={credits.perGeneration} tone="onBrand" />
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          About 40 seconds · {credits.balance.toLocaleString("en-US")} credits left
        </p>
      </div>
    </aside>
  );
}

