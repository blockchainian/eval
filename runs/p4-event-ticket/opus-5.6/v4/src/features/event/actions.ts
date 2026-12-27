'use server';

import { z } from 'zod';
import { runEventMutation } from '@/lib/actions/run-event-mutation';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

const MAX_FEEDBACK_LENGTH = 2000;

const hostMessageSchema = z.object({
  message: z
    .string({ error: 'Message cannot be empty.' })
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(MAX_FEEDBACK_LENGTH, `Message must be ${MAX_FEEDBACK_LENGTH} characters or fewer.`),
});

const eventReportSchema = z.object({
  reason: z
    .string({ error: 'Reason cannot be empty.' })
    .trim()
    .min(1, 'Reason cannot be empty.')
    .max(MAX_FEEDBACK_LENGTH, `Reason must be ${MAX_FEEDBACK_LENGTH} characters or fewer.`),
});

export async function contactHostAction(formData: FormData): Promise<ActionResult> {
  return runEventMutation(
    hostMessageSchema,
    { message: formData.get('message') },
    ({ message }) => sendHostMessage(message),
  );
}

export async function reportEventAction(formData: FormData): Promise<ActionResult> {
  return runEventMutation(
    eventReportSchema,
    { reason: formData.get('reason') },
    ({ reason }) => reportEvent(reason),
  );
}
