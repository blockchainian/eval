'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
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

async function save<T>(schema: z.ZodType<T>, input: unknown, mutate: (value: T) => Promise<unknown>) {
  const result = schema.safeParse(input);
  if (!result.success) {
    return result.error.issues[0].message;
  }

  try {
    await mutate(result.data);
  } catch (error) {
    return error instanceof ApiRequestError && error.status === 400
      ? error.message
      : 'Could not save changes. Please try again.';
  }

  revalidatePath('/');
  return null;
}

export async function setSubscription(subscribed: boolean) {
  return save(z.boolean(), subscribed, (value) => toggleCommunitySubscription(undefined, value));
}

export async function setRegistration(status: 'going' | 'cancelled') {
  return save(z.enum(['going', 'cancelled']), status, (value) =>
    value === 'going' ? restoreEventRegistration() : cancelEventRegistration(),
  );
}

export async function setReminder(channel: string) {
  return save(z.enum(['Email', 'SMS', 'None']), channel, updateReminderPreference);
}

export async function inviteFriend(email: string) {
  const address = z.string().trim().pipe(z.email('Please provide a valid email address.'));
  return save(address, email, inviteFriendToEvent);
}

export async function contactHost(message: string) {
  return save(z.string().trim().min(1, 'Message cannot be empty.'), message, sendHostMessage);
}

export async function submitReport(reason: string) {
  return save(z.string().trim().min(1, 'Reason cannot be empty.'), reason, reportEvent);
}
