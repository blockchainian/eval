'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';
import { describeApiError } from '@/lib/api/describe-error';
import type { ActionState } from '@/types/action-state';

const subscriptionSchema = z.boolean();

const hostMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please write a message for the host.')
    .max(2000, 'Messages are limited to 2000 characters.'),
});

const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please tell us why you are reporting this event.')
    .max(2000, 'Reports are limited to 2000 characters.'),
});

export async function setSubscriptionAction(subscribed: boolean): Promise<ActionState> {
  const parsed = subscriptionSchema.safeParse(subscribed);
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid subscription value.' };
  }

  try {
    await toggleCommunitySubscription(undefined, parsed.data);
  } catch (error) {
    return { status: 'error', message: describeApiError(error) };
  }

  revalidatePath('/');
  return { status: 'success', message: parsed.data ? 'Subscribed.' : 'Unsubscribed.' };
}

export async function contactHostAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = hostMessageSchema.safeParse({ message: formData.get('message') ?? '' });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid message.' };
  }

  try {
    await sendHostMessage(parsed.data.message);
  } catch (error) {
    return { status: 'error', message: describeApiError(error) };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Your message has been sent to the host.' };
}

export async function reportEventAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = reportSchema.safeParse({ reason: formData.get('reason') ?? '' });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0]?.message ?? 'Invalid reason.' };
  }

  try {
    await reportEvent(parsed.data.reason);
  } catch (error) {
    return { status: 'error', message: describeApiError(error) };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Thanks. Our team will review this event.' };
}
