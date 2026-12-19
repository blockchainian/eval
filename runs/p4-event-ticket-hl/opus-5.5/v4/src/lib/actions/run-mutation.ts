import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import type { ActionState } from '@/lib/actions/action-state';
import { ApiRequestError } from '@/lib/api/client';

const FALLBACK_ERROR = 'Something went wrong. Please try again.';

/**
 * Validates `input` with `schema`, runs the mock-API mutation, and refreshes
 * the event page. Validation and API failures come back as an error state
 * instead of throwing, so forms can render them inline.
 */
export async function runMutation<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  mutate: (data: z.output<Schema>) => Promise<string>,
): Promise<ActionState> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? FALLBACK_ERROR,
    };
  }

  let message: string;
  try {
    message = await mutate(parsed.data);
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof ApiRequestError ? error.message : FALLBACK_ERROR,
    };
  }

  revalidatePath('/');
  return { status: 'success', message };
}
