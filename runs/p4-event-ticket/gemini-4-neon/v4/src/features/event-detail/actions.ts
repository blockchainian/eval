'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError,
  reportEvent,
  sendHostMessage,
  toggleCommunitySubscription,
} from '@/lib/api/client';

const toggleSubscriptionSchema = z.object({
  slug: z.string().trim().min(1),
  subscribed: z.boolean(),
});

const contactHostSchema = z.object({
  slug: z.string().trim().min(1),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the host.')
    .max(2000, 'Message must be 2000 characters or fewer.'),
});

const reportEventSchema = z.object({
  slug: z.string().trim().min(1),
  reason: z
    .string()
    .trim()
    .min(1, 'Please describe the reason for reporting this event.')
    .max(2000, 'Reason must be 2000 characters or fewer.'),
});

export async function toggleSubscriptionAction(input: {
  slug: string;
  subscribed: boolean;
}): Promise<{ ok: true; isSubscribed: boolean } | { ok: false; error: string }> {
  const parsed = toggleSubscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid subscription request.',
    };
  }

  try {
    const result = await toggleCommunitySubscription(
      parsed.data.slug,
      parsed.data.subscribed,
    );
    revalidatePath('/');
    return { ok: true, isSubscribed: result.isSubscribed };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to update subscription.';
    return { ok: false, error: message };
  }
}

export async function sendHostMessageAction(input: {
  slug: string;
  message: string;
}): Promise<{ ok: true; messageId: string } | { ok: false; error: string }> {
  const parsed = contactHostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a message.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message, parsed.data.slug);
    revalidatePath('/');
    return { ok: true, messageId: result.entry.id };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to send message to the host.';
    return { ok: false, error: message };
  }
}

export async function reportEventAction(input: {
  slug: string;
  reason: string;
}): Promise<{ ok: true; reportId: string } | { ok: false; error: string }> {
  const parsed = reportEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a reason.',
    };
  }

  try {
    const result = await reportEvent(parsed.data.reason, parsed.data.slug);
    revalidatePath('/');
    return { ok: true, reportId: result.entry.id };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to submit event report.';
    return { ok: false, error: message };
  }
}
