'use server';

import { z } from 'zod';
import { runAction } from '@/lib/actions/run-action';
import { reportEvent as postEventReport, sendHostMessage } from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

const MAX_TEXT_LENGTH = 1000;

const messageSchema = z
  .string({ error: 'Please write a message for the host.' })
  .trim()
  .min(1, 'Please write a message for the host.')
  .max(MAX_TEXT_LENGTH, `Keep your message under ${MAX_TEXT_LENGTH} characters.`);

const reasonSchema = z
  .string({ error: 'Please describe why you are reporting this event.' })
  .trim()
  .min(1, 'Please describe why you are reporting this event.')
  .max(MAX_TEXT_LENGTH, `Keep your report under ${MAX_TEXT_LENGTH} characters.`);

export async function contactHost(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    messageSchema,
    formData.get('message'),
    (message) => sendHostMessage(message),
    'Your message has been sent to the host.',
  );
}

export async function reportEvent(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    reasonSchema,
    formData.get('reason'),
    (reason) => postEventReport(reason),
    'Thanks for letting us know. Our team will review this event.',
  );
}
