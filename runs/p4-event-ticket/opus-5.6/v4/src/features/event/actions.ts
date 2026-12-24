'use server';

import { z } from 'zod';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import { submitTextField } from '@/lib/api/mutation';
import type { SubmissionState } from '@/types/action';

const MAX_TEXT_LENGTH = 2000;

const hostMessageSchema = z
  .string()
  .trim()
  .min(1, 'Message cannot be empty.')
  .max(MAX_TEXT_LENGTH, `Message must be ${MAX_TEXT_LENGTH} characters or fewer.`);

const reportReasonSchema = z
  .string()
  .trim()
  .min(1, 'Reason cannot be empty.')
  .max(MAX_TEXT_LENGTH, `Reason must be ${MAX_TEXT_LENGTH} characters or fewer.`);

export async function contactHost(
  _previous: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  return submitTextField(formData, 'message', hostMessageSchema, (message) =>
    sendHostMessage(message),
  );
}

export async function submitEventReport(
  _previous: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  return submitTextField(formData, 'reason', reportReasonSchema, (reason) =>
    reportEvent(reason),
  );
}
