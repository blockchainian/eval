'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getApiErrorMessage, reportEvent, sendHostMessage } from '@/lib/api/client';
import type { SubmissionState } from '@/types/action';

const hostMessageSchema = z
  .string()
  .trim()
  .min(1, 'Message cannot be empty.')
  .max(2000, 'Message must be 2,000 characters or fewer.');

const reportReasonSchema = z
  .string()
  .trim()
  .min(1, 'Reason cannot be empty.')
  .max(2000, 'Reason must be 2,000 characters or fewer.');

export async function sendHostMessageAction(
  _previousState: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  const submittedText = String(formData.get('message') ?? '');
  const parsedMessage = hostMessageSchema.safeParse(submittedText);

  if (!parsedMessage.success) {
    return { status: 'error', message: parsedMessage.error.issues[0].message, submittedText };
  }

  try {
    await sendHostMessage(parsedMessage.data);
  } catch (error) {
    return { status: 'error', message: getApiErrorMessage(error), submittedText };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Your message has been sent to the host.' };
}

export async function reportEventAction(
  _previousState: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  const submittedText = String(formData.get('reason') ?? '');
  const parsedReason = reportReasonSchema.safeParse(submittedText);

  if (!parsedReason.success) {
    return { status: 'error', message: parsedReason.error.issues[0].message, submittedText };
  }

  try {
    await reportEvent(parsedReason.data);
  } catch (error) {
    return { status: 'error', message: getApiErrorMessage(error), submittedText };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Your report has been submitted.' };
}
