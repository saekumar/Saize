import { schemaTask } from "@trigger.dev/sdk";
import { generateSpeech as createSpeech } from "ai";
import { speechModel, warningMessages } from "@/lib/generation/models";
import { generationPayload } from "@/lib/generation/request";
import { begin, explain, giveUp, keepFile } from "@/trigger/shared/generation";

/** Reads a script aloud. */
export const generateSpeech = schemaTask({
  id: "generate-speech",
  schema: generationPayload,
  // Each attempt is paid for, so the whole task never reruns.
  retry: { maxAttempts: 1 },
  run: async ({ generationId }, { ctx }) => {
    const generation = await begin(generationId, ctx.run.id, "speech");
    const { prompt, voice, delivery } = generation.request;

    const { audio, warnings } = await createSpeech({
      model: speechModel,
      text: prompt,
      voice,
      ...(delivery && { instructions: delivery }),
    }).catch(explain);

    return keepFile(generation, audio.uint8Array, audio.mediaType, warningMessages(warnings));
  },
  onFailure: giveUp,
});
