'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ActionResult } from '@/lib/actions/action-result';
import { ApiRequestError, reportEvent, sendHostMessage } from '@/lib/api/client';

const hostMessageSchema = z
  .string()
  .trim()
  .min(1, 'Enter a message for the host.')
  .max(2000, 'Keep the message under 2000 characters.');

const reportReasonSchema = z
  .string()
  .trim()
  .min(1, 'Enter a reason for the report.')
  .max(2000, 'Keep the reason under 2000 characters.');

export async function submitHostMessage(message: string): Promise<ActionResult> {
  const parsed = hostMessageSchema.safeParse(message);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    await sendHostMessage(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}

export async function submitEventReport(reason: string): Promise<ActionResult> {
  const parsed = reportReasonSchema.safeParse(reason);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    await reportEvent(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}
