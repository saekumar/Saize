"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  ClapperboardIcon,
  DownloadIcon,
  EllipsisIcon,
  PencilIcon,
  PlayIcon,
  RotateCcwIcon,
  StepForwardIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreditCost } from "@/components/saize/credit-cost";
import { reuse, updateDraft } from "@/components/saize/drafts";
import { PromptField, SettingSelect } from "@/components/saize/settings";
import { useGenerate } from "@/components/saize/studio";
import { remove } from "@/components/saize/studio-store";
import { creditCost } from "@/lib/credits/pricing";
import {
  EXTEND_SECONDS,
  EXTENDED_MAX_SECONDS,
  MAX_CLIP_SECONDS,
  mediaOf,
  type RequestOf,
  type SavedGeneration,
} from "@/lib/generation/request";

/** Where the result itself is. Only members of its workspace can open it. */
export function resultUrl({ id }: SavedGeneration) {
  return `/api/generations/${id}`;
}

/** What a player shows: the small copy, which starts sooner, once there is one. Begins just after any black first frame. */
export function videoUrl(generation: SavedGeneration) {
  return `${resultUrl(generation)}${generation.light ? "?light" : ""}#t=0.1`;
}

export function DownloadButton({ generation, compact }: { generation: SavedGeneration; compact?: boolean }) {
  return (
    <Button
      nativeButton={false}
      variant={compact ? "secondary" : "default"}
      size={compact ? "icon-lg" : "lg"}
      className={compact ? undefined : "px-3.5 font-semibold"}
      render={<a href={`${resultUrl(generation)}?download`} download />}
    >
      <DownloadIcon />
      <span className={compact ? "sr-only" : undefined}>Download</span>
    </Button>
  );
}

export function ReuseButton({ generation }: { generation: SavedGeneration }) {
  const router = useRouter();
  if (generation.request.kind === "extend") return null;
  return (
    <Button
      variant="secondary"
      size="lg"
      className="px-3.5 font-semibold"
      onClick={() => {
        const path = reuse(generation);
        if (path) router.push(path);
      }}
    >
      <RotateCcwIcon />
      Reuse
    </Button>
  );
}

/** Takes a finished image to Create video, as its first frame. */
export function AnimateButton({ generation }: { generation: SavedGeneration }) {
  const router = useRouter();
  const { file } = generation;
  if (!file) return null;
  return (
    <Button
      size="lg"
      className="px-3.5 font-semibold"
      onClick={() => {
        updateDraft("video", { inputs: "frames", startFrame: file, endFrame: undefined });
        router.push("/create");
      }}
    >
      <PlayIcon />
      Animate
    </Button>
  );
}

export function MoreMenu({
  generation,
  onError,
}: {
  generation: SavedGeneration;
  onError?: (message: string | undefined) => void;
}) {
  const { userId, orgRole } = useAuth();
  const router = useRouter();
  const { request, file, seconds, id } = generation;

  const asClip = mediaOf(request.kind) === "video" && file && seconds && seconds <= MAX_CLIP_SECONDS;
  const canRemove = generation.userId === userId || orgRole === "org:admin";
  if (!asClip && !canRemove) return null;

  function openAsClip(tool: "edit" | "remix") {
    if (!file || !seconds) return;
    updateDraft(tool, { clip: { path: file, name: "Saize video", seconds, portrait: isPortrait(generation) } });
    router.push(`/create/${tool}`);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="secondary" size="icon-lg" />}>
        <EllipsisIcon />
        <span className="sr-only">More actions</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {asClip && (
          <>
            <DropdownMenuItem onClick={() => openAsClip("edit")}>
              <PencilIcon />
              Edit this video
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openAsClip("remix")}>
              <ClapperboardIcon />
              Remix this video
            </DropdownMenuItem>
          </>
        )}
        {canRemove && (
          <DropdownMenuItem
            variant="destructive"
            onClick={async () => {
              const problem = await remove(id);
              onError?.(problem ?? undefined);
            }}
          >
            <Trash2Icon />
            Remove from library
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function isPortrait({ request }: SavedGeneration) {
  if (request.kind === "video") return request.aspect === "9:16";
  if (request.kind === "edit" || request.kind === "remix") return request.clip.portrait;
  return false;
}

/** Continues a video from where it ends. The result is one longer video. */
export function ExtendButton({ generation }: { generation: SavedGeneration }) {
  const { request, seconds, id, extendable } = generation;
  const room = seconds ? Math.min(EXTEND_SECONDS.max, Math.floor(EXTENDED_MAX_SECONDS - seconds)) : 0;
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [chosen, setChosen] = useState(5);
  const [error, setError] = useState<string>();
  const { generate, starting } = useGenerate();

  if (!extendable || !seconds || room < EXTEND_SECONDS.min || !("resolution" in request)) return null;
  const duration = Math.min(chosen, room);
  const extension: RequestOf<"extend"> = {
    kind: "extend",
    prompt: prompt.trim(),
    sourceId: id,
    duration,
    resolution: request.resolution,
  };
  const options = Array.from({ length: room - EXTEND_SECONDS.min + 1 }, (_, i) => `${EXTEND_SECONDS.min + i} seconds`);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!extension.prompt) return;
    setError(undefined);
    const problem = await generate(extension, seconds);
    if (problem) return setError(problem);
    setPrompt("");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="secondary" size="lg" className="px-3.5 font-semibold" />}>
        <StepForwardIcon />
        Extend
        <CreditCost amount={creditCost(extension, seconds)} />
      </DialogTrigger>
      <DialogContent className="gap-4 rounded-[20px] bg-card p-6 sm:max-w-[460px]">
        <DialogTitle className="display-type text-2xl leading-tight">Extend this video</DialogTitle>
        <DialogDescription className="text-muted-foreground">
          Carries on from the last frame. You get one longer video, and this one stays as it is.
        </DialogDescription>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <PromptField
            id={`extend-${id}`}
            label="What happens next"
            value={prompt}
            onChange={setPrompt}
            placeholder="The camera keeps rising until the whole valley is in view."
          />
          <div className="flex items-center gap-3">
            <SettingSelect
              label="Seconds to add"
              options={options}
              value={`${duration} seconds`}
              onValueChange={(value) => setChosen(Number.parseInt(value))}
              className="w-40"
            />
            <span className="text-xs text-muted-foreground">Up to {EXTENDED_MAX_SECONDS} in total</span>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant="brand"
            disabled={!extension.prompt || starting}
            className="h-[50px] w-full gap-2.5 rounded-xl text-[15px]"
          >
            {starting ? "Starting…" : "Extend"}
            <CreditCost amount={creditCost(extension, seconds)} tone="onBrand" />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
