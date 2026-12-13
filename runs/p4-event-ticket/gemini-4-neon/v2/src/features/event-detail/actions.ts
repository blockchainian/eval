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

const subscriptionSchema = z.object({
  slug: z.string().min(1).default(DEFAULT_EVENT_SLUG),
  subscribed: z.boolean().optional(),
});

const contactHostSchema = z.object({
  slug: z.string().min(1).default(DEFAULT_EVENT_SLUG),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the host.')
    .max(2000, 'Message must be 2,000 characters or fewer.'),
});

const reportEventSchema = z.object({
  slug: z.string().min(1).default(DEFAULT_EVENT_SLUG),
  reason: z
    .string()
    .trim()
    .min(1, 'Please tell us why you are reporting this event.')
    .max(2000, 'Report details must be 2,000 characters or fewer.'),
});

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function toggleSubscription(input: {
  slug?: string;
  subscribed?: boolean;
}): Promise<ActionResult<{ isSubscribed: boolean }>> {
  const parsed = subscriptionSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription request.' };
  }

  try {
    const result = await toggleCommunitySubscription(
      parsed.data.slug,
      parsed.data.subscribed,
    );

    revalidatePath('/');

    return { ok: true, data: { isSubscribed: result.isSubscribed } };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not update subscription. Please try again.';

    return { ok: false, error: message };
  }
}

export async function submitHostMessage(input: {
  slug?: string;
  message: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = contactHostSchema.safeParse(input);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid message.';
    return { ok: false, error: firstIssue };
  }

  try {
    const result = await sendHostMessage(parsed.data.message, parsed.data.slug);

    revalidatePath('/');

    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not send message. Please try again.';

    return { ok: false, error: message };
  }
}

export async function submitEventReport(input: {
  slug?: string;
  reason: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = reportEventSchema.safeParse(input);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid report.';
    return { ok: false, error: firstIssue };
  }

  try {
    const result = await reportEvent(parsed.data.reason, parsed.data.slug);

    revalidatePath('/');

    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not submit report. Please try again.';

    return { ok: false, error: message };
  }
}
