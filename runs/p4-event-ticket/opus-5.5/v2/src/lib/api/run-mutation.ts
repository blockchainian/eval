import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

/**
 * Validates untrusted action input, runs the API write and refreshes the event page.
 * API rejections come back as a readable error instead of throwing to the client.
 */
export async function runMutation<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  write: (data: z.output<Schema>) => Promise<unknown>,
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  try {
    await write(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}
