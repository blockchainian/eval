import 'server-only';

import { revalidatePath } from 'next/cache';
import { ApiRequestError } from '@/lib/api/client';
import type { MutationResult } from '@/types/mutation-result';

/** Runs an API write, refreshes the event page, and reports failures as displayable text. */
export async function mutateEventPage(
  writeToApi: () => Promise<unknown>,
): Promise<MutationResult> {
  try {
    await writeToApi();
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { status: 'error', errorMessage: error.message };
    }

    console.error('Event page mutation failed.', error);
    return { status: 'error', errorMessage: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { status: 'success' };
}
