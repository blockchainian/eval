'use server';

import { z } from 'zod';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';

const MAX_TEXT_LENGTH = 2000;

const hostMessageSchema = z
  .string('Message cannot be empty.')
  .trim()
  .min(1, 'Message cannot be empty.')
  .max(MAX_TEXT_LENGTH, `Message must be ${MAX_TEXT_LENGTH} characters or fewer.`);

const reportReasonSchema = z
  .string('Reason cannot be empty.')
  .trim()
  .min(1, 'Reason cannot be empty.')
  .max(MAX_TEXT_LENGTH, `Reason must be ${MAX_TEXT_LENGTH} characters or fewer.`);

export async function contactHost(message: string): Promise<ActionResult> {
  const parsedMessage = hostMessageSchema.safeParse(message);

  if (!parsedMessage.success) {
    return { status: 'error', message: parsedMessage.error.issues[0].message };
  }

  return runMutation(
    () => sendHostMessage(parsedMessage.data),
    'Message sent to the host.',
  );
}

export async function submitEventReport(reason: string): Promise<ActionResult> {
  const parsedReason = reportReasonSchema.safeParse(reason);

  if (!parsedReason.success) {
    return { status: 'error', message: parsedReason.error.issues[0].message };
  }

  return runMutation(() => reportEvent(parsedReason.data), 'Report submitted.');
}
