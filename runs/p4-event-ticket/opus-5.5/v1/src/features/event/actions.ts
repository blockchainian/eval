'use server';

import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import {
  ApiRequestError,
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';
import {
  emptyInputSchema,
  hostMessageSchema,
  inviteEmailSchema,
  reminderChannelSchema,
  reportReasonSchema,
  subscriptionSchema,
} from '@/features/event/schemas';

export type ActionResult = { ok: true } | { ok: false; error: string };

async function runMutation<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutate: (value: T) => Promise<unknown>,
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  try {
    await mutate(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function setSubscriptionAction(subscribed: boolean): Promise<ActionResult> {
  return runMutation(subscriptionSchema, subscribed, (value) =>
    toggleCommunitySubscription(undefined, value),
  );
}

export async function cancelRegistrationAction(): Promise<ActionResult> {
  return runMutation(emptyInputSchema, undefined, () => cancelEventRegistration());
}

export async function restoreRegistrationAction(): Promise<ActionResult> {
  return runMutation(emptyInputSchema, undefined, () => restoreEventRegistration());
}

export async function updateReminderAction(channel: string): Promise<ActionResult> {
  return runMutation(reminderChannelSchema, channel, (value) => updateReminderPreference(value));
}

export async function inviteFriendAction(email: string): Promise<ActionResult> {
  return runMutation(inviteEmailSchema, email, (value) => inviteFriendToEvent(value));
}

export async function contactHostAction(message: string): Promise<ActionResult> {
  return runMutation(hostMessageSchema, message, (value) => sendHostMessage(value));
}

export async function reportEventAction(reason: string): Promise<ActionResult> {
  return runMutation(reportReasonSchema, reason, (value) => reportEvent(value));
}
