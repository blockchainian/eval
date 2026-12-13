'use server';

import { z } from 'zod';
import { reportEvent as reportEventApi, sendHostMessage } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';

const messageSchema = z
  .string()
  .trim()
  .min(1, 'Please write a message for the host.')
  .max(1000, 'Keep your message under 1,000 characters.');

const reasonSchema = z
  .string()
  .trim()
  .min(1, 'Please tell us why you are reporting this event.')
  .max(1000, 'Keep your report under 1,000 characters.');

export async function contactHost(message: string): Promise<ActionResult> {
  return runMutation(messageSchema, message, (value) => sendHostMessage(value));
}

export async function reportEvent(reason: string): Promise<ActionResult> {
  return runMutation(reasonSchema, reason, (value) => reportEventApi(value));
}
