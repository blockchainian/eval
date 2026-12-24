'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import {
  ApiRequestError,
  reportEvent,
  sendHostMessage,
  toggleCommunitySubscription,
} from '@/lib/api/client';

const toggleSubscriptionSchema = z.object({
  slug: z.string().trim().min(1).optional(),
  subscribed: z.boolean(),
});

const contactHostSchema = z.object({
  slug: z.string().trim().min(1).optional(),
  message: z.string().trim().min(1, 'Please enter a message for the host.'),
});

const reportEventSchema = z.object({
  slug: z.string().trim().min(1).optional(),
  reason: z
    .string()
    .trim()
    .min(1, 'Please provide a reason for reporting this event.'),
});

function getActionErrorMessage(error: unknown, fallbackMessage: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  return fallbackMessage;
}

export async function toggleSubscriptionAction(input: {
  slug?: string;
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
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
      parsed.data.subscribed,
    );

    revalidatePath('/');
    return { ok: true, isSubscribed: result.isSubscribed };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, 'Unable to update subscription.'),
    };
  }
}

export async function contactHostAction(input: {
  slug?: string;
  message: string;
}): Promise<{ ok: true; messageId: string } | { ok: false; error: string }> {
  const parsed = contactHostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please enter a message for the host.',
    };
  }

  try {
    const result = await sendHostMessage(
      parsed.data.message,
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
    );

    revalidatePath('/');
    return { ok: true, messageId: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, 'Unable to send message to the host.'),
    };
  }
}

export async function reportEventAction(input: {
  slug?: string;
  reason: string;
}): Promise<{ ok: true; reportId: string } | { ok: false; error: string }> {
  const parsed = reportEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please provide a reason for reporting this event.',
    };
  }

  try {
    const result = await reportEvent(
      parsed.data.reason,
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
    );

    revalidatePath('/');
    return { ok: true, reportId: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(error, 'Unable to submit event report.'),
    };
  }
}
