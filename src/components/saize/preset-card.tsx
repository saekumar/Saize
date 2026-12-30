import Image from "next/image";
import { presetImage, type Preset } from "@/lib/presets";
import { cn } from "@/lib/utils";

/** A picture with a caption at the bottom. The shade keeps the caption readable on any picture. */
export function PictureCard({
  image,
  title,
  subtitle,
  sizes,
  className,
}: {
  image: string;
  title: string;
  subtitle?: string;
  sizes: string;
  className?: string;
}) {
  return (
    <span className={cn("relative block overflow-hidden rounded-[14px] bg-card", className)}>
      <Image
        src={image}
        alt=""
        fill
        sizes={sizes}
        className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
      />
      <span className="absolute inset-0 bg-linear-to-b from-transparent from-40% to-black/75" aria-hidden />
      <span className="absolute inset-x-3.5 bottom-3 flex flex-col gap-0.5 text-left">
        <span className="display-type text-lg leading-tight">{title}</span>
        {subtitle && <span className="text-[13px] text-foreground/85">{subtitle}</span>}
      </span>
    </span>
  );
}

/** One camera preset. Pressing it picks the preset. */
export function PresetCard({
  preset,
  selected,
  describe = false,
  onPick,
  className,
}: {
  preset: Preset;
  /** Leave out where picking leads away from the page, so there is nothing to mark. */
  selected?: boolean;
  describe?: boolean;
  onPick: (preset: Preset) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onPick(preset)}
      className="group rounded-[14px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <PictureCard
        image={presetImage(preset.id)}
        title={preset.name}
        subtitle={describe ? preset.description : undefined}
        sizes="(min-width: 1024px) 25vw, 50vw"
        className={cn("aspect-[340/210]", selected && "ring-2 ring-brand", className)}
      />
    </button>
  );
}
