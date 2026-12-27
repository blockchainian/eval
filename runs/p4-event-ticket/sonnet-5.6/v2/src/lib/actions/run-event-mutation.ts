import 'server-only';

import { revalidatePath } from 'next/cache';
import type { ZodType } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action';

// Validates untrusted Server Action input, performs the write and refreshes the event page.
export async function runEventMutation<T>(
  mutationSchema: ZodType<T>,
  mutationInput: unknown,
  mutateEvent: (parsedInput: T) => Promise<unknown>,
): Promise<ActionResult> {
  const parsedMutation = mutationSchema.safeParse(mutationInput);
  if (!parsedMutation.success) {
    return { ok: false, error: parsedMutation.error.issues[0].message };
  }

  try {
    await mutateEvent(parsedMutation.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}
