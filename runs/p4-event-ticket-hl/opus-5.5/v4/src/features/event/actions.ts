'use server';

import { z } from 'zod';
import type { ActionState } from '@/lib/actions/action-state';
import { runMutation } from '@/lib/actions/run-mutation';
import { reportEvent as submitEventReport, sendHostMessage } from '@/lib/api/client';

const MAX_TEXT_LENGTH = 1000;

const contactHostSchema = z.object({
  message: z
    .string({ error: 'Please enter a message.' })
    .trim()
    .min(1, { error: 'Please enter a message.' })
    .max(MAX_TEXT_LENGTH, {
      error: `Please keep your message under ${MAX_TEXT_LENGTH} characters.`,
    }),
});

const reportSchema = z.object({
  reason: z
    .string({ error: 'Please enter a reason.' })
    .trim()
    .min(1, { error: 'Please enter a reason.' })
    .max(MAX_TEXT_LENGTH, {
      error: `Please keep your reason under ${MAX_TEXT_LENGTH} characters.`,
    }),
});

export async function contactHost(formData: FormData): Promise<ActionState> {
  return runMutation(
    contactHostSchema,
    { message: formData.get('message') ?? undefined },
    async ({ message }) => {
      await sendHostMessage(message);
      return 'Your message has been sent to the host.';
    },
  );
}

export async function reportEvent(formData: FormData): Promise<ActionState> {
  return runMutation(
    reportSchema,
    { reason: formData.get('reason') ?? undefined },
    async ({ reason }) => {
      await submitEventReport(reason);
      return 'Thanks, your report has been submitted.';
    },
  );
}
