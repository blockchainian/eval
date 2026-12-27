import type { ActionResult } from '@/types/action-result';

/** Turns a rejected Server Action call, such as a lost connection, into an error result. */
export async function settleAction(
  pendingAction: Promise<ActionResult>,
): Promise<ActionResult> {
  try {
    return await pendingAction;
  } catch {
    return { status: 'error', message: 'Something went wrong. Please try again.' };
  }
}
