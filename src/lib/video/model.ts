import { createByteDance } from "@ai-sdk/bytedance";
import type { experimental_startVideo, Warning } from "ai";
import { presets } from "@/lib/mock-data";
import { geminiOmni } from "@/lib/video/gemini-omni";
import { aspects, type StartVideoRequest } from "@/lib/video/request";

type VideoModel = Parameters<typeof experimental_startVideo>[0]["model"];

type VideoBackend = {
  model: VideoModel;
  label: string;
  /** False for models that only render silent video and reject an audio setting. */
  supportsAudio: boolean;
  aspects: readonly StartVideoRequest["aspect"][];
  keyName: string;
};

const geminiKey = process.env.GEMINI_API_KEY;
const byteplusKey = process.env.BYTE_PLUS_API_KEY ?? process.env.ARK_API_KEY;
const BYTEPLUS_MODEL = process.env.BYTEPLUS_VIDEO_MODEL ?? "seedance-1-0-pro-250528";

const backends = {
  /** Google's own API. Paid tier only: about $0.07 per second at 720p. */
  gemini: () => ({
    model: geminiOmni("gemini-omni-1.2-flash", geminiKey),
    label: "Gemini Omni 1.2 Flash · Google",
    supportsAudio: true,
    aspects: ["16:9", "9:16"],
    keyName: "GEMINI_API_KEY",
  }),
  /** ByteDance's own API. Its free trial covers Seedance 1.0 Pro. */
  byteplus: () => ({
    model: createByteDance({ apiKey: byteplusKey }).video(BYTEPLUS_MODEL),
    label: `${BYTEPLUS_MODEL === "seedance-1-0-pro-250528" ? "Seedance 1.0 Pro" : BYTEPLUS_MODEL} · BytePlus`,
    supportsAudio: !BYTEPLUS_MODEL.startsWith("seedance-1-0"),
    aspects,
    keyName: "BYTE_PLUS_API_KEY",
  }),
  gateway: () => ({
    model: "bytedance/seedance-2.5",
    label: "Seedance 2.5 · AI Gateway",
    supportsAudio: true,
    aspects,
    keyName: "AI_GATEWAY_API_KEY",
  }),
} satisfies Record<string, () => VideoBackend>;

function pickBackend(): keyof typeof backends {
  const forced = process.env.VIDEO_PROVIDER;
  if (forced) {
    if (forced in backends) return forced as keyof typeof backends;
    throw new Error(`VIDEO_PROVIDER must be one of: ${Object.keys(backends).join(", ")}.`);
  }
  if (geminiKey) return "gemini";
  return byteplusKey ? "byteplus" : "gateway";
}

/** The service that renders videos: the first one with a key, or VIDEO_PROVIDER. */
export const videoBackend: VideoBackend = backends[pickBackend()]();

/** Output size per aspect ratio, in the `{width}x{height}` form the AI SDK expects. */
const SIZES = {
  "720p": { "16:9": "1280x720", "9:16": "720x1280", "1:1": "960x960" },
  "1080p": { "16:9": "1920x1080", "9:16": "1080x1920", "1:1": "1440x1440" },
} as const;

export function outputSize(request: StartVideoRequest) {
  return SIZES[request.resolution][request.aspect];
}

/** Turns the chosen camera preset into a direction appended to the user's prompt. */
export function buildPrompt({ prompt, presetId }: StartVideoRequest) {
  const preset = presets.find((p) => p.id === presetId);
  if (!preset) return prompt;
  // Omni cuts between several shots unless told not to, which would lose the camera move.
  return `${prompt}\n\nCamera: ${preset.name.toLowerCase()}, ${preset.description.toLowerCase()}. Single continuous shot, no scene cuts.`;
}

export function warningMessages(warnings: readonly Warning[] | undefined) {
  return (warnings ?? []).map((w) => ("message" in w && w.message ? w.message : JSON.stringify(w)));
}
