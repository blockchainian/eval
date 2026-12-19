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

const registrationStatus = z.enum(['going', 'cancelled']);
const reminderChannel = z.enum(['Email', 'SMS', 'None']);
const subscription = z.boolean();
const message = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('invite'),
    value: z.string().trim().pipe(z.email('Enter a valid email address.')),
  }),
  z.object({
    kind: z.literal('contact'),
    value: z.string().trim().min(1, 'Enter a message for the host.'),
  }),
  z.object({
    kind: z.literal('report'),
    value: z.string().trim().min(1, 'Enter a reason for reporting this event.'),
  }),
]);

const send = {
  invite: inviteFriendToEvent,
  contact: sendHostMessage,
  report: reportEvent,
};

async function save<T>(
  input: z.ZodSafeParseResult<T>,
  write: (value: T) => Promise<unknown>,
): Promise<{ error?: string }> {
  if (!input.success) {
    return { error: input.error.issues[0].message };
  }

  try {
    await write(input.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 400) {
      return { error: error.message };
    }

    return { error: 'Could not save your changes. Please try again.' };
  }

  revalidatePath('/');
  return {};
}

export async function setRegistration(status: EventRegistration['status']) {
  return save(registrationStatus.safeParse(status), (next) =>
    next === 'going' ? restoreEventRegistration() : cancelEventRegistration(),
  );
}

export async function setReminder(channel: ReminderChannel) {
  return save(reminderChannel.safeParse(channel), updateReminderPreference);
}

export async function setSubscription(subscribed: boolean) {
  return save(subscription.safeParse(subscribed), (next) =>
    toggleCommunitySubscription(undefined, next),
  );
}

export async function sendMessage(kind: keyof typeof send, value: string) {
  return save(message.safeParse({ kind, value }), (input) => send[input.kind](input.value));
}
