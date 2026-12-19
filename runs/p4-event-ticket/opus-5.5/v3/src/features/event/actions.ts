'use server';

import { z } from 'zod';
import { executeMutation } from '@/lib/actions/execute-mutation';
import { reportEvent as submitEventReport, sendHostMessage } from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

const MAX_TEXT_LENGTH = 1000;

const contactHostSchema = z.object({
  message: z
    .string({ error: 'Write a message for the host.' })
    .trim()
    .min(1, 'Write a message for the host.')
    .max(MAX_TEXT_LENGTH, `Keep your message under ${MAX_TEXT_LENGTH} characters.`),
});

const reportEventSchema = z.object({
  reason: z
    .string({ error: 'Tell us why you are reporting this event.' })
    .trim()
    .min(1, 'Tell us why you are reporting this event.')
    .max(MAX_TEXT_LENGTH, `Keep your reason under ${MAX_TEXT_LENGTH} characters.`),
});

export async function contactHost(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return executeMutation(contactHostSchema, Object.fromEntries(formData), async ({ message }) => {
    await sendHostMessage(message);
    return 'Your message has been sent to the host.';
  });
}

export async function reportEvent(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return executeMutation(reportEventSchema, Object.fromEntries(formData), async ({ reason }) => {
    await submitEventReport(reason);
    return 'Thanks. Your report has been submitted.';
  });
}
