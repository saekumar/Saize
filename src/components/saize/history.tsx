"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, LayoutGridIcon, ListIcon, PauseIcon, PlayIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDay, formatSeconds, formatTime } from "@/components/saize/format";
import {
  AnimateButton,
  DownloadButton,
  ExtendButton,
  isPortrait,
  MoreMenu,
  resultUrl,
  ReuseButton,
} from "@/components/saize/generation-actions";
import { InProgress, isLive, LiveProgress, RemixSteps } from "@/components/saize/live-progress";
import { Segmented } from "@/components/saize/settings";
import { useGenerations } from "@/components/saize/studio";
import { kindLabel, mediaOf, type SavedGeneration } from "@/lib/generation/request";
import { findPreset } from "@/lib/presets";
import { cn } from "@/lib/utils";

const PAGE = 24;

/** Shows the newest results first and the rest on request, so a long history doesn't load at once. */
export function usePaged<T>(items: T[]) {
  const [count, setCount] = useState(PAGE);
  const more =
    items.length > count ? (
      <Button variant="secondary" size="lg" className="self-center px-4" onClick={() => setCount(count + PAGE)}>
        Show more
      </Button>
    ) : null;
  return [items.slice(0, count), more] as const;
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-24 text-center">
      <h2 className="display-type text-2xl">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-24 text-center text-sm text-muted-foreground">
      Loading your library…
    </p>
  );
}

export function tagsOf(generation: SavedGeneration) {
  const { request, seconds, modelName } = generation;
  const tags = [modelName];
  if (request.kind === "video") tags.push(findPreset(request.presetId)?.name ?? "No preset");
  else if (request.kind !== "image" && request.kind !== "speech") tags.push(kindLabel(request));
  if (mediaOf(request.kind) === "video") {
    const length = seconds ?? ("duration" in request && request.kind === "video" ? request.duration : undefined);
    if (length) tags.push(`${Math.round(length)}s`);
  }
  if (request.kind === "video") tags.push(`${request.aspect} · ${request.resolution}`);
  else if ("resolution" in request) tags.push(request.resolution);
  return tags;
}

export function Problem({ generation, className }: { generation: SavedGeneration; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border bg-card p-4 text-center", className)}>
      <TriangleAlertIcon className="size-5 text-destructive" aria-hidden />
      <p className="max-w-sm text-[13px] text-muted-foreground">{generation.error}</p>
    </div>
  );
}

function VideoRow({ generation }: { generation: SavedGeneration }) {
  const [problem, setProblem] = useState<string>();
  const live = isLive(generation);
  const portrait = isPortrait(generation);
  const frame = cn("w-full", portrait ? "aspect-[9/16] max-w-[320px]" : "aspect-video max-w-[680px]");

  return (
    <article className="flex flex-col gap-5 xl:flex-row">
      <div className="min-w-0 flex-1 xl:max-w-[680px]">
        {live ? (
          <LiveProgress generation={generation} className={frame} />
        ) : generation.error ? (
          <Problem generation={generation} className={frame} />
        ) : (
          <video
            src={`${resultUrl(generation)}#t=0.1`}
            controls
            playsInline
            preload="metadata"
            aria-label={generation.request.prompt}
            className={cn("rounded-xl bg-black object-contain", frame)}
          />
        )}
      </div>
      <div className="flex w-full flex-col gap-4 xl:w-[300px] xl:shrink-0">
        {!live && (
          <span className="eyebrow">
            {formatDay(generation.startedAt)} · {formatTime(generation.startedAt)} · {generation.userName}
          </span>
        )}
        {live && generation.request.kind !== "remix" && <InProgress generation={generation} />}
        <p className="line-clamp-6 text-[15px] leading-6 break-words">{generation.request.prompt}</p>
        <ul className="flex flex-wrap gap-1.5">
          {tagsOf(generation).map((tag) => (
            <li key={tag} className="rounded-md bg-secondary px-2 py-1 text-xs text-muted-foreground">
              {tag}
            </li>
          ))}
        </ul>
        {live && generation.request.kind === "remix" && <RemixSteps generation={generation} />}
        {generation.warnings.map((warning) => (
          <p key={warning} className="text-xs text-muted-foreground">
            {warning}
          </p>
        ))}
        {!live && (
          <div className="flex flex-wrap gap-2">
            {generation.completed && <DownloadButton generation={generation} />}
            <ReuseButton generation={generation} />
            {generation.completed && <ExtendButton generation={generation} />}
            <MoreMenu generation={generation} onError={setProblem} />
          </div>
        )}
        {problem && (
          <p role="alert" className="text-xs text-destructive">
            {problem}
          </p>
        )}
      </div>
    </article>
  );
}

/** A result in a grid: its picture, with what it is underneath. */
export function GenerationCard({ generation }: { generation: SavedGeneration }) {
  const { request, seconds, userName } = generation;
  const media = mediaOf(request.kind);
  const frame = "aspect-video w-full";
  const detail = [kindLabel(request), seconds && formatSeconds(seconds), userName].filter(Boolean).join(" · ");

  return (
    <article className="flex min-w-0 flex-col gap-2.5">
      {isLive(generation) ? (
        <LiveProgress generation={generation} className={frame} />
      ) : generation.error ? (
        <Problem generation={generation} className={frame} />
      ) : media === "video" ? (
        <video
          src={`${resultUrl(generation)}#t=0.1`}
          controls
          playsInline
          preload="metadata"
          aria-label={request.prompt}
          className={cn("rounded-xl bg-black object-contain", frame)}
        />
      ) : media === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- private file behind our own route
        <img src={resultUrl(generation)} alt={request.prompt} loading="lazy" className={cn("rounded-xl bg-card object-cover", frame)} />
      ) : (
        <div className={cn("relative overflow-hidden rounded-xl", frame)}>
          <Image src="/images/audio-tool.webp" alt="" fill sizes="33vw" className="object-cover" />
          <audio src={resultUrl(generation)} controls preload="none" className="absolute inset-x-3 bottom-3 w-[calc(100%-24px)]" />
        </div>
      )}
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-sm font-semibold">{request.prompt}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
        {!isLive(generation) && (
          <div className="flex gap-1.5">
            {generation.completed && <DownloadButton generation={generation} compact />}
            <MoreMenu generation={generation} />
          </div>
        )}
      </div>
    </article>
  );
}

const steps = [
  {
    title: "Set the scene",
    body: "Add a start frame, an end frame or reference images. Or skip them and describe the shot.",
    image: "/images/image-tool.webp",
  },
  {
    title: "Choose a camera preset",
    body: "It decides how the camera travels, or how the film looks. You can also leave it to your prompt.",
    image: "/images/slow-orbit.webp",
  },
  {
    title: "Generate and refine",
    body: "A video takes a few minutes, even if you close the page. Then extend it, edit it or remix it.",
    image: "/images/remix-motion.webp",
  },
];

function HowItWorks() {
  return (
    <div className="flex max-w-[960px] flex-col gap-8 pt-2">
      <h1 className="display-type text-[32px] leading-none">Make a video in three steps</h1>
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex flex-col gap-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
              <Image src={step.image} alt="" fill sizes="310px" className="object-cover" />
              <span className="absolute inset-0 bg-linear-to-b from-transparent from-50% to-black/70" aria-hidden />
              <span className="display-type absolute bottom-3 left-3 text-[40px] leading-none">{index + 1}</span>
            </div>
            <h2 className="text-base font-semibold">{step.title}</h2>
            <p className="text-sm leading-[21px] text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

const headerButton = "h-9 rounded-lg px-3.5 text-[13px] font-semibold";

/** Next to the video forms: everything the workspace made, or how it works. */
export function VideoHistory() {
  const generations = useGenerations("video");
  const [help, setHelp] = useState(false);
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [shown, more] = usePaged(generations ?? []);

  return (
    <section aria-label="Your videos" className="flex min-w-0 flex-1 flex-col gap-4 px-6 pt-4 lg:min-h-0">
      <header className="flex shrink-0 items-center justify-between gap-4">
        <div className="flex gap-1">
          <Button variant={help ? "ghost" : "secondary"} aria-pressed={!help} onClick={() => setHelp(false)} className={headerButton}>
            History
          </Button>
          <Button variant={help ? "secondary" : "ghost"} aria-pressed={help} onClick={() => setHelp(true)} className={headerButton}>
            How it works
          </Button>
        </div>
        {!help && (
          <Segmented
            label="Layout"
            options={[
              { value: "list", label: <><ListIcon className="size-3.5" />List</> },
              { value: "grid", label: <><LayoutGridIcon className="size-3.5" />Grid</> },
            ]}
            value={layout}
            onValueChange={setLayout}
          />
        )}
      </header>
      <div className="relative -mx-6 flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-6 pb-8">
        {help ? (
          <HowItWorks />
        ) : generations === null ? (
          <Loading />
        ) : generations.length === 0 ? (
          <Empty title="Your videos land here">Describe a shot on the left and press Generate. Everyone in your workspace sees the result.</Empty>
        ) : layout === "list" ? (
          shown.map((generation) => <VideoRow key={generation.id} generation={generation} />)
        ) : (
          <div className="grid gap-x-4 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((generation) => (
              <GenerationCard key={generation.id} generation={generation} />
            ))}
          </div>
        )}
        {!help && more}
      </div>
    </section>
  );
}

function ImageTile({ generation }: { generation: SavedGeneration }) {
  const frame = "aspect-[4/3] w-full";
  if (isLive(generation)) return <LiveProgress generation={generation} className={frame} />;

  return (
    <article className={cn("group relative overflow-hidden rounded-xl bg-card", frame)}>
      {generation.error ? (
        <Problem generation={generation} className="size-full" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- private file behind our own route
        <img src={resultUrl(generation)} alt={generation.request.prompt} loading="lazy" className="size-full object-contain" />
      )}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-linear-to-t from-black/85 to-transparent p-3 pt-12 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-aria-expanded:opacity-100 pointer-coarse:opacity-100">
        <p className="line-clamp-2 text-[13px]">{generation.request.prompt}</p>
        <div className="flex flex-wrap gap-2">
          {generation.completed && (
            <>
              <AnimateButton generation={generation} />
              <DownloadButton generation={generation} compact />
            </>
          )}
          <ReuseButton generation={generation} />
          <MoreMenu generation={generation} />
        </div>
      </div>
    </article>
  );
}

export function ImageHistory() {
  const generations = useGenerations("image");
  const [shown, more] = usePaged(generations ?? []);

  return (
    <PlainHistory label="Your images">
      {generations === null ? (
        <Loading />
      ) : generations.length === 0 ? (
        <Empty title="Your images land here">Describe a picture, or add reference images and say what to change.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((generation) => (
            <ImageTile key={generation.id} generation={generation} />
          ))}
        </div>
      )}
      {more}
    </PlainHistory>
  );
}

function PlainHistory({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section aria-label={label} className="flex min-w-0 flex-1 flex-col gap-4 px-6 pt-4 lg:min-h-0">
      <h2 className="flex h-9 shrink-0 items-center self-start rounded-lg bg-secondary px-3.5 text-[13px] font-semibold">History</h2>
      <div className="relative -mx-6 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-8">{children}</div>
    </section>
  );
}

function SpeechRow({ generation }: { generation: SavedGeneration }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [length, setLength] = useState<number>();
  const { request, userName, startedAt } = generation;
  const voice = request.kind === "speech" ? request.voice : "";
  const detail = [voice, length && formatSeconds(length), `${formatDay(startedAt)} ${formatTime(startedAt)}`, userName]
    .filter(Boolean)
    .join(" · ");

  if (isLive(generation)) return <LiveProgress generation={generation} className="py-8" />;

  return (
    <article className="flex items-center gap-4 rounded-xl border bg-card p-4">
      {generation.completed ? (
        <Button
          onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
          className="size-12 shrink-0 rounded-full"
        >
          {playing ? <PauseIcon className="size-4 fill-current" /> : <PlayIcon className="size-4 fill-current" />}
          <span className="sr-only">{playing ? "Pause" : "Play"}</span>
        </Button>
      ) : (
        <TriangleAlertIcon className="mx-3.5 size-5 shrink-0 text-destructive" aria-hidden />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="line-clamp-2 text-sm">{request.prompt}</p>
        {generation.completed ? (
          <>
            <audio
              ref={audio}
              src={resultUrl(generation)}
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setProgress(0)}
              onLoadedMetadata={({ currentTarget: { duration } }) => Number.isFinite(duration) && setLength(duration)}
              onTimeUpdate={({ currentTarget: { currentTime, duration } }) =>
                duration > 0 && setProgress((currentTime / duration) * 100)
              }
            />
            <input
              type="range"
              aria-label="Position"
              min={0}
              max={100}
              step={0.1}
              value={progress}
              onChange={(event) => {
                const player = audio.current;
                if (player && Number.isFinite(player.duration)) {
                  player.currentTime = (Number(event.target.value) / 100) * player.duration;
                }
              }}
              className="h-1 w-full accent-brand"
            />
          </>
        ) : (
          <p className="text-xs text-destructive">{generation.error}</p>
        )}
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {generation.completed && <DownloadButton generation={generation} compact />}
        <ReuseButton generation={generation} />
        <MoreMenu generation={generation} />
      </div>
    </article>
  );
}

export function SpeechHistory() {
  const generations = useGenerations("audio");
  const [shown, more] = usePaged(generations ?? []);

  return (
    <PlainHistory label="Your recordings">
      {generations === null ? (
        <Loading />
      ) : generations.length === 0 ? (
        <Empty title="Your recordings land here">Pick a voice, type a script and press Generate.</Empty>
      ) : (
        <div className="flex max-w-[960px] flex-col gap-3">
          {shown.map((generation) => (
            <SpeechRow key={generation.id} generation={generation} />
          ))}
        </div>
      )}
      {more}
    </PlainHistory>
  );
}

const mediaFilters = [
  { value: "all", label: "All" },
  { value: "video", label: "Video" },
  { value: "image", label: "Image" },
  { value: "audio", label: "Audio" },
] as const;

/** Everything the workspace made, by day. */
export function LibraryView() {
  const [media, setMedia] = useState<(typeof mediaFilters)[number]["value"]>("all");
  const generations = useGenerations(media === "all" ? undefined : media);
  const [shown, more] = usePaged(generations ?? []);
  const days = Map.groupBy(shown, (generation) => formatDay(generation.startedAt));

  return (
    <div className="flex flex-1 flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-type text-[32px] leading-none">Library</h1>
        <Segmented label="Kind" options={mediaFilters} value={media} onValueChange={setMedia} />
      </header>
      {generations === null ? (
        <Loading />
      ) : generations.length === 0 ? (
        <Empty title="Nothing here yet">
          <ImageIcon className="mx-auto mb-2 size-5" aria-hidden />
          Whatever your workspace makes shows up here.
        </Empty>
      ) : (
        [...days].map(([day, list]) => (
          <section key={day} className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold">{day}</h2>
            <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((generation) => (
                <GenerationCard key={generation.id} generation={generation} />
              ))}
            </div>
          </section>
        ))
      )}
      {more}
    </div>
  );
}
