import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

/** Validates untrusted input, runs the API mutation, and refreshes the event page. */
export async function runEventMutation<Input>(
  inputSchema: z.ZodType<Input>,
  untrustedInput: unknown,
  mutateEvent: (input: Input) => Promise<unknown>,
): Promise<ActionResult> {
  const parsedInput = inputSchema.safeParse(untrustedInput);
  if (!parsedInput.success) {
    return { status: 'error', message: parsedInput.error.issues[0].message };
  }

  try {
    await mutateEvent(parsedInput.data);
  } catch (error) {
    console.error('Event mutation failed', error);
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Something went wrong. Please try again.';
    return { status: 'error', message };
  }

  revalidatePath('/');
  return { status: 'success' };
}
