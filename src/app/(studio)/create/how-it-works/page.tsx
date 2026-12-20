import { Frame } from "@/components/saize/frame";
import type { Swatch } from "@/lib/mock-data";

const steps: { title: string; body: string; swatch: Swatch }[] = [
  {
    title: "Set the scene",
    body: "Drop a start frame, or skip it and describe the shot in a sentence or two.",
    swatch: "lamp",
  },
  {
    title: "Choose a camera move",
    body: "Pick a motion preset. It decides how the camera travels through your scene.",
    swatch: "ember",
  },
  {
    title: "Generate and refine",
    body: "Saize renders in under a minute. Extend, upscale or reuse the settings for another take.",
    swatch: "wheat",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="flex max-w-[960px] flex-col gap-8 pt-4">
      <div className="flex flex-col gap-2">
        <h1 className="display-type text-[32px] leading-none">Make a video in three steps</h1>
        <p className="text-[15px] text-muted-foreground">
          Everything happens in the panel on the left. Your takes land here.
        </p>
      </div>
      <ol className="grid grid-cols-3 gap-4">
        {steps.map((step, i) => (
          <li key={step.title} className="flex flex-col gap-3">
            <Frame swatch={step.swatch} className="flex aspect-[4/3] items-end p-3">
              <span className="display-type text-[40px] leading-none text-foreground/90">
                {String(i + 1).padStart(2, "0")}
              </span>
            </Frame>
            <h2 className="text-base font-semibold">{step.title}</h2>
            <p className="text-sm leading-[21px] text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
