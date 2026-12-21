'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as api from '@/lib/api/client';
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
  } catch (error) {
    if (error instanceof api.ApiRequestError && error.status === 400) {
      return { error: error.message };
    }
    return { error: 'Unable to save changes. Please try again.' };
  }

  revalidatePath('/');
  return {};
}

export async function setSubscription(subscribed: boolean) {
  return save(z.boolean(), subscribed, (value) =>
    api.toggleCommunitySubscription(undefined, value),
  );
}

export async function setRegistration(status: EventRegistration['status']) {
  return save(z.enum(['going', 'cancelled']), status, (value) =>
    value === 'going' ? api.restoreEventRegistration() : api.cancelEventRegistration(),
  );
}

export async function setReminder(channel: ReminderChannel) {
  return save(z.enum(['Email', 'SMS', 'None']), channel, api.updateReminderPreference);
}

export async function inviteFriend(email: string) {
  const address = z.string().trim().pipe(z.email('Please provide a valid email address.'));
  return save(address, email, api.inviteFriendToEvent);
}

export async function contactHost(message: string) {
  return save(z.string().trim().min(1, 'Message cannot be empty.'), message, api.sendHostMessage);
}

export async function reportEvent(reason: string) {
  return save(z.string().trim().min(1, 'Reason cannot be empty.'), reason, api.reportEvent);
}
