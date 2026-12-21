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

async function mutate<T>(schema: z.ZodType<T>, input: unknown, write: (value: T) => Promise<unknown>) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    await write(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status < 500) {
      return { error: error.message };
    }
    return { error: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { error: null };
}

export async function setSubscription(subscribed: boolean) {
  return mutate(z.boolean(), subscribed, (value) => toggleCommunitySubscription(undefined, value));
}

export async function setReminder(channel: string) {
  return mutate(z.enum(['Email', 'SMS', 'None']), channel, (value) => updateReminderPreference(value));
}

export async function setRegistration(status: 'going' | 'cancelled') {
  return mutate(z.enum(['going', 'cancelled']), status, (value) =>
    value === 'going' ? restoreEventRegistration() : cancelEventRegistration(),
  );
}

export async function sendInvite(email: FormDataEntryValue | null) {
  return mutate(z.string().trim().pipe(z.email('Please provide a valid email address.')), email,
    (value) => inviteFriendToEvent(value));
}

export async function contactHost(message: FormDataEntryValue | null) {
  return mutate(z.string().trim().min(1, 'Message cannot be empty.'), message,
    (value) => sendHostMessage(value));
}

export async function submitReport(reason: FormDataEntryValue | null) {
  return mutate(z.string().trim().min(1, 'Reason cannot be empty.'), reason,
    (value) => reportEvent(value));
}
