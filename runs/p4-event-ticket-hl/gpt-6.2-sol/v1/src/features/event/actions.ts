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

export interface ActionState {
  error?: string;
  success?: string;
}

const eventSlug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const subscriptionInput = z.object({ slug: eventSlug, subscribed: z.boolean() });
const reminderInput = z.object({ slug: eventSlug, channel: z.enum(['Email', 'SMS', 'None']) });
const inviteInput = z.object({ slug: eventSlug, email: z.string().trim().pipe(z.email()) });
const contactInput = z.object({ slug: eventSlug, message: z.string().trim().min(1) });
const reportInput = z.object({ slug: eventSlug, reason: z.string().trim().min(1) });

async function applyEventUpdate(update: () => Promise<unknown>, success: string): Promise<ActionState> {
  try {
    await update();
  } catch (error) {
    return {
      error: error instanceof ApiRequestError && error.status < 500
        ? error.message
        : 'Something went wrong. Please try again.',
    };
  }

  revalidatePath('/');
  return { success };
}

export async function setSubscription(slug: string, subscribed: boolean): Promise<ActionState> {
  const subscription = subscriptionInput.safeParse({ slug, subscribed });
  if (!subscription.success) {
    return { error: 'Invalid subscription preference.' };
  }

  return applyEventUpdate(
    () => toggleCommunitySubscription(subscription.data.slug, subscription.data.subscribed),
    subscription.data.subscribed ? 'Subscribed.' : 'Unsubscribed.',
  );
}

export async function setReminder(slug: string, channel: string): Promise<ActionState> {
  const reminder = reminderInput.safeParse({ slug, channel });
  if (!reminder.success) {
    return { error: 'Choose Email, SMS, or None.' };
  }

  return applyEventUpdate(
    () => updateReminderPreference(reminder.data.channel, reminder.data.slug),
    'Reminder updated.',
  );
}

export async function cancelRegistration(slug: string): Promise<ActionState> {
  const registration = eventSlug.safeParse(slug);
  if (!registration.success) {
    return { error: 'Invalid event.' };
  }

  return applyEventUpdate(() => cancelEventRegistration(registration.data), 'Registration cancelled.');
}

export async function restoreRegistration(slug: string): Promise<ActionState> {
  const registration = eventSlug.safeParse(slug);
  if (!registration.success) {
    return { error: 'Invalid event.' };
  }

  return applyEventUpdate(() => restoreEventRegistration(registration.data), 'Registration restored.');
}

export async function inviteFriend(slug: string, _previous: ActionState, formData: FormData): Promise<ActionState> {
  const invitation = inviteInput.safeParse({ slug, email: formData.get('email') });
  if (!invitation.success) {
    return { error: 'Please provide a valid email address.' };
  }

  return applyEventUpdate(
    () => inviteFriendToEvent(invitation.data.email, invitation.data.slug),
    'Invitation sent.',
  );
}

export async function contactHost(slug: string, _previous: ActionState, formData: FormData): Promise<ActionState> {
  const contact = contactInput.safeParse({ slug, message: formData.get('message') });
  if (!contact.success) {
    return { error: 'Message cannot be empty.' };
  }

  return applyEventUpdate(
    () => sendHostMessage(contact.data.message, contact.data.slug),
    'Message sent.',
  );
}

export async function reportEvent(slug: string, _previous: ActionState, formData: FormData): Promise<ActionState> {
  const report = reportInput.safeParse({ slug, reason: formData.get('reason') });
  if (!report.success) {
    return { error: 'Reason cannot be empty.' };
  }

  return applyEventUpdate(
    () => submitEventReport(report.data.reason, report.data.slug),
    'Report submitted.',
  );
}
