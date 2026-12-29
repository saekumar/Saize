import {
  APICallError,
  type Experimental_VideoModelV4 as VideoModelV4,
  type Experimental_VideoModelV4File as VideoModelV4File,
  type SharedV4Warning,
} from "@ai-sdk/provider";
import { z } from "zod";

const API_URL = "https://generativelanguage.googleapis.com/v1beta";
const INTERACTIONS_URL = `${API_URL}/interactions`;

/**
 * Gemini Omni as an AI SDK video model. The SDK's Google provider only covers
 * Veo (shut down in the Gemini API in October 2026), so this implements the
 * start/status half of the SDK's video interface on Google's Interactions API.
 * Docs: https://ai.google.dev/gemini-api/docs/omni
 */
export function geminiOmni(modelId: string, apiKey: string | undefined): VideoModelV4 {
  return {
    specificationVersion: "v4",
    provider: "google.interactions",
    modelId,
    maxVideosPerCall: 1,

    async doStart(options) {
      const warnings: SharedV4Warning[] = [];
      const firstFrame = options.frameImages?.find((f) => f.frameType === "first_frame")?.image ?? options.image;
      const lastFrame = options.frameImages?.find((f) => f.frameType === "last_frame")?.image;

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

      const { value, headers } = await callGoogle(INTERACTIONS_URL, interactionSchema, apiKey, options, {
        model: modelId,
        background: true,
        input: [
          ...[firstFrame, lastFrame].filter((image) => image != null).map(toImagePart),
          { type: "text", text: text.filter(Boolean).join("\n\n") },
        ],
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
      const { interactionId } = operationSchema.parse(options.operation);
      const { value, headers } = await callGoogle(
        `${INTERACTIONS_URL}/${encodeURIComponent(interactionId)}`,
        interactionSchema,
        apiKey,
        options,
      );
      const response = { timestamp: new Date(), modelId, headers };

      if (value.status === "in_progress") return { status: "pending", response };

      const output = (value.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []);
      const video = output.find((c) => c.type === "video" && (c.uri || c.data));
      if (value.status === "completed" && video) {
        const mediaType = video.mime_type ?? "video/mp4";
        if (video.uri) {
          // The file can still be processing after the render itself is done.
          const state = await fileState(video.uri, apiKey, options);
          if (state === "FAILED") return { status: "error", error: "Gemini could not save the video.", response };
          if (state !== "ACTIVE") return { status: "pending", response };
          return { status: "completed", videos: [{ type: "url", url: video.uri, mediaType }], warnings: [], response };
        }
        if (video.data) {
          return { status: "completed", videos: [{ type: "base64", data: video.data, mediaType }], warnings: [], response };
        }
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

/** True for files stored by Google, which only open with our API key. */
export function isGeminiFile(url: string) {
  return url.startsWith(`${API_URL}/files/`);
}

/** Fetches a generated file. Only ever sends the key to Google's own API. */
export function downloadGeminiFile(url: string, options: { range: string | null; signal: AbortSignal }) {
  if (!isGeminiFile(url)) throw new Error("Not a Gemini file.");
  return fetch(url, {
    headers: {
      "x-goog-api-key": process.env.GEMINI_API_KEY ?? "",
      ...(options.range && { range: options.range }),
    },
    signal: options.signal,
    cache: "no-store",
  });
}

async function fileState(uri: string, apiKey: string | undefined, options: CallOptions) {
  const id = /\/files\/([\w-]+)/.exec(uri)?.[1];
  if (!id) throw new Error("Gemini returned a video link we don't recognise.");
  const { value } = await callGoogle(`${API_URL}/files/${id}`, fileSchema, apiKey, options);
  return value.state;
}

const fileSchema = z.object({ state: z.string() });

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
              data: z.string().nullish(),
              uri: z.string().nullish(),
              mime_type: z.string().nullish(),
            }),
          )
          .nullish(),
      }),
    )
    .nullish(),
});

type CallOptions = { headers?: Record<string, string | undefined>; abortSignal?: AbortSignal };

/** POSTs when a body is given, otherwise GETs. The key goes in a header, never in the URL. */
async function callGoogle<T>(
  url: string,
  schema: z.ZodType<T>,
  apiKey: string | undefined,
  options: CallOptions,
  body?: unknown,
) {
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set.");

  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "x-goog-api-key": apiKey, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: options.abortSignal,
    cache: "no-store",
  });
  const responseBody = await res.text();
  if (!res.ok) {
    throw new APICallError({
      message: googleErrorMessage(responseBody) ?? `Gemini returned HTTP ${res.status}.`,
      url,
      requestBodyValues: {},
      statusCode: res.status,
      responseBody,
    });
  }
  return {
    value: schema.parse(JSON.parse(responseBody)),
    headers: Object.fromEntries(res.headers),
  };
}

function googleErrorMessage(body: string) {
  try {
    const message: unknown = JSON.parse(body)?.error?.message;
    return typeof message === "string" ? message : undefined;
  } catch {
    return undefined;
  }
}

function toImagePart(image: VideoModelV4File) {
  if (image.type === "url") return { type: "image", uri: image.url };
  const data = typeof image.data === "string" ? image.data : Buffer.from(image.data).toString("base64");
  return { type: "image", data, mime_type: image.mediaType };
}

/** "1280x720" and "720x1280" are both Google's "720p". */
function resolutionTier(size: string) {
  return `${Math.min(...size.split("x").map(Number))}p`;
}
