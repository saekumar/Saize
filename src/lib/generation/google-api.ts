import { APICallError } from "@ai-sdk/provider";
import type { z } from "zod";

export const GOOGLE_API = "https://generativelanguage.googleapis.com/v1beta";

export type CallOptions = { abortSignal?: AbortSignal };

export function googleKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set.");
  return key;
}

/** POSTs when a body is given, otherwise GETs. The key goes in a header, never in the URL. */
export async function callGoogle<T>(url: string, schema: z.ZodType<T>, options: CallOptions, body?: unknown) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "x-goog-api-key": googleKey(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: options.abortSignal,
    cache: "no-store",
  });
  const responseBody = await res.text();
  if (!res.ok) {
    throw new APICallError({
      message: errorMessage(responseBody) ?? `Gemini returned HTTP ${res.status}.`,
      url,
      requestBodyValues: {},
      statusCode: res.status,
      responseBody,
    });
  }
  return { value: schema.parse(JSON.parse(responseBody)), headers: Object.fromEntries(res.headers) };
}

function errorMessage(body: string) {
  try {
    const message: unknown = JSON.parse(body)?.error?.message;
    return typeof message === "string" ? message : undefined;
  } catch {
    return undefined;
  }
}
