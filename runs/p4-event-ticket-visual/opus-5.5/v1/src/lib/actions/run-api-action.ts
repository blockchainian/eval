import 'server-only';

import { revalidatePath } from 'next/cache';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

export async function runApiAction(
  mutate: () => Promise<unknown>,
  successMessage: string,
): Promise<ActionResult> {
  try {
    await mutate();
  } catch (error) {
    const message =
      error instanceof ApiRequestError ? error.message : 'Something went wrong. Please try again.';
    return { status: 'error', message };
  }

  revalidatePath('/');
  return { status: 'success', message: successMessage };
}

export function rejectInput(message: string | undefined): ActionResult {
  return { status: 'error', message: message ?? 'Invalid input.' };
}
