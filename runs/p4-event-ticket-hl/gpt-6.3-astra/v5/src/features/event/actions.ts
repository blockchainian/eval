'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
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
import type { ReminderChannel } from '@/types/event';

async function mutateEvent<T>(
  schema: z.ZodType<T>,
  input: unknown,
  write: (validated: T) => Promise<unknown>,
): Promise<{ error?: string }> {
  const result = schema.safeParse(input);
  if (!result.success) {
    return { error: result.error.issues[0].message };
  }

  try {
    await write(result.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 400) {
      return { error: error.message };
    }
    return { error: 'Could not update the event. Please try again.' };
  }

  revalidatePath('/');
  return {};
}

export async function setSubscription(subscribed: boolean) {
  return mutateEvent(z.boolean(), subscribed, (nextSubscription) =>
    toggleCommunitySubscription(undefined, nextSubscription),
  );
}

export async function setReminder(channel: ReminderChannel) {
  return mutateEvent(z.enum(['Email', 'SMS', 'None']), channel, updateReminderPreference);
}

export async function cancelRegistration(...args: []) {
  return mutateEvent(z.tuple([]), args, () => cancelEventRegistration());
}

export async function restoreRegistration(...args: []) {
  return mutateEvent(z.tuple([]), args, () => restoreEventRegistration());
}

export async function inviteFriend(email: string) {
  const inviteAddress = z.string().trim().pipe(
    z.email({ error: 'Please provide a valid email address.' }),
  );
  return mutateEvent(inviteAddress, email, inviteFriendToEvent);
}

export async function contactHost(message: string) {
  const hostMessage = z.string().trim().min(1, 'Message cannot be empty.');
  return mutateEvent(hostMessage, message, sendHostMessage);
}

export async function reportEvent(reason: string) {
  const reportReason = z.string().trim().min(1, 'Reason cannot be empty.');
  return mutateEvent(reportReason, reason, submitEventReport);
}
