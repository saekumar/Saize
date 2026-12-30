import { ffmpeg } from "@trigger.dev/build/extensions/core";
import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  project: "proj_qbbafwriaesvzfvednto",
  dirs: ["./src/trigger"],
  /** Longest a single run may use compute, in seconds. */
  maxDuration: 300,
  /** For make-light-copy. */
  build: { extensions: [ffmpeg()] },
});
