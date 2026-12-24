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

export type EventActionState = { error?: string; success?: boolean };

type RegistrationFormAction = (
  slug: string,
  previous: EventActionState,
  form: FormData,
) => Promise<EventActionState>;

const eventSlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const subscriptionSchema = z.boolean();
const reminderSchema = z.enum(['Email', 'SMS', 'None']);
const inviteEmailSchema = z.string().trim().pipe(z.email());
const requiredTextSchema = z.string().trim().min(1);

async function mutateEvent(
  slug: string,
  mutate: (eventSlug: string) => Promise<unknown>,
): Promise<EventActionState> {
  const eventSlug = eventSlugSchema.safeParse(slug);
  if (!eventSlug.success) {
    return { error: 'The event could not be found.' };
  }

  try {
    await mutate(eventSlug.data);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status < 500) {
      return { error: error.message };
    }

    return { error: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { success: true };
}

export async function setSubscription(slug: string, subscribed: boolean): Promise<EventActionState> {
  const subscription = subscriptionSchema.safeParse(subscribed);
  if (!subscription.success) {
    return { error: 'Choose a valid subscription preference.' };
  }

  return mutateEvent(slug, (eventSlug) => toggleCommunitySubscription(eventSlug, subscription.data));
}

export async function setReminder(slug: string, channel: ReminderChannel): Promise<EventActionState> {
  const reminder = reminderSchema.safeParse(channel);
  if (!reminder.success) {
    return { error: 'Choose Email, SMS, or None.' };
  }

  return mutateEvent(slug, (eventSlug) => updateReminderPreference(reminder.data, eventSlug));
}

export const cancelRegistration: RegistrationFormAction = async (slug) => {
  return mutateEvent(slug, cancelEventRegistration);
};

export const restoreRegistration: RegistrationFormAction = async (slug) => {
  return mutateEvent(slug, restoreEventRegistration);
};

export async function inviteFriend(
  slug: string,
  previous: EventActionState,
  form: FormData,
): Promise<EventActionState> {
  const email = inviteEmailSchema.safeParse(form.get('email'));
  if (!email.success) {
    return { error: 'Please provide a valid email address.' };
  }

  return mutateEvent(slug, (eventSlug) => inviteFriendToEvent(email.data, eventSlug));
}

export async function contactHost(
  slug: string,
  previous: EventActionState,
  form: FormData,
): Promise<EventActionState> {
  const message = requiredTextSchema.safeParse(form.get('message'));
  if (!message.success) {
    return { error: 'Message cannot be empty.' };
  }

  return mutateEvent(slug, (eventSlug) => sendHostMessage(message.data, eventSlug));
}

export async function submitReport(
  slug: string,
  previous: EventActionState,
  form: FormData,
): Promise<EventActionState> {
  const reason = requiredTextSchema.safeParse(form.get('reason'));
  if (!reason.success) {
    return { error: 'Reason cannot be empty.' };
  }

  return mutateEvent(slug, (eventSlug) => reportEvent(reason.data, eventSlug));
}
