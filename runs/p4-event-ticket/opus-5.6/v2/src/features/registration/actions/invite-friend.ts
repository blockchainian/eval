'use server';

import { z } from 'zod';
import { inviteFriendToEvent } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { FormSubmissionState } from '@/types/mutation';

const emailSchema = z.email('Please enter a valid email address.');

export async function inviteFriend(
  _previousState: FormSubmissionState,
  formData: FormData,
): Promise<FormSubmissionState> {
  const submittedText = String(formData.get('email') ?? '').trim();
  const parsedEmail = emailSchema.safeParse(submittedText);

  if (!parsedEmail.success) {
    return { status: 'error', message: parsedEmail.error.issues[0].message, submittedText };
  }

  const result = await runEventMutation(() => inviteFriendToEvent(parsedEmail.data));
  return { ...result, submittedText };
}
