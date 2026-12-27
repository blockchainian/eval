import 'server-only';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

// Validates a Server Action input, performs the write and refreshes the event page.
export async function runMutation<T>(
  inputSchema: z.ZodType<T>,
  input: unknown,
  mutate: (parsedInput: T) => Promise<unknown>,
): Promise<ActionResult> {
  const parsedInput = inputSchema.safeParse(input);
  if (!parsedInput.success) {
    return { ok: false, error: parsedInput.error.issues[0].message };
  }

  try {
    await mutate(parsedInput.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    console.error(error);
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { ok: true };
}
