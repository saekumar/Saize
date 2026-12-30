import { schemaTask } from "@trigger.dev/sdk";
import { generateImage as createImage } from "ai";
import { imageModel, warningMessages } from "@/lib/generation/models";
import { generationPayload } from "@/lib/generation/request";
import { begin, explain, giveUp, keepFile, readFiles } from "@/trigger/shared/generation";

/** Draws a new image, or edits and combines the ones that came with the request. */
export const generateImage = schemaTask({
  id: "generate-image",
  schema: generationPayload,
  // Each attempt is paid for, so the whole task never reruns.
  retry: { maxAttempts: 1 },
  run: async ({ generationId }, { ctx }) => {
    const generation = await begin(generationId, ctx.run.id, "image");
    const { prompt, references, aspect, size } = generation.request;

    const images = (await readFiles(references)).map((file) => file.bytes);
    const { image, warnings } = await createImage({
      model: imageModel,
      prompt: images.length > 0 ? { text: prompt, images } : prompt,
      aspectRatio: aspect,
      providerOptions: { google: { imageConfig: { imageSize: size } } },
    }).catch(explain);

    return keepFile(generation, image.uint8Array, image.mediaType, warningMessages(warnings));
  },
  onFailure: giveUp,
});
