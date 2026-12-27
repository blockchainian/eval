'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as eventApi from '@/lib/api/client';
import type { ReminderChannel } from '@/types/event';

export async function setSubscription(isSubscribed: boolean) {
  return updateEvent(z.boolean(), isSubscribed, (subscribed) =>
    eventApi.toggleCommunitySubscription(undefined, subscribed),
  );
}

export async function setReminder(channel: ReminderChannel) {
  return updateEvent(z.enum(['Email', 'SMS', 'None']), channel, eventApi.updateReminderPreference);
}

export async function inviteFriend(email: string) {
  const emailSchema = z.string().trim().pipe(z.email('Please provide a valid email address.'));
  return updateEvent(emailSchema, email, eventApi.inviteFriendToEvent);
}

export async function contactHost(message: string) {
  const messageSchema = z.string().trim().min(1, 'Message cannot be empty.');
  return updateEvent(messageSchema, message, eventApi.sendHostMessage);
}

export async function reportEvent(reason: string) {
  const reasonSchema = z.string().trim().min(1, 'Reason cannot be empty.');
  return updateEvent(reasonSchema, reason, eventApi.reportEvent);
}

export async function cancelRegistration(...args: []) {
  return updateEvent(z.tuple([]), args, () => eventApi.cancelEventRegistration());
}

export async function restoreRegistration(...args: []) {
  return updateEvent(z.tuple([]), args, () => eventApi.restoreEventRegistration());
}

async function updateEvent<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutateEvent: (input: T) => Promise<unknown>,
): Promise<{ error?: string }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    await mutateEvent(parsed.data);
  } catch (error) {
    if (error instanceof eventApi.ApiRequestError && error.status === 400) {
      return { error: error.message };
    }
    return { error: 'Could not save changes. Please try again.' };
  }

  revalidatePath('/');
  return {};
}
