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

type MutationResult = { ok: true } | { ok: false; error: string };

async function commitMutation<T>(
  schema: z.ZodType<T>,
  input: unknown,
  mutate: (parsed: T) => Promise<unknown>,
): Promise<MutationResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    await mutate(parsed.data);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof ApiRequestError ? error.message : 'Something went wrong. Please try again.',
    };
  }

  revalidatePath('/');
  return { ok: true };
}

const eventSlug = z.string().max(150).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const subscription = z.object({ slug: eventSlug, subscribed: z.boolean() });
const reminder = z.object({ slug: eventSlug, channel: z.enum(['Email', 'SMS', 'None']) });
const invite = z.object({ slug: eventSlug, email: z.string().trim().max(254).pipe(z.email('Please provide a valid email address.')) });
const contact = z.object({ slug: eventSlug, message: z.string().trim().min(1, 'Message cannot be empty.').max(4000) });
const report = z.object({ slug: eventSlug, reason: z.string().trim().min(1, 'Reason cannot be empty.').max(4000) });

export async function setSubscription(slug: string, subscribed: boolean) {
  return commitMutation(subscription, { slug, subscribed }, (parsed) =>
    toggleCommunitySubscription(parsed.slug, parsed.subscribed));
}

export async function setReminder(slug: string, channel: unknown) {
  return commitMutation(reminder, { slug, channel }, (parsed) =>
    updateReminderPreference(parsed.channel, parsed.slug));
}

export async function cancelRegistration(slug: string) {
  return commitMutation(eventSlug, slug, cancelEventRegistration);
}

export async function restoreRegistration(slug: string) {
  return commitMutation(eventSlug, slug, restoreEventRegistration);
}

export async function sendInvite(slug: string, form: FormData) {
  return commitMutation(invite, { slug, email: form.get('email') }, (parsed) =>
    inviteFriendToEvent(parsed.email, parsed.slug));
}

export async function contactHost(slug: string, form: FormData) {
  return commitMutation(contact, { slug, message: form.get('message') }, (parsed) =>
    sendHostMessage(parsed.message, parsed.slug));
}

export async function submitReport(slug: string, form: FormData) {
  return commitMutation(report, { slug, reason: form.get('reason') }, (parsed) =>
    reportEvent(parsed.reason, parsed.slug));
}
