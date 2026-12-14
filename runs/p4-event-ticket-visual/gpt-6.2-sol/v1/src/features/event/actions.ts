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

const eventSlug = z.string().min(1).regex(/^[a-z0-9-]+$/);
const reminderChannel = z.enum(['Email', 'SMS', 'None']);
const message = z.string().trim().min(1, 'Enter a message.');
const reason = z.string().trim().min(1, 'Enter a reason.');
const email = z.string().trim().pipe(z.email('Enter a valid email address.'));

async function mutate<T>(schema: z.ZodType<T>, input: unknown, write: (value: T) => Promise<unknown>) {
  const parsed = schema.safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check your input.' };
  }

  try {
    await write(parsed.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status < 500) {
      return { error: error.message };
    }

    return { error: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { error: null };
}

export async function setSubscription(slug: string, subscribed: boolean) {
  return mutate(z.tuple([eventSlug, z.boolean()]), [slug, subscribed], ([event, value]) =>
    toggleCommunitySubscription(event, value),
  );
}

export async function setRegistration(slug: string, status: 'going' | 'cancelled') {
  return mutate(z.tuple([eventSlug, z.enum(['going', 'cancelled'])]), [slug, status], ([event, value]) =>
    value === 'going' ? restoreEventRegistration(event) : cancelEventRegistration(event),
  );
}

export async function setReminder(slug: string, channel: string) {
  return mutate(z.tuple([eventSlug, reminderChannel]), [slug, channel], ([event, value]) =>
    updateReminderPreference(value, event),
  );
}

export async function inviteFriend(slug: string, value: string) {
  return mutate(z.tuple([eventSlug, email]), [slug, value], ([event, address]) =>
    inviteFriendToEvent(address, event),
  );
}

export async function contactHost(slug: string, value: string) {
  return mutate(z.tuple([eventSlug, message]), [slug, value], ([event, text]) =>
    sendHostMessage(text, event),
  );
}

export async function submitReport(slug: string, value: string) {
  return mutate(z.tuple([eventSlug, reason]), [slug, value], ([event, text]) =>
    reportEvent(text, event),
  );
}
