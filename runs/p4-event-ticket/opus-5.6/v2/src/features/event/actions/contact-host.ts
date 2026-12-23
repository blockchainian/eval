'use server';

import { z } from 'zod';
import { sendHostMessage } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { FormSubmissionState } from '@/types/mutation';

const messageSchema = z
  .string()
  .min(1, 'Please enter a message.')
  .max(2000, 'Please keep your message under 2,000 characters.');

export async function contactHost(
  _previousState: FormSubmissionState,
  formData: FormData,
): Promise<FormSubmissionState> {
  const submittedText = String(formData.get('message') ?? '').trim();
  const parsedMessage = messageSchema.safeParse(submittedText);

  if (!parsedMessage.success) {
    return { status: 'error', message: parsedMessage.error.issues[0].message, submittedText };
  }

  const result = await runEventMutation(() => sendHostMessage(parsedMessage.data));
  return { ...result, submittedText };
}
