import 'server-only';

import { revalidatePath } from 'next/cache';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

/** Runs an API write, refreshes the event page, and turns failures into a displayable result. */
export async function runMutation(
  mutate: () => Promise<unknown>,
  successMessage: string,
): Promise<ActionResult> {
  try {
    await mutate();
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { status: 'error', message: error.message };
    }

    console.error('Mutation failed', error);
    return { status: 'error', message: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { status: 'success', message: successMessage };
}
