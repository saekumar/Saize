import Link from "next/link";
import { Composer } from "@/components/saize/composer";
import { PresetCard } from "@/components/saize/preset-card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { presets } from "@/lib/mock-data";

const galleryFilters = ["Trending", "Camera moves", "Film looks", "Effects", "Vertical social"];

export default function ExplorePage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <section
        className="flex flex-col items-center gap-8 px-12 pt-16 pb-12"
        style={{
          backgroundImage:
            "radial-gradient(50% 80% at 50% 0%, rgba(255,90,31,0.10) 0%, transparent 70%)",
        }}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="eyebrow">Text or image → video</span>
          <h1 className="display-type text-[52px] leading-[52px] tracking-[-0.02em] text-balance">
            Every shot starts
            <br />
            with a <span className="text-brand">sentence</span>
          </h1>
          <p className="text-[15px] text-muted-foreground">
            Type a scene or drop a still. Pick a camera move. Saize renders it in under a minute.
          </p>
        </div>
        <Composer />
      </section>

      <section aria-labelledby="gallery-title" className="flex flex-col gap-4 px-8 pb-12">
        <h2 id="gallery-title" className="sr-only">
          Motion presets
        </h2>
        <div className="flex items-center justify-between">
          <Tabs defaultValue="Trending">
            <TabsList variant="line" className="h-auto gap-1.5 p-0">
              {galleryFilters.map((filter) => (
                <TabsTrigger
                  key={filter}
                  value={filter}
                  className="h-auto rounded-full border border-border px-3.5 py-[7px] text-[13px] text-foreground after:hidden data-active:border-primary data-active:bg-primary! data-active:font-semibold data-active:text-primary-foreground!"
                >
                  {filter}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Link href="/presets" className="text-sm font-medium hover:underline">
            All {presets.length} presets →
          </Link>
        </div>
        <div className="grid grid-cols-5 gap-3">
          {presets.slice(0, 5).map((preset) => (
            <PresetCard key={preset.id} preset={preset} />
          ))}
        </div>
      </section>
    </div>
  );
}
