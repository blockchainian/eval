'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError,
  cancelEventRegistration,
  fetchEventDetail,
  inviteFriendToEvent,
  reportEvent,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ReminderChannel } from '@/types/event';

export async function updateSubscription(isSubscribed: boolean) {
  return applyEventMutation(z.boolean(), isSubscribed, (subscribed) =>
    toggleCommunitySubscription(undefined, subscribed),
  );
}

export async function updateReminder(channel: ReminderChannel) {
  return applyEventMutation(
    z.enum(['Email', 'SMS', 'None']),
    channel,
    updateReminderPreference,
  );
}

export async function cancelRegistration(registrationId: string) {
  return applyEventMutation(registrationIdSchema, registrationId, () =>
    cancelEventRegistration(),
  );
}

export async function restoreRegistration(registrationId: string) {
  return applyEventMutation(registrationIdSchema, registrationId, () =>
    restoreEventRegistration(),
  );
}

export async function inviteFriend(email: string) {
  return applyEventMutation(
    z.string().trim().pipe(z.email('Please provide a valid email address.')),
    email,
    inviteFriendToEvent,
  );
}

export async function contactHost(message: string) {
  return applyEventMutation(
    z.string().trim().min(1, 'Message cannot be empty.'),
    message,
    sendHostMessage,
  );
}

export async function submitReport(reason: string) {
  return applyEventMutation(
    z.string().trim().min(1, 'Reason cannot be empty.'),
    reason,
    reportEvent,
  );
}

const registrationIdSchema = z.string().refine(async (registrationId) => {
  const event = await fetchEventDetail();
  return registrationId === event.registration.id;
}, 'Registration not found.');

async function applyEventMutation<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutateEvent: (input: T) => Promise<unknown>,
): Promise<{ error?: string }> {
  try {
    const parsedInput = await schema.safeParseAsync(input);
    if (!parsedInput.success) {
      return { error: parsedInput.error.issues[0].message };
    }

    await mutateEvent(parsedInput.data);
  } catch (error) {
    return {
      error: error instanceof ApiRequestError ? error.message : 'Please try again.',
    };
  }

  revalidatePath('/');
  return {};
}
