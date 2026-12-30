"use client";

import { useState } from "react";
import Image from "next/image";
import { ClockIcon, RectangleHorizontalIcon, SparklesIcon, Volume2Icon } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { clipRequest, useDraft, videoRequest } from "@/components/saize/drafts";
import { PresetPicker } from "@/components/saize/preset-picker";
import { ModelLabel, PromptField, Segmented, SettingSelect } from "@/components/saize/settings";
import { ToolForm } from "@/components/saize/tool-form";
import { ClipField, FrameSlot, ReferenceImages } from "@/components/saize/upload-fields";
import {
  aspects,
  editResolutions,
  modelName,
  resolutions,
  TWO_FRAME_MAX_SECONDS,
  VIDEO_SECONDS,
} from "@/lib/generation/request";
import { cn } from "@/lib/utils";

const icon = "size-3 text-muted-foreground";

function SwitchChip({
  icon: Icon,
  label,
  on,
  onChange,
}: {
  icon: typeof SparklesIcon;
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Toggle
      pressed={on}
      onPressedChange={onChange}
      size="sm"
      className="h-7 gap-1.5 rounded-lg bg-secondary px-2 text-xs font-semibold aria-pressed:bg-secondary"
    >
      <Icon className="size-3" />
      {label}
      <span className={on ? "text-brand" : "text-muted-foreground"}>{on ? "On" : "Off"}</span>
    </Toggle>
  );
}

export function VideoForm() {
  const [draft, update] = useDraft("video");
  const [error, setError] = useState<string>();
  const { duration, aspect, resolution, inputs, startFrame, endFrame, references } = draft;

  const longest = inputs === "frames" && startFrame && endFrame ? TWO_FRAME_MAX_SECONDS : VIDEO_SECONDS.max;
  const seconds = Math.min(duration, longest);
  const durations = Array.from({ length: longest - VIDEO_SECONDS.min + 1 }, (_, i) => `${VIDEO_SECONDS.min + i}s`);

  return (
    <ToolForm request={videoRequest({ ...draft, duration: seconds })} error={error} onError={setError}>
      <PresetPicker presetId={draft.presetId} onChange={(presetId) => update({ presetId })} />

      <div className="flex shrink-0 flex-col gap-2">
        <Segmented
          label="What to start from"
          options={[
            { value: "frames", label: "Start and end frame" },
            { value: "references", label: "References" },
          ]}
          value={inputs}
          onValueChange={(inputs) => update({ inputs })}
          className="w-full"
        />
        {inputs === "frames" ? (
          <div className="grid grid-cols-2 gap-2">
            <FrameSlot label="Start frame" path={startFrame} onChange={(startFrame) => update({ startFrame })} onError={setError} />
            <FrameSlot label="End frame" path={endFrame} onChange={(endFrame) => update({ endFrame })} onError={setError} />
          </div>
        ) : (
          <ReferenceImages paths={references} onChange={(references) => update({ references })} onError={setError} heading={false} />
        )}
      </div>

      <PromptField
        id="prompt"
        label="Prompt"
        value={draft.prompt}
        onChange={(prompt) => update({ prompt })}
        placeholder="Describe the shot: subject, action, light."
        rows={3}
      >
        <div className="flex items-center gap-1.5">
          <SwitchChip icon={SparklesIcon} label="Enhance" on={draft.enhance} onChange={(enhance) => update({ enhance })} />
          <SwitchChip icon={Volume2Icon} label="Sound" on={draft.sound} onChange={(sound) => update({ sound })} />
        </div>
      </PromptField>

      <div className="flex shrink-0 flex-col gap-2">
        <ModelLabel name={modelName("video")} />
        <div className="grid grid-cols-3 gap-2">
          <SettingSelect
            label="Duration"
            options={durations}
            value={`${seconds}s`}
            onValueChange={(value) => update({ duration: Number.parseInt(value) })}
            icon={<ClockIcon className={icon} />}
          />
          <SettingSelect
            label="Shape"
            options={aspects}
            value={aspect}
            onValueChange={(aspect) => update({ aspect })}
            icon={<RectangleHorizontalIcon className={cn(icon, aspect === "9:16" && "rotate-90")} />}
          />
          <SettingSelect
            label="Resolution"
            options={resolutions}
            value={resolution}
            onValueChange={(resolution) => update({ resolution })}
          />
        </div>
        {inputs === "frames" && startFrame && (
          <p className="text-xs text-muted-foreground">The video takes the shape of your start frame.</p>
        )}
      </div>
    </ToolForm>
  );
}

export function EditForm() {
  const [draft, update] = useDraft("edit");
  const [error, setError] = useState<string>();

  return (
    <ToolForm request={clipRequest("edit", draft)} missing="Add a clip and say what should change." error={error} onError={setError}>
      <ClipField clip={draft.clip} onChange={(clip) => update({ clip })} onError={setError} />
      <ReferenceImages paths={draft.references} onChange={(references) => update({ references })} onError={setError} />
      <PromptField
        id="change"
        label="What should change"
        value={draft.prompt}
        onChange={(prompt) => update({ prompt })}
        placeholder="Turn the field to deep winter with falling snow."
        rows={5}
      />
      <div className="flex shrink-0 flex-col gap-2">
        <ModelLabel name={modelName("edit")} />
        <SettingSelect
          label="Resolution"
          options={editResolutions}
          value={draft.resolution}
          onValueChange={(resolution) => update({ resolution })}
        />
      </div>
    </ToolForm>
  );
}

const modes = [
  { value: "motion", label: "Motion transfer", image: "/images/remix-motion.webp" },
  { value: "swap", label: "Element swap", image: "/images/remix-source.webp" },
] as const;

export function RemixForm() {
  const [draft, update] = useDraft("remix");
  const [error, setError] = useState<string>();
  const motion = draft.mode === "motion";

  return (
    <ToolForm
      request={clipRequest("remix", draft)}
      missing={motion ? "Add a clip and describe the new scene." : "Add a clip and say what to swap."}
      error={error}
      onError={setError}
    >
      <div className="flex shrink-0 flex-col gap-2">
        <div role="radiogroup" aria-label="Kind of remix" className="grid grid-cols-2 gap-2">
          {modes.map(({ value, label, image }) => (
            <label
              key={value}
              className="relative block h-[104px] cursor-pointer overflow-hidden rounded-xl ring-brand has-checked:ring-2 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                name="mode"
                checked={draft.mode === value}
                onChange={() => update({ mode: value })}
                className="sr-only"
              />
              <Image src={image} alt="" fill sizes="150px" className="object-cover" />
              <span className="absolute inset-0 bg-linear-to-b from-transparent from-40% to-black/75" aria-hidden />
              <span className="absolute bottom-2 left-2.5 text-[13px] font-semibold">{label}</span>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {motion
            ? "Keeps every move and the camera, with new people and a new place."
            : "Replaces one thing in your clip and keeps the rest."}
        </p>
      </div>
      <ClipField clip={draft.clip} onChange={(clip) => update({ clip })} onError={setError} />
      <ReferenceImages paths={draft.references} onChange={(references) => update({ references })} onError={setError} />
      <PromptField
        id="remix-prompt"
        label={motion ? "Who and where" : "What to swap"}
        value={draft.prompt}
        onChange={(prompt) => update({ prompt })}
        placeholder={motion ? "An astronaut jumping on the surface of the moon." : "Swap the hydrant for a stack of old televisions."}
        rows={3}
      />
      <SettingSelect
        label="Resolution"
        options={editResolutions}
        value={draft.resolution}
        onValueChange={(resolution) => update({ resolution })}
        className="shrink-0"
      />
    </ToolForm>
  );
}
