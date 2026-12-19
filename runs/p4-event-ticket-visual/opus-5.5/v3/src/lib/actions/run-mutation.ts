import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/lib/actions/action-result';

/**
 * Validates `input` with `schema`, runs the API mutation, and refreshes `/`.
 * Validation and API errors come back as an error result instead of throwing.
 */
export async function runMutation<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  mutate: (data: z.output<Schema>) => Promise<string>,
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  try {
    const message = await mutate(parsed.data);
    revalidatePath('/');
    return { status: 'success', message };
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { status: 'error', message: error.message };
    }

    throw error;
  }
}
