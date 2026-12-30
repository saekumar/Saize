import { generateText, Output, type ModelMessage } from "ai";
import { z } from "zod";
import { findPreset } from "@/lib/presets";
import { textModel } from "./models";
import type { RequestOf } from "./request";

/** What the video model is told for a new video, after an optional rewrite of the user's words. */
export function videoPrompt({ presetId, references }: RequestOf<"video">, words: string) {
  const parts = [words];
  const preset = findPreset(presetId);
  if (preset) {
    const label = preset.category === "Film look" ? "Look" : "Camera";
    // Omni cuts between several shots unless told not to, which would lose the camera move.
    parts.push(`${label}: ${preset.direction}. Single continuous shot, no scene cuts.`);
  }
  if (references.length > 0) parts.push("Keep the people, products and places in the images looking the same.");
  return parts.join("\n\n");
}

/** Fills in light, setting and movement around the user's idea. */
export async function enhancePrompt(prompt: string) {
  const { text } = await generateText({
    model: textModel,
    instructions:
      "You turn a short idea for a video into one clear shot description for a video model. " +
      "Keep everything the user asked for: subjects, actions, spoken lines word for word, style and language. " +
      "Add only what is missing about setting, light, movement and sound. " +
      "At most 90 words. Answer with the description alone.",
    prompt,
    maxOutputTokens: 1000,
  });
  return text.trim() || prompt;
}

/** Omni follows short edits best, and changes less when told to. */
export function editPrompt(change: string) {
  return `${change}\n\nKeep everything else the same.`;
}

export function extendPrompt(next: string) {
  return `Extend this video: ${next}`;
}

const clipStudy = z.object({
  summary: z.string().describe("What happens in the clip, in one sentence."),
  subjects: z.string().describe("Who or what is in it, and what they look like."),
  setting: z.string().describe("Where it takes place, and the light."),
  camera: z.string().describe("How the camera moves and is framed, from start to end."),
  motion: z.string().describe("How the subjects move, beat by beat, with the second each beat starts at."),
});

export type ClipStudy = z.infer<typeof clipStudy>;

/** Has a model watch the clip, so the new scene can be planned around its movement. */
export async function studyClip(clip: { uri: string; mediaType: string }): Promise<ClipStudy> {
  const messages: ModelMessage[] = [
    {
      role: "user",
      content: [
        { type: "file", data: new URL(clip.uri), mediaType: clip.mediaType },
        { type: "text", text: "Describe this clip precisely enough for someone to film it again." },
      ],
    },
  ];
  const { output } = await generateText({
    model: textModel,
    output: Output.object({ schema: clipStudy }),
    messages,
    maxOutputTokens: 2000,
  });
  return output;
}

/** Turns the study and the user's wish into the one instruction that goes with the clip. */
export async function planRemix({ mode, prompt, references }: RequestOf<"remix">, study: ClipStudy) {
  const goal =
    mode === "motion"
      ? "Recast the clip: replace its subjects and setting with what the user asks for, while every body movement, " +
        "gesture, camera move and the timing stay exactly as they are. Say which new subject takes over from which " +
        "original one, describe the new setting and light, and restate the movements and the camera work to keep."
      : "Swap one element: name the exact thing in the clip to replace and describe what takes its place, " +
        "including how it follows the original's movement and light. Everything the user didn't mention stays.";
  const { text } = await generateText({
    model: textModel,
    instructions:
      `You write one instruction for a model that edits a video clip. ${goal} ` +
      "At most 110 words, plain sentences. Answer with the instruction alone.",
    prompt: [
      `The user wants: ${prompt}`,
      references.length > 0
        ? `They added ${references.length} reference image(s) of the new subject, product or place. Refer to them as "the reference image(s)".`
        : "",
      `The clip: ${JSON.stringify(study)}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    maxOutputTokens: 1000,
  });
  const plan = text.trim() || prompt;
  return mode === "motion"
    ? `${plan}\n\nKeep the original movement, timing and camera work.`
    : `${plan}\n\nKeep everything else the same.`;
}
