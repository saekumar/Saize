import { createGoogle } from "@ai-sdk/google";
import type { experimental_startVideo, Warning } from "ai";
import { geminiOmni } from "./gemini-omni";

const google = createGoogle({ apiKey: process.env.GEMINI_API_KEY });

type VideoModel = Parameters<typeof experimental_startVideo>[0]["model"];

/** Everything runs on Google's own API, with one paid-tier key and no reseller in between. */
export const videoModel: VideoModel = geminiOmni("gemini-omni-1.2-flash");
export const imageModel = google.image("gemini-nano-banana-3");
export const speechModel = google.speech("gemini-3.8-flash-tts");
/** Improves prompts and studies clips. */
export const textModel = google("gemini-3.5-flash-lite");

/** In the `{width}x{height}` form the AI SDK expects. */
const LANDSCAPE = { "360p": "640x360", "720p": "1280x720", "1080p": "1920x1080", "4k": "3840x2160" } as const;
const PORTRAIT = { "360p": "360x640", "720p": "720x1280", "1080p": "1080x1920", "4k": "2160x3840" } as const;

export function outputSize(resolution: keyof typeof LANDSCAPE, aspect: "16:9" | "9:16" = "16:9") {
  return (aspect === "9:16" ? PORTRAIT : LANDSCAPE)[resolution];
}

export function warningMessages(warnings: readonly Warning[] | undefined) {
  return (warnings ?? []).map((w) => ("message" in w && w.message ? w.message : JSON.stringify(w)));
}
