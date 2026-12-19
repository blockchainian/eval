'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError, cancelEventRegistration, inviteFriendToEvent, reportEvent,
  restoreEventRegistration, sendHostMessage, toggleCommunitySubscription, updateReminderPreference,
} from '@/lib/api/client';

type Result = { ok: true } | { ok: false; error: string };

async function mutate<T>(
  schema: z.ZodType<T>,
  input: unknown,
  request: (value: T) => Promise<unknown>,
): Promise<Result> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    await request(parsed.data);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof ApiRequestError ? error.message : 'Unable to save. Please try again.',
    };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function saveSubscription(value: boolean) {
  return mutate(z.boolean(), value, (subscribed) => toggleCommunitySubscription(undefined, subscribed));
}

export async function saveReminder(value: unknown) {
  return mutate(z.enum(['Email', 'SMS', 'None']), value, (channel) => updateReminderPreference(channel));
}

export async function saveRegistration(value: unknown) {
  return mutate(z.enum(['cancel', 'restore']), value, (operation) =>
    operation === 'cancel' ? cancelEventRegistration() : restoreEventRegistration());
}

export async function sendInvite(value: FormDataEntryValue | null) {
  return mutate(z.string().trim().pipe(z.email('Please provide a valid email address.')), value,
    (email) => inviteFriendToEvent(email));
}

export async function contactHost(value: FormDataEntryValue | null) {
  return mutate(z.string().trim().min(1, 'Message cannot be empty.'), value,
    (message) => sendHostMessage(message));
}

export async function submitReport(value: FormDataEntryValue | null) {
  return mutate(z.string().trim().min(1, 'Reason cannot be empty.'), value,
    (reason) => reportEvent(reason));
}
