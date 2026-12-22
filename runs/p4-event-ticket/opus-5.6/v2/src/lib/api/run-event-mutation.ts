import 'server-only';

import { revalidatePath } from 'next/cache';
import { ApiRequestError } from '@/lib/api/client';
import type { MutationResult } from '@/types/mutation';

/** Runs an API write, refreshes the event page, and turns failures into a displayable result. */
export async function runEventMutation(
  sendMutation: () => Promise<unknown>,
): Promise<MutationResult> {
  try {
    await sendMutation();
  } catch (error) {
    if (error instanceof ApiRequestError && error.status < 500) {
      return { status: 'error', message: error.message };
    }

    console.error('Event mutation failed', error);
    return { status: 'error', message: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { status: 'success' };
}
