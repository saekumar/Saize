/** Trigger.dev tag that records which signed-in user a render belongs to. */
export function ownerTag(userId: string) {
  return `user:${userId}`;
}
