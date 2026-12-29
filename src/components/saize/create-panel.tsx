"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, useClerk } from "@clerk/nextjs";
import {
  ArrowLeftRightIcon,
  ClockIcon,
  PlusIcon,
  RectangleHorizontalIcon,
  SparklesIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { CreditCost } from "@/components/saize/credit-cost";
import { Frame, FrameTag } from "@/components/saize/frame";
import { useDraft } from "@/components/saize/draft-store";
import { useGenerations } from "@/components/saize/generations";
import { PresetPickerDialog } from "@/components/saize/preset-picker-dialog";
import { SettingSelect } from "@/components/saize/settings";
import { credits, presets, selectedPresetId } from "@/lib/mock-data";
import { durations, MAX_FRAME_CHARS, resolutions, type StartVideoRequest } from "@/lib/video/request";

const preset = presets.find((p) => p.id === selectedPresetId)!;
const MAX_FRAME_BYTES = 10 * 1024 * 1024;

/**
 * Left-hand settings column of the Create workspace. Starts real renders on
 * the server's video backend (see src/lib/video/model.ts), named by modelLabel.
 */
export function CreatePanel({
  modelLabel,
  supportsAudio,
  aspects,
}: {
  modelLabel: string;
  supportsAudio: boolean;
  aspects: readonly StartVideoRequest["aspect"][];
}) {
  const { generate, starting } = useGenerations();
  const { isLoaded, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const router = useRouter();
  const pathname = usePathname();

  const [{ prompt, duration, aspect, resolution, sound, startFrame, endFrame }, updateDraft] = useDraft();
  const [error, setError] = useState<string>();

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isSignedIn) {
      // A dialog, so the prompt and settings are still here afterwards.
      openSignIn({ fallbackRedirectUrl: pathname, signUpFallbackRedirectUrl: pathname });
      return;
    }
    setError(undefined);
    if (pathname !== "/create") router.push("/create");

    const failure = await generate(
      {
        prompt,
        presetId: preset.id,
        duration,
        aspect,
        resolution,
        sound: supportsAudio && sound,
        startFrame,
        endFrame,
      },
      { modelName: modelLabel.split(" · ")[0], presetName: preset.name },
    );
    if (failure) setError(failure);
  }

  return (
    <aside
      aria-label="Video settings"
      className="relative flex w-[340px] shrink-0 flex-col gap-4 overflow-y-auto border-r p-4"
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

      <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-4">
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
            <span className="text-xs text-foreground/75">Camera preset · {preset.description}</span>
          </div>
        </Frame>

        {/* Start / end frames */}
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <FrameSlot label="Start frame" image={startFrame} onChange={(startFrame) => updateDraft({ startFrame })} onError={setError} />
          <FrameSlot label="End frame" image={endFrame} onChange={(endFrame) => updateDraft({ endFrame })} onError={setError} />
        </div>

        {/* Prompt */}
        <div className="flex shrink-0 flex-col gap-3 rounded-xl border bg-card p-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prompt" className="eyebrow">
              Prompt
            </Label>
            <Textarea
              id="prompt"
              value={prompt}
              onChange={(e) => updateDraft({ prompt: e.target.value })}
              maxLength={2000}
              placeholder="Describe the shot: subject, action, light."
              className="min-h-[60px] resize-none border-0 bg-transparent p-0 text-sm leading-5 shadow-none focus-visible:ring-0 dark:bg-transparent"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Toggle
              defaultPressed
              disabled
              size="sm"
              title="Prompt enhancement is not wired up yet"
              className="h-7 gap-1.5 rounded-lg bg-secondary px-2 text-xs aria-pressed:bg-secondary"
            >
              <SparklesIcon className="size-3" />
              Enhance
            </Toggle>
            <Toggle
              pressed={supportsAudio && sound}
              onPressedChange={(sound) => updateDraft({ sound })}
              disabled={!supportsAudio}
              title={supportsAudio ? undefined : "This model renders silent video"}
              size="sm"
              className="h-7 gap-1.5 rounded-lg bg-secondary px-2 text-xs aria-pressed:bg-secondary"
            >
              <Volume2Icon className="size-3" />
              Sound
              <span className="font-semibold text-brand group-aria-[pressed=false]/toggle:text-muted-foreground">
                {supportsAudio && sound ? "On" : "Off"}
              </span>
            </Toggle>
          </div>
        </div>

        {/* Model + format */}
        <div className="flex shrink-0 flex-col gap-2">
          <div className="flex h-12 items-center gap-2 rounded-xl border bg-card px-3">
            <span className="size-2.5 rounded-[3px] bg-brand" aria-hidden />
            <span className="flex flex-col gap-px">
              <span className="text-[11px] text-muted-foreground">Model</span>
              <span className="text-[13px] font-semibold">{modelLabel}</span>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <SettingSelect
              label="Duration"
              options={durations.map((d) => `${d}s`)}
              value={`${duration}s`}
              onValueChange={(v) => updateDraft({ duration: Number.parseInt(v) as StartVideoRequest["duration"] })}
              icon={<ClockIcon className="size-3 text-muted-foreground" />}
            />
            <SettingSelect
              label="Aspect ratio"
              options={aspects}
              value={aspect}
              onValueChange={(v) => updateDraft({ aspect: v as StartVideoRequest["aspect"] })}
              icon={<RectangleHorizontalIcon className="size-3 text-muted-foreground" />}
            />
            <SettingSelect
              label="Resolution"
              options={resolutions}
              value={resolution}
              onValueChange={(v) => updateDraft({ resolution: v as StartVideoRequest["resolution"] })}
            />
          </div>
          {startFrame && (
            <p className="text-[11px] text-muted-foreground">Aspect ratio follows the start frame.</p>
          )}
        </div>

        {/* Generate, pinned to the bottom of the column */}
        <div className="mt-auto flex flex-col gap-2 pt-4">
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant="brand"
            disabled={!isLoaded || starting || prompt.trim().length === 0}
            className="h-[50px] w-full gap-2.5 rounded-xl text-[15px]"
          >
            {isLoaded && !isSignedIn ? (
              "Sign in to generate"
            ) : (
              <>
                {starting ? "Starting…" : "Generate"}
                <CreditCost amount={credits.perGeneration} tone="onBrand" />
              </>
            )}
          </Button>
          {isSignedIn && (
            <p className="text-center text-xs text-muted-foreground">
              {credits.balance.toLocaleString("en-US")} credits left
            </p>
          )}
        </div>
      </form>
    </aside>
  );
}

/** Re-encodes an image so it fits the render task's input limit. Video output is 1080p at most. */
async function shrinkFrame(file: File) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  for (const [longestSide, quality] of [[1920, 0.9], [1920, 0.75], [1280, 0.8], [1280, 0.6]]) {
    const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= MAX_FRAME_CHARS) return dataUrl;
  }
  throw new Error("Image is too detailed to shrink.");
}

/** Upload slot for an optional start or end frame, shown as a thumbnail once picked. */
function FrameSlot({
  label,
  image,
  onChange,
  onError,
}: {
  label: string;
  image?: string;
  onChange: (dataUrl: string | undefined) => void;
  onError: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FRAME_BYTES) {
      onError(`${label} must be under 10 MB.`);
      return;
    }
    try {
      onChange(await shrinkFrame(file));
    } catch {
      onError(`${label} could not be read. Try a different image.`);
    }
  }

  if (image) {
    return (
      <div
        className="relative flex h-[116px] items-end overflow-hidden rounded-xl bg-cover bg-center p-2"
        style={{ backgroundImage: `url(${image})` }}
      >
        <FrameTag>{label}</FrameTag>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/65 text-foreground hover:bg-black/80"
        >
          <XIcon className="size-3" aria-hidden />
          <span className="sr-only">Remove {label.toLowerCase()}</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex h-[116px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#3a3a40] transition-colors hover:border-muted-foreground"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-secondary">
          <PlusIcon className="size-3.5" aria-hidden />
        </span>
        <span className="flex flex-col items-center">
          <span className="text-xs font-semibold">{label}</span>
          <span className="text-[11px] text-muted-foreground">Optional</span>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Upload ${label.toLowerCase()}`}
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </>
  );
}
