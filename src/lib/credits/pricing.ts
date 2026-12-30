import type { GenerationRequest } from "@/lib/generation/request";

/** One credit sells for about one cent. */
const CREDITS_PER_DOLLAR = 100;
/** On top of what the provider charges. Covers payment fees, storage, bandwidth, Trigger.dev and refunds. */
const MARGIN = 1.5;

/*
 * What Google charges us, in US dollars, on the paid tier from 1 January 2027.
 * https://ai.google.dev/gemini-api/docs/pricing
 */

/** Gemini Omni 1.2 Flash, per second of finished video. */
const VIDEO_SECOND = { "360p": 0.023, "720p": 0.07, "1080p": 0.104, "4k": 0.209 };
/** Nano Banana 3, per image. */
const IMAGE = { "1K": 0.0336, "2K": 0.0504, "4K": 0.113 };
/** Gemini 3.8 Flash TTS: $18 per million audio tokens, 25 tokens a second. */
const SPEECH_SECOND = 0.00045;
/** Slower than most voices, so a drawn-out delivery is still covered. */
const CHARACTERS_PER_SPOKEN_SECOND = 10;

/** Rounded up, for what we send along: $1.50 per million tokens. */
const INPUT_IMAGE = 0.002;
const INPUT_CLIP_SECOND = 0.0005;
/** One call to Gemini 3.5 Flash-Lite, to improve a prompt or study a clip. */
const TEXT_CALL = 0.003;

function providerCost(request: GenerationRequest, sourceSeconds: number) {
  switch (request.kind) {
    case "video": {
      const images = request.references.length + (request.startFrame ? 1 : 0) + (request.endFrame ? 1 : 0);
      return (
        request.duration * VIDEO_SECOND[request.resolution] + images * INPUT_IMAGE + (request.enhance ? TEXT_CALL : 0)
      );
    }
    case "edit":
    case "remix":
      return (
        Math.ceil(request.clip.seconds) * (VIDEO_SECOND[request.resolution] + INPUT_CLIP_SECOND) +
        request.references.length * INPUT_IMAGE +
        // A remix also studies the clip and plans the new scene.
        (request.kind === "remix" ? 2 * TEXT_CALL : 0)
      );
    case "extend":
      // The result is one longer video that includes the original, so all of it is priced as output.
      return (Math.ceil(sourceSeconds) + request.duration) * VIDEO_SECOND[request.resolution];
    case "image":
      return IMAGE[request.size] + request.references.length * INPUT_IMAGE;
    case "speech":
      return Math.ceil(request.prompt.length / CHARACTERS_PER_SPOKEN_SECOND) * SPEECH_SECOND;
  }
}

/**
 * The price of a generation in whole credits. The forms show it, and the server works it
 * out again for the real charge. Extending also needs the length of the original.
 */
export function creditCost(request: GenerationRequest, sourceSeconds = 0) {
  const credits = providerCost(request, sourceSeconds) * MARGIN * CREDITS_PER_DOLLAR;
  // Trimmed first, so 105.00000000000001 doesn't become 106.
  return Math.max(1, Math.ceil(Number(credits.toFixed(6))));
}
