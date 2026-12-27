'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError,
  reportEvent,
  sendHostMessage,
  toggleCommunitySubscription,
} from '@/lib/api/client';

const hostMessageSchema = z
  .string()
  .trim()
  .min(1, 'Message cannot be empty.')
  .max(2000, 'Message must be under 2000 characters.');

const reportReasonSchema = z
  .string()
  .trim()
  .min(1, 'Reason cannot be empty.')
  .max(2000, 'Reason must be under 2000 characters.');

export type SubscriptionActionResult =
  | { ok: true; isSubscribed: boolean }
  | { ok: false; error: string };

export type FeedbackActionResult =
  | { ok: true; entryId: string }
  | { ok: false; error: string };

export async function toggleSubscriptionAction(
  subscribed?: boolean,
): Promise<SubscriptionActionResult> {
  const parsed = z.boolean().optional().safeParse(subscribed);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription state.' };
  }

  try {
    const result = await toggleCommunitySubscription(undefined, parsed.data);
    revalidatePath('/');
    return { ok: true, isSubscribed: result.isSubscribed };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to update subscription right now.';
    return { ok: false, error: message };
  }
}

export async function contactHostAction(
  rawMessage: string,
): Promise<FeedbackActionResult> {
  const parsed = hostMessageSchema.safeParse(rawMessage);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Message cannot be empty.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data);
    revalidatePath('/');
    return { ok: true, entryId: result.entry.id };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to send your message right now.';
    return { ok: false, error: message };
  }
}

export async function reportEventAction(
  rawReason: string,
): Promise<FeedbackActionResult> {
  const parsed = reportReasonSchema.safeParse(rawReason);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Reason cannot be empty.',
    };
  }

  try {
    const result = await reportEvent(parsed.data);
    revalidatePath('/');
    return { ok: true, entryId: result.entry.id };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to submit your report right now.';
    return { ok: false, error: message };
  }
}
