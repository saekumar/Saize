import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PresetCard } from "@/components/saize/preset-card";
import { presetCategories, presets, selectedPresetId } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const groups = ["Camera", "Look"] as const;

function presetsFor(category: string) {
  return category === "All moves" ? presets : presets.filter((p) => p.category === category);
}

/**
 * Category sidebar + search + preset grid. Used inside the picker dialog and
 * as the full Motion presets page.
 */
export function PresetBrowser({
  title = "Presets",
  toolbarEnd,
  className,
}: {
  title?: string;
  /** Extra control at the end of the search row (e.g. the dialog's close button). */
  toolbarEnd?: React.ReactNode;
  className?: string;
}) {
  return (
    <Tabs
      defaultValue="All moves"
      orientation="vertical"
      className={cn("flex min-h-0 flex-1 flex-row gap-0", className)}
    >
      <aside className="flex w-[220px] shrink-0 flex-col gap-1 border-r p-4">
        <h2 className="display-type px-2 pb-3 text-xl">{title}</h2>
        <TabsList variant="line" className="h-auto w-full flex-col items-stretch gap-0.5 p-0">
          {groups.map((group) => (
            <div key={group} role="presentation" className="flex flex-col gap-0.5 pb-3">
              <span className="eyebrow px-2 py-1">{group}</span>
              {presetCategories
                .filter((c) => c.group === group)
                .map(({ name }) => (
                  <TabsTrigger
                    key={name}
                    value={name}
                    className="h-9 justify-start rounded-lg px-2 text-[13px] after:hidden data-active:bg-secondary! data-active:font-semibold"
                  >
                    {name}
                  </TabsTrigger>
                ))}
            </div>
          ))}
        </TabsList>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b px-6 py-4">
          <div className="relative flex-1">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              placeholder={`Search ${presets.length} presets`}
              aria-label="Search presets"
              className="h-10 rounded-[10px] bg-background pl-9 text-sm dark:bg-background"
            />
          </div>
          {toolbarEnd}
        </div>

        {presetCategories.map(({ name }) => (
          <TabsContent
            key={name}
            value={name}
            className="grid min-h-0 grid-cols-4 content-start gap-x-3.5 gap-y-5 overflow-y-auto p-6"
          >
            {presetsFor(name).length === 0 ? (
              <p className="col-span-4 py-16 text-center text-sm text-muted-foreground">
                No presets in {name} yet.
              </p>
            ) : (
              presetsFor(name).map((preset) => (
                <PresetCard
                  key={preset.id}
                  preset={preset}
                  variant="tile"
                  selected={preset.id === selectedPresetId}
                />
              ))
            )}
          </TabsContent>
        ))}
      </div>
    </Tabs>
  );
}
