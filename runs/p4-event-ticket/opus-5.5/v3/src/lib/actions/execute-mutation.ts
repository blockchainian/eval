import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

const FALLBACK_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Validates `input` against `schema`, runs the mutation, and revalidates the
 * event page. Returns a serializable state that Client Components can render.
 */
export async function executeMutation<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  mutate: (data: z.output<Schema>) => Promise<string>,
): Promise<ActionState> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Invalid input.',
    };
  }

  let message: string;
  try {
    message = await mutate(parsed.data);
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof ApiRequestError ? error.message : FALLBACK_ERROR_MESSAGE,
    };
  }

  revalidatePath('/');
  return { status: 'success', message };
}
