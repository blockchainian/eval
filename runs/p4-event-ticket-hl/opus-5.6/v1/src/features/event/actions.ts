'use server';

import { z } from 'zod';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { mutateEventPage } from '@/lib/api/mutate-event-page';
import type { MutationResult } from '@/types/mutation-result';

const hostMessageSchema = z.object({
  eventSlug: eventSlugSchema,
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(2000, 'Message must be 2,000 characters or fewer.'),
});

const eventReportSchema = z.object({
  eventSlug: eventSlugSchema,
  reason: z
    .string()
    .trim()
    .min(1, 'Reason cannot be empty.')
    .max(2000, 'Reason must be 2,000 characters or fewer.'),
});

export async function contactHostAction(
  _previousResult: MutationResult,
  formData: FormData,
): Promise<MutationResult> {
  const submittedText = String(formData.get('message') ?? '');
  const parsedMessage = hostMessageSchema.safeParse({
    eventSlug: formData.get('eventSlug'),
    message: submittedText,
  });
  if (!parsedMessage.success) {
    return {
      status: 'error',
      errorMessage: parsedMessage.error.issues[0].message,
      submittedText,
    };
  }

  const { eventSlug, message } = parsedMessage.data;
  const result = await mutateEventPage(() => sendHostMessage(message, eventSlug));
  return result.status === 'error' ? { ...result, submittedText } : result;
}

export async function reportEventAction(
  _previousResult: MutationResult,
  formData: FormData,
): Promise<MutationResult> {
  const submittedText = String(formData.get('reason') ?? '');
  const parsedReport = eventReportSchema.safeParse({
    eventSlug: formData.get('eventSlug'),
    reason: submittedText,
  });
  if (!parsedReport.success) {
    return {
      status: 'error',
      errorMessage: parsedReport.error.issues[0].message,
      submittedText,
    };
  }

  const { eventSlug, reason } = parsedReport.data;
  const result = await mutateEventPage(() => reportEvent(reason, eventSlug));
  return result.status === 'error' ? { ...result, submittedText } : result;
}
