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
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const slugSchema = z.string().trim().min(1).max(120);

const toggleSubscriptionSchema = z.object({
  slug: slugSchema,
  subscribed: z.boolean(),
});

const reminderSchema = z.object({
  slug: slugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteSchema = z.object({
  slug: slugSchema,
  email: z.string().trim().email('Please enter a valid email address.'),
});

const contactHostSchema = z.object({
  slug: slugSchema,
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the host.')
    .max(1000, 'Message is too long.'),
});

const reportEventSchema = z.object({
  slug: slugSchema,
  reason: z
    .string()
    .trim()
    .min(1, 'Please provide a reason for reporting this event.')
    .max(1000, 'Report details are too long.'),
});

function formatActionError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}

export async function toggleSubscriptionAction(input: {
  slug: string;
  subscribed: boolean;
}): Promise<
  { ok: true; isSubscribed: boolean } | { ok: false; error: string }
> {
  const parsed = toggleSubscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription request.' };
  }

  try {
    const result = await toggleCommunitySubscription(
      parsed.data.slug,
      parsed.data.subscribed,
    );

    revalidatePath('/');
    return { ok: true, isSubscribed: result.isSubscribed };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function cancelRegistrationAction(
  slug: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await cancelEventRegistration(parsed.data);

    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function restoreRegistrationAction(
  slug: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await restoreEventRegistration(parsed.data);

    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function updateReminderAction(input: {
  slug: string;
  reminderChannel: ReminderChannel;
}): Promise<
  { ok: true; readiness: RegistrationReadiness } | { ok: false; error: string }
> {
  const parsed = reminderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Please select a valid reminder option.' };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      parsed.data.slug,
    );

    revalidatePath('/');
    return { ok: true, readiness: result.readiness };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function inviteFriendAction(input: {
  slug: string;
  email: string;
}): Promise<
  | { ok: true; invitedEmail: string; invitedEmails: string[] }
  | { ok: false; error: string }
> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a valid email address.',
    };
  }

  try {
    const result = await inviteFriendToEvent(
      parsed.data.email,
      parsed.data.slug,
    );

    revalidatePath('/');
    return {
      ok: true,
      invitedEmail: result.invitedEmail,
      invitedEmails: result.invitedEmails,
    };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function contactHostAction(input: {
  slug: string;
  message: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = contactHostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a message.',
    };
  }

  try {
    await sendHostMessage(parsed.data.message, parsed.data.slug);

    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function reportEventAction(input: {
  slug: string;
  reason: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = reportEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a reason.',
    };
  }

  try {
    await reportEvent(parsed.data.reason, parsed.data.slug);

    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}
