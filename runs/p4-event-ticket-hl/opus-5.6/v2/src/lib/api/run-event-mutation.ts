import 'server-only';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

const UNEXPECTED_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Validates untrusted Server Action input, runs the mutation, and refreshes the
 * event page. Expected failures become user-facing messages; others are logged.
 */
export async function runEventMutation<Input>(
  inputSchema: z.ZodType<Input>,
  untrustedInput: unknown,
  mutate: (input: Input) => Promise<unknown>,
): Promise<ActionResult> {
  const parsedInput = inputSchema.safeParse(untrustedInput);

  if (!parsedInput.success) {
    return {
      status: 'error',
      message: parsedInput.error.issues[0]?.message ?? UNEXPECTED_ERROR_MESSAGE,
    };
  }

  try {
    await mutate(parsedInput.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status < 500) {
      return { status: 'error', message: error.message };
    }

    console.error('Event mutation failed', error);
    return { status: 'error', message: UNEXPECTED_ERROR_MESSAGE };
  }

  revalidatePath('/');
  return { status: 'success' };
}
