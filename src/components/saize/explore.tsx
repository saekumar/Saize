"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateDraft } from "@/components/saize/drafts";
import { PictureCard, PresetCard } from "@/components/saize/preset-card";
import { filterPresets, PresetFilters, type PresetFilter } from "@/components/saize/preset-picker";
import { Segmented } from "@/components/saize/settings";
import { MAX_PROMPT } from "@/lib/generation/request";
import { presets } from "@/lib/presets";

function usePickPreset() {
  const router = useRouter();
  return (preset: { id: string }) => {
    updateDraft("video", { presetId: preset.id });
    router.push("/create");
  };
}

/** Hands a first idea to the right form. Nothing is generated or charged from here. */
function StartBox() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [media, setMedia] = useState<"video" | "image">("video");

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (prompt.trim()) updateDraft(media, { prompt: prompt.trim() });
    router.push(media === "video" ? "/create" : "/image");
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full max-w-[760px] flex-col gap-3 rounded-2xl border bg-card p-4 focus-within:border-muted-foreground"
    >
      <Textarea
        aria-label="Describe your shot"
        placeholder="Describe your shot"
        value={prompt}
        maxLength={MAX_PROMPT}
        rows={2}
        onChange={(event) => setPrompt(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) onSubmit(event);
        }}
        className="max-h-48 min-h-0 resize-none rounded-none border-0 bg-transparent p-0 text-[15px] shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
      <div className="flex items-center justify-between">
        <Segmented
          label="What to make"
          options={[
            { value: "video", label: "Video" },
            { value: "image", label: "Image" },
          ]}
          value={media}
          onValueChange={setMedia}
        />
        <Button type="submit" variant="brand" className="h-10 rounded-[10px] px-5 text-sm">
          Continue
        </Button>
      </div>
    </form>
  );
}

const tools = [
  { href: "/create", title: "Create video", subtitle: "From words or frames", image: "dolly-out" },
  { href: "/create/edit", title: "Edit video", subtitle: "Change one thing in a clip", image: "edit-tool" },
  { href: "/create/remix", title: "Remix", subtitle: "Same motion, new scene", image: "remix-motion" },
  { href: "/image", title: "Image", subtitle: "Create and edit pictures", image: "image-tool" },
  { href: "/audio", title: "Audio", subtitle: "Turn a script into speech", image: "audio-tool" },
] as const;

const featured = ["crash-zoom", "slow-orbit", "whip-pan", "drone-rise", "dolly-zoom", "low-angle-push", "top-down-spin", "tall-push"];

export function ExploreView() {
  const pick = usePickPreset();
  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col items-center gap-6 pt-8">
        <h1 className="display-type text-center text-4xl leading-none text-balance lg:text-[44px]">What are you shooting today?</h1>
        <StartBox />
      </div>
      <nav aria-label="Tools" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {tools.map(({ href, title, subtitle, image }) => (
          <Link key={href} href={href} className="group rounded-[14px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <PictureCard image={`/images/${image}.webp`} title={title} subtitle={subtitle} sizes="(min-width: 1280px) 20vw, 50vw" className="h-[190px]" />
          </Link>
        ))}
      </nav>
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="display-type text-2xl">Camera presets</h2>
          <Link href="/presets" className="text-sm font-semibold text-muted-foreground hover:text-foreground">
            All presets
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {presets
            .filter(({ id }) => featured.includes(id))
            .map((preset) => (
              <PresetCard key={preset.id} preset={preset} onPick={pick} />
            ))}
        </div>
      </section>
    </div>
  );
}

export function PresetsView() {
  const pick = usePickPreset();
  const [filter, setFilter] = useState<PresetFilter>("All");
  const [search, setSearch] = useState("");
  const words = search.trim().toLowerCase();
  const found = filterPresets(filter).filter(({ name, description }) => `${name} ${description}`.toLowerCase().includes(words));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display-type text-[32px] leading-none">Presets</h1>
        <div className="relative w-full max-w-[320px]">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search presets"
            placeholder="Search presets"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 rounded-[10px] pl-9 text-sm"
          />
        </div>
      </header>
      <PresetFilters value={filter} onChange={setFilter} />
      {found.length === 0 ? (
        <p className="py-24 text-center text-sm text-muted-foreground">No preset matches that.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {found.map((preset) => (
            <PresetCard key={preset.id} preset={preset} describe onPick={pick} />
          ))}
        </div>
      )}
    </div>
  );
}
