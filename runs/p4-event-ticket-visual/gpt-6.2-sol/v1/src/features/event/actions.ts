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
import type { EventRegistration, ReminderChannel } from '@/types/event';

async function save<T>(schema: z.ZodType<T>, input: unknown, mutate: (value: T) => Promise<unknown>) {
  const result = schema.safeParse(input);
  if (!result.success) {
    return { ok: false, error: result.error.issues[0]?.message ?? 'Invalid input.' } as const;
  }

  try {
    await mutate(result.data);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof ApiRequestError && error.status < 500
        ? error.message
        : 'Something went wrong. Please try again.',
    } as const;
  }

  revalidatePath('/');
  return { ok: true } as const;
}

export async function setSubscription(subscribed: boolean) {
  return save(z.boolean(), subscribed, (value) => toggleCommunitySubscription(undefined, value));
}

export async function setReminder(channel: ReminderChannel) {
  return save(z.enum(['Email', 'SMS', 'None']), channel, updateReminderPreference);
}

export async function setRegistration(status: EventRegistration['status']) {
  return save(z.enum(['going', 'cancelled']), status, (value) => (
    value === 'going' ? restoreEventRegistration() : cancelEventRegistration()
  ));
}

export async function inviteFriend(email: string) {
  return save(z.string().trim().pipe(z.email('Please provide a valid email address.')), email, inviteFriendToEvent);
}

export async function contactHost(message: string) {
  return save(z.string().trim().min(1, 'Message cannot be empty.'), message, sendHostMessage);
}

export async function submitReport(reason: string) {
  return save(z.string().trim().min(1, 'Reason cannot be empty.'), reason, reportEvent);
}
