import 'server-only';

import { revalidatePath } from 'next/cache';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action';

// Runs one mock API write, refreshes the event page, and reports API rejections to the caller.
export async function runMutation(mutate: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await mutate();
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}
