'use server';

import { z } from 'zod';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { runMutation, toTextFormState } from '@/lib/api/run-mutation';
import type { TextFormState } from '@/types/mutation';

const hostMessageSchema = z.object({
  eventSlug: eventSlugSchema,
  message: z
    .string('Message cannot be empty.')
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(2000, 'Message must be 2,000 characters or fewer.'),
});

const eventReportSchema = z.object({
  eventSlug: eventSlugSchema,
  reason: z
    .string('Reason cannot be empty.')
    .trim()
    .min(1, 'Reason cannot be empty.')
    .max(2000, 'Reason must be 2,000 characters or fewer.'),
});

export async function contactHostAction(
  _previousState: TextFormState,
  formData: FormData,
): Promise<TextFormState> {
  const result = await runMutation(
    hostMessageSchema,
    Object.fromEntries(formData),
    ({ eventSlug, message }) => sendHostMessage(message, eventSlug),
  );

  return toTextFormState(result, formData.get('message'));
}

export async function reportEventAction(
  _previousState: TextFormState,
  formData: FormData,
): Promise<TextFormState> {
  const result = await runMutation(
    eventReportSchema,
    Object.fromEntries(formData),
    ({ eventSlug, reason }) => reportEvent(reason, eventSlug),
  );

  return toTextFormState(result, formData.get('reason'));
}
