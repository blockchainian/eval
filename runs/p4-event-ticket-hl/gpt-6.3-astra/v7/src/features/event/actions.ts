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

async function updateEvent<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutate: (validated: T) => Promise<unknown>,
): Promise<{ error?: string }> {
  const result = schema.safeParse(input);
  if (!result.success) {
    return { error: result.error.issues[0].message };
  }

  try {
    await mutate(result.data);
  } catch (error) {
    return {
      error: error instanceof ApiRequestError ? error.message : 'Please try again later.',
    };
  }

  revalidatePath('/');
  return {};
}

export async function setSubscription(subscribed: boolean) {
  return updateEvent(z.boolean(), subscribed, (nextSubscription) =>
    toggleCommunitySubscription(undefined, nextSubscription),
  );
}

export async function setRegistration(status: EventRegistration['status']) {
  return updateEvent(z.enum(['going', 'cancelled']), status, (nextStatus) =>
    nextStatus === 'going' ? restoreEventRegistration() : cancelEventRegistration(),
  );
}

export async function setReminder(channel: ReminderChannel) {
  return updateEvent(z.enum(['Email', 'SMS', 'None']), channel, updateReminderPreference);
}

export async function inviteFriend(form: FormData) {
  const address = z.string().trim().pipe(z.email('Please provide a valid email address.'));
  return updateEvent(address, form.get('email'), inviteFriendToEvent);
}

export async function contactHost(form: FormData) {
  const message = z.string().trim().min(1, 'Message cannot be empty.');
  return updateEvent(message, form.get('message'), sendHostMessage);
}

export async function submitReport(form: FormData) {
  const reason = z.string().trim().min(1, 'Reason cannot be empty.');
  return updateEvent(reason, form.get('reason'), reportEvent);
}
