'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  reportEvent,
  sendHostMessage,
  toggleCommunitySubscription,
} from '@/lib/api/client';

const subscriptionSchema = z.boolean();

const hostMessageSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a message for the host.');

const reportReasonSchema = z
  .string()
  .trim()
  .min(1, 'Please provide a reason for reporting this event.');

export async function toggleSubscriptionAction(
  subscribed: boolean,
): Promise<{ ok: true; isSubscribed: boolean } | { ok: false; error: string }> {
  const parsed = subscriptionSchema.safeParse(subscribed);

  if (!parsed.success) {
    return {
      ok: false,
      error: 'Invalid subscription state.',
    };
  }

  try {
    const response = await toggleCommunitySubscription(undefined, parsed.data);
    revalidatePath('/');

    return {
      ok: true,
      isSubscribed: response.isSubscribed,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to update subscription.',
    };
  }
}

export async function contactHostAction(
  message: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = hostMessageSchema.safeParse(message);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please enter a message for the host.',
    };
  }

  try {
    await sendHostMessage(parsed.data);
    revalidatePath('/');

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to send your message to the host.',
    };
  }
}

export async function reportEventAction(
  reason: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = reportReasonSchema.safeParse(reason);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please provide a reason for reporting this event.',
    };
  }

  try {
    await reportEvent(parsed.data);
    revalidatePath('/');

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to submit your report.',
    };
  }
}
