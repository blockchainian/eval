import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { MutationResult, TextFormState } from '@/types/mutation';

const UNEXPECTED_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/** Validates untrusted input, sends it to the API, then refreshes the event page. */
export async function runMutation<Input>(
  inputSchema: z.ZodType<Input>,
  untrustedInput: unknown,
  sendToApi: (input: Input) => Promise<unknown>,
): Promise<MutationResult> {
  const parsedInput = inputSchema.safeParse(untrustedInput);
  if (!parsedInput.success) {
    return { ok: false, errorMessage: parsedInput.error.issues[0].message };
  }

  try {
    await sendToApi(parsedInput.data);
  } catch (error) {
    const isRejectedInput = error instanceof ApiRequestError && error.status < 500;
    if (isRejectedInput) {
      return { ok: false, errorMessage: error.message };
    }

    console.error(error);
    return { ok: false, errorMessage: UNEXPECTED_ERROR_MESSAGE };
  }

  revalidatePath('/');
  return { ok: true };
}

/** Reports a mutation as form state, keeping the submitted text so a failed form can restore it. */
export function toTextFormState(
  mutationResult: MutationResult,
  submittedText: FormDataEntryValue | null,
): TextFormState {
  const text = typeof submittedText === 'string' ? submittedText : '';

  if (mutationResult.ok) {
    return { status: 'success', submittedText: text };
  }

  return {
    status: 'error',
    submittedText: text,
    errorMessage: mutationResult.errorMessage,
  };
}
