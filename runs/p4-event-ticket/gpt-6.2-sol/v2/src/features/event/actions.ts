'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError, cancelEventRegistration, inviteFriendToEvent, reportEvent,
  restoreEventRegistration, sendHostMessage, toggleCommunitySubscription, updateReminderPreference,
} from '@/lib/api/client';

const eventSlug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

async function mutate<T>(slug: string, schema: z.ZodType<T>, input: unknown, write: (value: T, slug: string) => Promise<unknown>) {
  const event = eventSlug.safeParse(slug);
  const value = schema.safeParse(input);
  if (!event.success) {
    return { error: 'Invalid event.' };
  }
  if (!value.success) {
    return { error: value.error.issues[0].message };
  }

  try {
    await write(value.data, event.data);
  } catch (error) {
    return { error: error instanceof ApiRequestError ? error.message : 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { error: null };
}

export async function setSubscription(slug: string, subscribed: boolean) {
  return mutate(slug, z.boolean(), subscribed, (value, event) => toggleCommunitySubscription(event, value));
}

export async function setRegistration(slug: string, status: 'going' | 'cancelled') {
  return mutate(slug, z.enum(['going', 'cancelled']), status, (value, event) =>
    value === 'going' ? restoreEventRegistration(event) : cancelEventRegistration(event));
}

export async function setReminder(slug: string, channel: unknown) {
  return mutate(slug, z.enum(['Email', 'SMS', 'None']), channel, updateReminderPreference);
}

export async function sendInvite(slug: string, value: unknown) {
  return mutate(slug, z.string().trim().pipe(z.email('Please provide a valid email address.')), value, inviteFriendToEvent);
}

export async function contactHost(slug: string, value: unknown) {
  return mutate(slug, z.string().trim().min(1, 'Message cannot be empty.'), value, sendHostMessage);
}

export async function submitReport(slug: string, value: unknown) {
  return mutate(slug, z.string().trim().min(1, 'Reason cannot be empty.'), value, reportEvent);
}
