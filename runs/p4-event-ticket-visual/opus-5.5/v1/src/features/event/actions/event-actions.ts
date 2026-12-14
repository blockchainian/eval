'use server';

import { z } from 'zod';
import { rejectInput, runApiAction } from '@/lib/actions/run-api-action';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/validation/event-slug';
import type { ActionResult } from '@/types/action-result';

const subscriptionSchema = z.object({ slug: eventSlugSchema, subscribed: z.boolean() });

const hostMessageSchema = z.object({
  slug: eventSlugSchema,
  message: z
    .string()
    .trim()
    .min(1, 'Please write a message for the host.')
    .max(2000, 'Messages are limited to 2,000 characters.'),
});

const reportSchema = z.object({
  slug: eventSlugSchema,
  reason: z
    .string()
    .trim()
    .min(1, 'Please tell us what is wrong with this event.')
    .max(2000, 'Reports are limited to 2,000 characters.'),
});

export async function setSubscriptionAction(
  slug: string,
  subscribed: boolean,
): Promise<ActionResult> {
  const input = subscriptionSchema.safeParse({ slug, subscribed });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => toggleCommunitySubscription(input.data.slug, input.data.subscribed),
    input.data.subscribed ? 'Subscribed.' : 'Unsubscribed.',
  );
}

export async function contactHostAction(
  slug: string,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const input = hostMessageSchema.safeParse({ slug, message: formData.get('message') });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => sendHostMessage(input.data.message, input.data.slug),
    'Your message has been sent to the hosts.',
  );
}

export async function reportEventAction(
  slug: string,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const input = reportSchema.safeParse({ slug, reason: formData.get('reason') });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => reportEvent(input.data.reason, input.data.slug),
    'Thanks for letting us know. Our team will review this event.',
  );
}
