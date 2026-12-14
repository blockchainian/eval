'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';
import type { EventRegistration, ReminderChannel } from '@/types/event';

async function save<T>(
  schema: z.ZodType<T>,
  input: unknown,
  write: (value: T) => Promise<unknown>,
): Promise<{ error?: string }> {
  const result = schema.safeParse(input);
  if (!result.success) {
    return { error: result.error.issues[0].message };
  }

  try {
    await write(result.data);
  } catch {
    return { error: 'Could not save your changes. Please try again.' };
  }

  revalidatePath('/');
  return {};
}

export async function setSubscription(subscribed: boolean) {
  return save(z.boolean(), subscribed, (value) => toggleCommunitySubscription(undefined, value));
}

export async function setReminder(channel: ReminderChannel) {
  return save(z.enum(['Email', 'SMS', 'None']), channel, updateReminderPreference);
}

export async function setRegistration(status: EventRegistration['status']) {
  return save(z.enum(['going', 'cancelled']), status, (value) =>
    value === 'going' ? restoreEventRegistration() : cancelEventRegistration(),
  );
}

const message = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('invite'),
    text: z.string().trim().pipe(z.email('Please provide a valid email address.')),
  }),
  z.object({
    kind: z.literal('contact'),
    text: z.string().trim().min(1, 'Message cannot be empty.'),
  }),
  z.object({
    kind: z.literal('report'),
    text: z.string().trim().min(1, 'Reason cannot be empty.'),
  }),
]);

const send = {
  invite: inviteFriendToEvent,
  contact: sendHostMessage,
  report: reportEvent,
};

export async function sendMessage(kind: z.infer<typeof message>['kind'], text: string) {
  return save(message, { kind, text }, (value) => send[value.kind](value.text));
}
