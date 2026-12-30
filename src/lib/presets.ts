export const presetCategories = ["Camera move", "Film look", "Transition"] as const;

export type Preset = {
  id: string;
  name: string;
  description: string;
  category: (typeof presetCategories)[number];
  /** What the video model is told. */
  direction: string;
};

export const presets: Preset[] = [
  { id: "crash-zoom", name: "Crash zoom", description: "Fast push into the subject", category: "Camera move", direction: "a sudden, very fast zoom straight into the subject" },
  { id: "slow-orbit", name: "Slow orbit", description: "Circle the subject", category: "Camera move", direction: "a slow, steady arc around the subject, which stays centered" },
  { id: "dolly-out", name: "Dolly out", description: "Pull back to reveal", category: "Camera move", direction: "the camera glides backwards, revealing the wider scene" },
  { id: "whip-pan", name: "Whip pan", description: "Snap sideways with blur", category: "Transition", direction: "a very fast sideways pan with heavy motion blur that lands on the subject" },
  { id: "drone-rise", name: "Drone rise", description: "Lift up and over", category: "Camera move", direction: "an aerial shot that lifts straight up while tilting down over the scene" },
  { id: "dolly-zoom", name: "Dolly zoom", description: "Background stretches away", category: "Camera move", direction: "a dolly zoom: the subject keeps its size while the background stretches away" },
  { id: "low-angle-push", name: "Low angle push", description: "Close in from below", category: "Camera move", direction: "a slow push toward the subject from a low angle, looking up" },
  { id: "top-down-spin", name: "Top-down spin", description: "Turn from overhead", category: "Camera move", direction: "a view from directly overhead that slowly rotates" },
  { id: "grain-16mm", name: "16mm grain", description: "Soft, handheld film", category: "Film look", direction: "handheld 16mm film with visible grain, soft highlights and a gentle sway" },
  { id: "bleach-bypass", name: "Bleach bypass", description: "Hard, washed-out contrast", category: "Film look", direction: "a bleach bypass film look: silvery, low saturation, hard contrast" },
  { id: "tall-push", name: "Tall push", description: "Rise while moving in", category: "Camera move", direction: "the camera rises while slowly moving in, keeping tall vertical lines in frame" },
  { id: "snap-reveal", name: "Snap reveal", description: "Cut open to the subject", category: "Transition", direction: "something in the foreground snaps out of the way to reveal the subject" },
];

export function findPreset(id: string | undefined) {
  return presets.find((preset) => preset.id === id);
}

export function presetImage(id: string) {
  return `/images/${id}.webp`;
}
