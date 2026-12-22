'use server';

import { z } from 'zod';
import { reportEvent } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { FormSubmissionState } from '@/types/mutation';

const reasonSchema = z
  .string()
  .min(1, 'Please enter a reason.')
  .max(2000, 'Please keep your reason under 2,000 characters.');

export async function submitEventReport(
  _previousState: FormSubmissionState,
  formData: FormData,
): Promise<FormSubmissionState> {
  const submittedText = String(formData.get('reason') ?? '').trim();
  const parsedReason = reasonSchema.safeParse(submittedText);

  if (!parsedReason.success) {
    return { status: 'error', message: parsedReason.error.issues[0].message, submittedText };
  }

  const result = await runEventMutation(() => reportEvent(parsedReason.data));
  return { ...result, submittedText };
}
