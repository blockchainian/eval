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
import type { ReminderChannel } from '@/types/event';

export type ActionResult = { ok: true } | { ok: false; error: string };

async function mutate<T>(
  input: z.ZodSafeParseResult<T>,
  write: (value: T) => Promise<unknown>,
): Promise<ActionResult> {
  if (!input.success) {
    return { ok: false, error: input.error.issues[0].message };
  }

  try {
    await write(input.data);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof ApiRequestError
        ? error.message
        : 'Something went wrong. Please try again.',
    };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function setSubscription(subscribed: boolean): Promise<ActionResult> {
  return mutate(z.boolean().safeParse(subscribed), (value) =>
    toggleCommunitySubscription(undefined, value),
  );
}

export async function setRegistration(
  _previous: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const input = z.enum(['cancel', 'restore']).safeParse(form.get('registration'));

  return mutate(input, (value) =>
    value === 'cancel' ? cancelEventRegistration() : restoreEventRegistration(),
  );
}

export async function setReminder(channel: ReminderChannel): Promise<ActionResult> {
  return mutate(z.enum(['Email', 'SMS', 'None']).safeParse(channel), (value) =>
    updateReminderPreference(value),
  );
}

export async function inviteFriend(
  _previous: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const input = z.string({ error: 'Enter a valid email address.' }).trim()
    .pipe(z.email({ error: 'Enter a valid email address.' }));

  return mutate(input.safeParse(form.get('email')), (email) => inviteFriendToEvent(email));
}

export async function contactHost(
  _previous: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const input = z.string().trim().min(1, 'Enter a message.');

  return mutate(input.safeParse(form.get('message')), (message) => sendHostMessage(message));
}

export async function submitReport(
  _previous: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const input = z.string().trim().min(1, 'Enter a reason for reporting this event.');

  return mutate(input.safeParse(form.get('reason')), (reason) => reportEvent(reason));
}
