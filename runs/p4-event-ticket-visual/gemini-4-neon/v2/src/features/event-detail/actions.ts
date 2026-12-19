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

const slugSchema = z.string().trim().min(1, 'Event slug is required.');

const subscriptionSchema = z.object({
  slug: slugSchema,
  subscribed: z.boolean(),
});

const reminderSchema = z.object({
  slug: slugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteSchema = z.object({
  slug: slugSchema,
  email: z.email('Please enter a valid email address.'),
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
    .min(1, 'Please describe the reason for reporting.')
    .max(1000, 'Report details are too long.'),
});

export type ActionResult<T = Record<string, never>> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export async function toggleSubscriptionAction(input: {
  slug: string;
  subscribed: boolean;
}): Promise<ActionResult<{ isSubscribed: boolean }>> {
  const parsed = subscriptionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid subscription request.',
    };
  }

  try {
    const result = await toggleCommunitySubscription(
      parsed.data.slug,
      parsed.data.subscribed,
    );

    revalidatePath('/');

    return { ok: true, isSubscribed: result.isSubscribed };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to update subscription.'),
    };
  }
}

export async function cancelRegistrationAction(input: {
  slug: string;
}): Promise<ActionResult<{ status: 'cancelled' }>> {
  const parsed = z.object({ slug: slugSchema }).safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid event.',
    };
  }

  try {
    await cancelEventRegistration(parsed.data.slug);

    revalidatePath('/');

    return { ok: true, status: 'cancelled' };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to cancel registration.'),
    };
  }
}

export async function restoreRegistrationAction(input: {
  slug: string;
}): Promise<ActionResult<{ status: 'going' }>> {
  const parsed = z.object({ slug: slugSchema }).safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid event.',
    };
  }

  try {
    await restoreEventRegistration(parsed.data.slug);

    revalidatePath('/');

    return { ok: true, status: 'going' };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to restore registration.'),
    };
  }
}

export async function updateReminderAction(input: {
  slug: string;
  reminderChannel: ReminderChannel;
}): Promise<ActionResult<{ readiness: RegistrationReadiness }>> {
  const parsed = reminderSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid reminder channel.',
    };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      parsed.data.slug,
    );

    revalidatePath('/');

    return { ok: true, readiness: result.readiness };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to update reminder preference.'),
    };
  }
}

export async function inviteFriendAction(input: {
  slug: string;
  email: string;
}): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a valid email.',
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
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to send invitation.'),
    };
  }
}

export async function contactHostAction(input: {
  slug: string;
  message: string;
}): Promise<ActionResult<{ entryId: string }>> {
  const parsed = contactHostSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a message.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message, parsed.data.slug);

    revalidatePath('/');

    return { ok: true, entryId: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to send message to host.'),
    };
  }
}

export async function reportEventAction(input: {
  slug: string;
  reason: string;
}): Promise<ActionResult<{ entryId: string }>> {
  const parsed = reportEventSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a reason.',
    };
  }

  try {
    const result = await reportEvent(parsed.data.reason, parsed.data.slug);

    revalidatePath('/');

    return { ok: true, entryId: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to submit report.'),
    };
  }
}
