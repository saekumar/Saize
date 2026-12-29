import { logger, task } from "@trigger.dev/sdk";

/** Smallest possible task, to prove Trigger.dev can run code from this project. */
export const helloWorld = task({
  id: "hello-world",
  run: async (payload: { name: string }) => {
    logger.info("Saying hello", { name: payload.name });
    return { message: `Hello ${payload.name}, from Saize!` };
  },
});
