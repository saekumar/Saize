import { logger, retry, schemaTask } from "@trigger.dev/sdk";
import { getGeneration } from "@/lib/db/generations";
import { outputSize } from "@/lib/generation/models";
import { editPrompt, enhancePrompt, extendPrompt, videoPrompt } from "@/lib/generation/prompts";
import { generationPayload } from "@/lib/generation/request";
import { begin, FREE_RETRY, giveUp, lendClip, readFiles, readReferences, renderVideo } from "@/trigger/shared/generation";

/** Makes a new video, edits a clip or extends an earlier video: one paid render each. */
export const generateVideo = schemaTask({
  id: "generate-video",
  schema: generationPayload,
  // Every start is a paid render, so never rerun the whole task. Free steps are retried on their own.
  retry: { maxAttempts: 1 },
  run: async ({ generationId }, { ctx }) => {
    const generation = await begin(generationId, ctx.run.id, "video", "edit", "extend");
    const { request } = generation;

    if (request.kind === "edit") {
      const clip = await lendClip(request.clip);
      return renderVideo(generation, {
        prompt: editPrompt(request.prompt),
        resolution: outputSize(request.resolution),
        inputReferences: [{ data: clip.uri, mediaType: clip.mediaType }, ...(await readReferences(request.references))],
      });
    }

    if (request.kind === "extend") {
      const source = await retry.onThrow(() => getGeneration(request.sourceId), FREE_RETRY);
      if (!source.interactionId) throw new Error("Google no longer has this video, so it can't be extended.");
      return renderVideo(generation, {
        prompt: extendPrompt(request.prompt),
        duration: request.duration,
        resolution: outputSize(request.resolution),
        providerOptions: { google: { previousInteractionId: source.interactionId } },
      });
    }

    const words = request.enhance
      ? await enhancePrompt(request.prompt).catch((error: unknown) => {
          logger.warn("Could not improve the prompt, using it as written", { error: String(error) });
          return request.prompt;
        })
      : request.prompt;

    const [startFrame] = request.startFrame ? await readFiles([request.startFrame]) : [];
    const [endFrame] = request.endFrame ? await readFiles([request.endFrame]) : [];
    const frameImages = [
      ...(startFrame ? [{ image: startFrame.bytes, frameType: "first_frame" as const }] : []),
      ...(endFrame ? [{ image: endFrame.bytes, frameType: "last_frame" as const }] : []),
    ];
    return renderVideo(generation, {
      prompt: videoPrompt(request, words),
      duration: request.duration,
      generateAudio: request.sound,
      // With a start frame the video takes the image's shape.
      aspectRatio: startFrame ? "adaptive" : request.aspect,
      resolution: outputSize(request.resolution, request.aspect),
      ...(frameImages.length > 0 && { frameImages }),
      ...(request.references.length > 0 && { inputReferences: await readReferences(request.references) }),
    });
  },
  onFailure: giveUp,
});
