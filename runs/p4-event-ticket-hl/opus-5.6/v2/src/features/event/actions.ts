'use server';

import { z } from 'zod';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { ActionResult } from '@/types/action-result';

const MAX_TEXT_LENGTH = 2000;

const hostMessageSchema = z.object({
  eventSlug: eventSlugSchema,
  message: z
    .string()
    .trim()
    .min(1, 'Enter a message for the host.')
    .max(MAX_TEXT_LENGTH, `Keep your message under ${MAX_TEXT_LENGTH} characters.`),
});

const eventReportSchema = z.object({
  eventSlug: eventSlugSchema,
  reason: z
    .string()
    .trim()
    .min(1, 'Enter a reason for your report.')
    .max(MAX_TEXT_LENGTH, `Keep your reason under ${MAX_TEXT_LENGTH} characters.`),
});

export async function submitHostMessage(
  eventSlug: string,
  message: string,
): Promise<ActionResult> {
  return runEventMutation(hostMessageSchema, { eventSlug, message }, (hostMessage) =>
    sendHostMessage(hostMessage.message, hostMessage.eventSlug),
  );
}

export async function submitEventReport(
  eventSlug: string,
  reason: string,
): Promise<ActionResult> {
  return runEventMutation(eventReportSchema, { eventSlug, reason }, (eventReport) =>
    reportEvent(eventReport.reason, eventReport.eventSlug),
  );
}
