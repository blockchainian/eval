import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

/**
 * Validates `input` with `schema`, runs the mutation, and revalidates `/`.
 * Validation and API failures become an error state instead of throwing.
 */
export async function runAction<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutate: (value: T) => Promise<unknown>,
  successMessage: string | ((value: T) => string),
): Promise<ActionState> {
  const parsed = schema.safeParse(input);
  const rawValue = typeof input === 'string' ? input : undefined;

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Invalid input.',
      value: rawValue,
    };
  }

  try {
    await mutate(parsed.data);
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Something went wrong. Please try again.';

    return { status: 'error', message, value: rawValue };
  }

  revalidatePath('/');

  const message =
    typeof successMessage === 'function' ? successMessage(parsed.data) : successMessage;

  return { status: 'success', message };
}
