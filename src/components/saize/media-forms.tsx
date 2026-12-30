"use client";

import { useState } from "react";
import Image from "next/image";
import { RectangleHorizontalIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDraft } from "@/components/saize/drafts";
import { ModelLabel, PromptField, SettingSelect } from "@/components/saize/settings";
import { ToolForm } from "@/components/saize/tool-form";
import { ReferenceImages } from "@/components/saize/upload-fields";
import { imageAspects, imageSizes, modelName } from "@/lib/generation/request";
import { voices } from "@/lib/voices";

export function ImageForm() {
  const [draft, update] = useDraft("image");
  const [error, setError] = useState<string>();

  return (
    <ToolForm request={{ kind: "image", ...draft }} error={error} onError={setError}>
      <h1 className="display-type text-xl leading-tight">Create image</h1>
      <ReferenceImages paths={draft.references} onChange={(references) => update({ references })} onError={setError} />
      <PromptField
        id="prompt"
        label="Prompt"
        value={draft.prompt}
        onChange={(prompt) => update({ prompt })}
        placeholder={
          draft.references.length > 0
            ? "Say what to make with your images, or what to change in them."
            : "Amber perfume bottle on wet black stone, hard side light."
        }
        rows={5}
      />
      <div className="flex shrink-0 flex-col gap-2">
        <ModelLabel name={modelName("image")} />
        <div className="grid grid-cols-2 gap-2">
          <SettingSelect
            label="Shape"
            options={imageAspects}
            value={draft.aspect}
            onValueChange={(aspect) => update({ aspect })}
            icon={<RectangleHorizontalIcon className="size-3 text-muted-foreground" />}
          />
          <SettingSelect label="Size" options={imageSizes} value={draft.size} onValueChange={(size) => update({ size })} />
        </div>
      </div>
    </ToolForm>
  );
}

const voiceLabels = Object.fromEntries(voices.map(({ name, style }) => [name, `${name} · ${style}`]));

export function SpeechForm() {
  const [draft, update] = useDraft("speech");
  const [error, setError] = useState<string>();

  return (
    <ToolForm request={{ kind: "speech", ...draft }} error={error} onError={setError}>
      <h1 className="display-type text-xl leading-tight">Text to speech</h1>
      <Select items={voiceLabels} value={draft.voice} onValueChange={(voice) => voice && update({ voice })}>
        <SelectTrigger aria-label="Voice" className="h-16! w-full shrink-0 rounded-xl bg-card px-3 dark:bg-card">
          <span className="flex items-center gap-3 text-left">
            <Image src="/images/audio-tool.webp" alt="" width={40} height={40} className="size-10 rounded-lg object-cover" />
            <span className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Voice</span>
              <SelectValue className="text-sm font-semibold" />
            </span>
          </span>
        </SelectTrigger>
        <SelectContent>
          {voices.map(({ name }) => (
            <SelectItem key={name} value={name}>
              {voiceLabels[name]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <PromptField
        id="script"
        label="Script"
        value={draft.prompt}
        onChange={(prompt) => update({ prompt })}
        placeholder="Type what the voice should say, in any language."
        rows={9}
      />
      <div className="flex shrink-0 flex-col gap-2">
        <ModelLabel name={modelName("speech")} />
        <div className="flex flex-col gap-0.5 rounded-xl border bg-card px-3 py-2.5 focus-within:border-muted-foreground">
          <Label htmlFor="delivery" className="text-xs font-normal text-muted-foreground">
            Delivery · Optional
          </Label>
          <Input
            id="delivery"
            value={draft.delivery}
            maxLength={200}
            onChange={(event) => update({ delivery: event.target.value })}
            placeholder="Low and slow, like a late-night radio host"
            className="h-6 rounded-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>
      </div>
    </ToolForm>
  );
}
