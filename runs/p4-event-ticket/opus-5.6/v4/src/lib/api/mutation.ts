import 'server-only';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiRequestError } from '@/lib/api/client';
import type { ActionResult, SubmissionState } from '@/types/action';

const UNEXPECTED_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/** Validates untrusted action input, runs the mutation, and refreshes the event page. */
export async function runMutation<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  mutate: (validInput: z.output<Schema>) => Promise<unknown>,
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? UNEXPECTED_ERROR_MESSAGE,
    };
  }

  try {
    await mutate(parsed.data);
  } catch (error) {
    const message =
      error instanceof ApiRequestError ? error.message : UNEXPECTED_ERROR_MESSAGE;
    return { ok: false, message };
  }

  revalidatePath('/');
  return { ok: true };
}

/** Runs a mutation from a single-field form, keeping the submitted text when it is rejected. */
export async function submitTextField(
  formData: FormData,
  fieldName: string,
  schema: z.ZodType<string>,
  mutate: (text: string) => Promise<unknown>,
): Promise<SubmissionState> {
  const submitted = formData.get(fieldName);
  const submittedText = typeof submitted === 'string' ? submitted : '';

  const result = await runMutation(schema, submittedText, mutate);
  if (!result.ok) {
    return { status: 'error', message: result.message, submittedText };
  }

  return { status: 'success' };
}
