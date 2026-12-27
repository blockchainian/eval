'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import {
  ApiRequestError,
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent as submitEventReport,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';
import type { EventRegistration, ReminderChannel } from '@/types/event';

export async function setSubscription(isSubscribed: boolean) {
  return applyEventChange(z.boolean(), isSubscribed, (subscribed) =>
    toggleCommunitySubscription(DEFAULT_EVENT_SLUG, subscribed),
  );
}

export async function setReminder(channel: ReminderChannel) {
  return applyEventChange(
    z.enum(['Email', 'SMS', 'None']),
    channel,
    updateReminderPreference,
  );
}

export async function setRegistration(status: EventRegistration['status']) {
  return applyEventChange(z.enum(['going', 'cancelled']), status, (nextStatus) => {
    if (nextStatus === 'cancelled') {
      return cancelEventRegistration();
    }

    return restoreEventRegistration();
  });
}

export async function inviteFriend(email: string) {
  const inviteEmail = z.string().trim().pipe(z.email('Please provide a valid email address.'));
  return applyEventChange(inviteEmail, email, inviteFriendToEvent);
}

export async function contactHost(message: string) {
  const hostMessage = z.string().trim().min(1, 'Message cannot be empty.');
  return applyEventChange(hostMessage, message, sendHostMessage);
}

export async function reportEvent(reason: string) {
  const reportReason = z.string().trim().min(1, 'Reason cannot be empty.');
  return applyEventChange(reportReason, reason, submitEventReport);
}

async function applyEventChange<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutate: (validatedInput: T) => Promise<unknown>,
): Promise<{ error: string | null }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    await mutate(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 400) {
      return { error: error.message };
    }

    return { error: 'Could not save your changes. Please try again.' };
  }

  revalidatePath('/');
  return { error: null };
}
