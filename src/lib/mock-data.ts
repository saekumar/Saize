// Placeholder content for the UI-only build. No real generation happens yet.

/** Color "frames" standing in for video thumbnails. */
export const swatches = {
  ember: "radial-gradient(110% 90% at 70% 20%, #C9622F 0%, #5A2414 45%, #140B08 100%)",
  tide: "radial-gradient(110% 90% at 30% 30%, #3E6B78 0%, #17303A 50%, #070C10 100%)",
  wheat: "radial-gradient(110% 90% at 55% 50%, #B89A6A 0%, #4D3A22 50%, #110D08 100%)",
  plum: "radial-gradient(110% 90% at 40% 20%, #7A3A52 0%, #2F1522 50%, #0C070A 100%)",
  moss: "radial-gradient(110% 90% at 70% 60%, #5E6E4A 0%, #252C1C 50%, #0A0C07 100%)",
  fog: "radial-gradient(110% 90% at 50% 30%, #8A8F99 0%, #2E3138 50%, #0B0C0E 100%)",
  rust: "radial-gradient(110% 90% at 30% 70%, #A0502E 0%, #3A1A10 50%, #0E0806 100%)",
  dusk: "radial-gradient(110% 90% at 70% 30%, #4A5A86 0%, #1C2238 50%, #08090F 100%)",
  lilac: "radial-gradient(110% 90% at 40% 60%, #6B5A7A 0%, #2A2233 50%, #0B090E 100%)",
  lamp: "radial-gradient(90% 90% at 65% 35%, #D88A4A 0%, #7A3A1C 40%, #1E1210 85%)",
} as const;

export type Swatch = keyof typeof swatches;

export type PresetCategory = {
  group: "Camera" | "Look";
  name: string;
};

export const presetCategories: PresetCategory[] = [
  { group: "Camera", name: "All moves" },
  { group: "Camera", name: "Push & pull" },
  { group: "Camera", name: "Orbit" },
  { group: "Camera", name: "Aerial" },
  { group: "Camera", name: "Handheld" },
  { group: "Look", name: "Film stock" },
  { group: "Look", name: "Effects" },
  { group: "Look", name: "Vertical social" },
];

export type Preset = {
  id: string;
  name: string;
  description: string;
  category: string;
  swatch: Swatch;
};

export const presets: Preset[] = [
  { id: "crash-zoom", name: "Crash zoom", description: "Fast push into the subject", category: "Push & pull", swatch: "ember" },
  { id: "slow-orbit", name: "Slow orbit", description: "Gentle 180° arc around the subject", category: "Orbit", swatch: "tide" },
  { id: "dolly-out", name: "Dolly out", description: "Pull back to reveal the scene", category: "Push & pull", swatch: "wheat" },
  { id: "whip-pan", name: "Whip pan", description: "Blurred snap to the next beat", category: "Handheld", swatch: "plum" },
  { id: "drone-rise", name: "Drone rise", description: "Lift up and tilt down", category: "Aerial", swatch: "moss" },
  { id: "dolly-zoom", name: "Dolly zoom", description: "Background stretches, subject holds", category: "Effects", swatch: "fog" },
  { id: "low-angle-push", name: "Low-angle push", description: "Heroic creep from below", category: "Push & pull", swatch: "rust" },
  { id: "top-down-spin", name: "Top-down spin", description: "Overhead rotation", category: "Aerial", swatch: "dusk" },
  { id: "grain-16mm", name: "16mm grain", description: "Soft halation and film grain", category: "Film stock", swatch: "lamp" },
  { id: "bleach-bypass", name: "Bleach bypass", description: "Silvery, low-saturation contrast", category: "Film stock", swatch: "fog" },
  { id: "tall-push", name: "Tall push", description: "Slow push framed for 9:16", category: "Vertical social", swatch: "lilac" },
  { id: "snap-reveal", name: "Snap reveal", description: "Quick tilt up to the subject", category: "Vertical social", swatch: "ember" },
];

export const selectedPresetId = "crash-zoom";

export const models = [
  { id: "reel-2", name: "Reel 2", tagline: "Cinematic" },
  { id: "reel-2-fast", name: "Reel 2 Fast", tagline: "Quick drafts" },
  { id: "reel-1", name: "Reel 1", tagline: "Legacy" },
];

export const durations = ["5s", "10s"];
export const aspects = ["16:9", "9:16", "1:1"];
export const resolutions = ["720p", "1080p"];

export const credits = { balance: 1240, perGeneration: 20 };

export type Take = {
  id: string;
  prompt: string;
  presetName: string;
  model: string;
  duration: string;
  aspect: string;
  resolution: string;
  swatch: Swatch;
  day: "Today" | "Yesterday";
  time: string;
  status: "done" | "rendering";
  progress?: number;
};

export const takes: Take[] = [
  {
    id: "t-lighthouse",
    prompt: "The keeper climbs the last stairs as the lamp ignites, dust drifting through warm light.",
    presetName: "Crash zoom",
    model: "Reel 2",
    duration: "5s",
    aspect: "16:9",
    resolution: "1080p",
    swatch: "lamp",
    day: "Today",
    time: "12:41",
    status: "rendering",
    progress: 62,
  },
  {
    id: "t-wheat-field",
    prompt: "Wheat field at golden hour, a red kite lifting off a fence post, the camera pulls back to reveal the valley.",
    presetName: "Dolly out",
    model: "Reel 2",
    duration: "10s",
    aspect: "16:9",
    resolution: "1080p",
    swatch: "wheat",
    day: "Today",
    time: "12:18",
    status: "done",
  },
  {
    id: "t-night-ferry",
    prompt: "Night ferry crossing, rain on the windows, slow drift past a sleeping passenger.",
    presetName: "Slow orbit",
    model: "Reel 2",
    duration: "5s",
    aspect: "16:9",
    resolution: "1080p",
    swatch: "tide",
    day: "Today",
    time: "11:52",
    status: "done",
  },
  {
    id: "t-diner",
    prompt: "Neon diner booth, steam from coffee, she looks up as the door opens.",
    presetName: "Whip pan",
    model: "Reel 2",
    duration: "5s",
    aspect: "16:9",
    resolution: "1080p",
    swatch: "plum",
    day: "Today",
    time: "11:20",
    status: "done",
  },
  ...(
    [
      ["t-pine-ridge", "Fog lifting off a pine ridge at first light.", "Drone rise", "moss", "10s"],
      ["t-harbor", "Empty harbor at dawn, gulls circling the cranes.", "Dolly zoom", "fog", "10s"],
      ["t-forge", "Sparks spill from a blacksmith's forge in slow motion.", "Low-angle push", "rust", "10s"],
      ["t-rooftop", "Rooftop party at blue hour, string lights swaying.", "Top-down spin", "dusk", "10s"],
      ["t-kiln", "Potter opens the kiln, orange glow on her face.", "Crash zoom", "ember", "10s"],
      ["t-greenhouse", "Rain sliding down a greenhouse roof, ferns inside.", "Slow orbit", "lilac", "10s"],
      ["t-tram", "Late tram through an empty city, reflections on the glass.", "Dolly out", "tide", "5s"],
      ["t-orchard", "Petals falling across an orchard path at dusk.", "Whip pan", "plum", "5s"],
    ] as const
  ).map(([id, prompt, presetName, swatch, duration], i) => ({
    id,
    prompt,
    presetName,
    model: "Reel 2",
    duration,
    aspect: "16:9",
    resolution: "1080p",
    swatch,
    day: "Yesterday" as const,
    time: `${18 - i}:0${i}`,
    status: "done" as const,
  })),
];

export function getTake(id: string) {
  return takes.find((take) => take.id === id);
}

export function takesByDay() {
  const days: Take["day"][] = ["Today", "Yesterday"];
  return days.map((day) => ({ day, takes: takes.filter((t) => t.day === day) }));
}
