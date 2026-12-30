import type {
  Experimental_VideoModelV4 as VideoModelV4,
  Experimental_VideoModelV4File as VideoModelV4File,
  SharedV4Warning,
} from "@ai-sdk/provider";
import { z } from "zod";
import { geminiFile } from "./gemini-files";
import { callGoogle, GOOGLE_API } from "./google-api";

const INTERACTIONS_URL = `${GOOGLE_API}/interactions`;

/**
 * Gemini Omni as an AI SDK video model. The SDK's Google provider only covers
 * Veo (shut down in the Gemini API in October 2026), so this implements the
 * start/status half of the SDK's video interface on Google's Interactions API.
 * To edit a clip, pass it as a reference. To extend a video, pass the interaction
 * that made it as `providerOptions.google.previousInteractionId`.
 * Docs: https://ai.google.dev/gemini-api/docs/omni
 */
export function geminiOmni(modelId: string): VideoModelV4 {
  return {
    specificationVersion: "v4",
    provider: "google.interactions",
    modelId,
    maxVideosPerCall: 1,

    async doStart(options) {
      const warnings: SharedV4Warning[] = [];
      const firstFrame = options.frameImages?.find((f) => f.frameType === "first_frame")?.image ?? options.image;
      const lastFrame = options.frameImages?.find((f) => f.frameType === "last_frame")?.image;
      const previousInteractionId = options.providerOptions.google?.previousInteractionId;

      const text = [options.prompt];
      if (firstFrame && lastFrame) text.push("Open on the first image and end on the second image.");
      else if (firstFrame) text.push("Use the image as the opening frame.");
      else if (lastFrame) text.push("Use the image as the closing frame.");
      if (options.generateAudio === false) {
        text.push("Silent: no dialogue, no music, no sound effects.");
        warnings.push({
          type: "other",
          message: "Gemini Omni has no sound switch, so silence was requested in the prompt.",
        });
      }

      const files = [firstFrame, lastFrame, ...(options.inputReferences ?? [])].filter((file) => file != null);
      const { value, headers } = await callGoogle(INTERACTIONS_URL, interactionSchema, options, {
        model: modelId,
        background: true,
        ...(previousInteractionId && { previous_interaction_id: previousInteractionId }),
        input: [...files.map(toInputPart), { type: "text", text: text.filter(Boolean).join("\n\n") }],
        response_format: {
          type: "video",
          // A link instead of inline data, which is limited to small videos.
          delivery: "uri",
          ...(options.duration && { duration: `${options.duration}s` }),
          ...(options.resolution && { resolution: resolutionTier(options.resolution) }),
          ...(options.aspectRatio && options.aspectRatio !== "adaptive" && { aspect_ratio: options.aspectRatio }),
        },
      });
      if (!value.id) throw new Error("Gemini did not return a job id.");

      return {
        operation: { interactionId: value.id },
        warnings,
        response: { timestamp: new Date(), modelId, headers },
      };
    },

    async doStatus(options) {
      const interactionId = interactionIdOf(options.operation);
      const { value, headers } = await callGoogle(
        `${INTERACTIONS_URL}/${encodeURIComponent(interactionId)}`,
        interactionSchema,
        options,
      );
      const response = { timestamp: new Date(), modelId, headers };

      if (value.status === "in_progress") return { status: "pending", response };

      const output = (value.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []);
      const video = output.find((c) => c.type === "video" && c.uri);
      if (value.status === "completed" && video?.uri) {
        // The file can still be processing after the render itself is done.
        const { state } = await geminiFile(video.uri, options);
        if (state === "FAILED") return { status: "error", error: "Gemini could not save the video.", response };
        if (state !== "ACTIVE") return { status: "pending", response };
        const mediaType = video.mime_type ?? "video/mp4";
        return { status: "completed", videos: [{ type: "url", url: video.uri, mediaType }], warnings: [], response };
      }

      // Safety blocks and quota limits also land here, sometimes explained only in text.
      const reason =
        value.errors?.map((e) => e.message).filter(Boolean).join(" ") ||
        output.map((c) => c.text).filter(Boolean).join(" ") ||
        "No reason given.";
      return { status: "error", error: `Gemini made no video (${value.status}). ${reason}`, response };
    },
  };
}

/** The id Google keeps a render under. Extending the video later refers to it. */
export function interactionIdOf(operation: unknown) {
  return operationSchema.parse(operation).interactionId;
}

const operationSchema = z.object({ interactionId: z.string().min(1) });

const interactionSchema = z.object({
  id: z.string().nullish(),
  status: z.string(),
  errors: z.array(z.object({ message: z.string().nullish() })).nullish(),
  steps: z
    .array(
      z.object({
        type: z.string(),
        content: z
          .array(
            z.object({
              type: z.string(),
              text: z.string().nullish(),
              uri: z.string().nullish(),
              mime_type: z.string().nullish(),
            }),
          )
          .nullish(),
      }),
    )
    .nullish(),
});

function toInputPart(file: VideoModelV4File) {
  const type = file.mediaType?.startsWith("video/") ? "video" : "image";
  if (file.type === "url") return { type, uri: file.url };
  const data = typeof file.data === "string" ? file.data : Buffer.from(file.data).toString("base64");
  return { type, data, mime_type: file.mediaType };
}

/** "1280x720" and "720x1280" are both Google's "720p". */
function resolutionTier(size: string) {
  const short = Math.min(...size.split("x").map(Number));
  return short === 2160 ? "4k" : `${short}p`;
}
