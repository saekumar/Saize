import { logger, metadata, schemaTask } from "@trigger.dev/sdk";
import { outputSize } from "@/lib/generation/models";
import { planRemix, studyClip } from "@/lib/generation/prompts";
import { generationPayload } from "@/lib/generation/request";
import { begin, giveUp, lendClip, readReferences, renderVideo, reportStep } from "@/trigger/shared/generation";

/**
 * Remakes a clip in five steps, which the page follows live (see remixSteps). Motion transfer
 * keeps the movement and rebuilds the scene. Element swap changes one thing and keeps the rest.
 * Everything that can go wrong with the clip does so before the one expensive step, the render.
 */
export const remixVideo = schemaTask({
  id: "remix-video",
  schema: generationPayload,
  retry: { maxAttempts: 1 },
  run: async ({ generationId }, { ctx }) => {
    const generation = await begin(generationId, ctx.run.id, "remix");
    const { request } = generation;

    reportStep(0);
    const clip = await lendClip(request.clip);
    const references = await readReferences(request.references);

    reportStep(1);
    const study = await studyClip(clip);
    metadata.set("study", { camera: study.camera, motion: study.motion });
    logger.info("Clip studied", study);

    reportStep(2);
    const prompt = await planRemix(request, study);
    logger.info("Scene planned", { prompt });

    reportStep(3);
    const output = await renderVideo(generation, {
      prompt,
      resolution: outputSize(request.resolution),
      inputReferences: [{ data: clip.uri, mediaType: clip.mediaType }, ...references],
    });

    // renderVideo has already handed the result to the save-generation task.
    reportStep(4);
    return output;
  },
  onFailure: giveUp,
});
