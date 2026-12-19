'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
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

export type ActionResult<T = void> =
  | ([T] extends [void] ? { ok: true } : { ok: true; data: T })
  | { ok: false; error: string };

const slugSchema = z.string().trim().min(1).default(DEFAULT_EVENT_SLUG);

const subscriptionSchema = z.object({
  slug: slugSchema.optional(),
  subscribed: z.boolean().optional(),
});

const slugOnlySchema = z.object({
  slug: slugSchema.optional(),
});

const reminderSchema = z.object({
  slug: slugSchema.optional(),
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteSchema = z.object({
  slug: slugSchema.optional(),
  email: z
    .string()
    .trim()
    .min(1, 'Please enter an email address.')
    .email('Please enter a valid email address.'),
});

const contactHostSchema = z.object({
  slug: slugSchema.optional(),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the host.')
    .max(1000, 'Message must be 1000 characters or fewer.'),
});

const reportEventSchema = z.object({
  slug: slugSchema.optional(),
  reason: z
    .string()
    .trim()
    .min(1, 'Please provide a reason for reporting this event.')
    .max(1000, 'Report reason must be 1000 characters or fewer.'),
});

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export async function toggleSubscriptionAction(input: {
  slug?: string;
  subscribed?: boolean;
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
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
      parsed.data.subscribed,
    );

    revalidatePath('/');

    return { ok: true, data: { isSubscribed: result.isSubscribed } };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to update subscription.'),
    };
  }
}

export async function cancelRegistrationAction(input?: {
  slug?: string;
}): Promise<ActionResult> {
  const parsed = slugOnlySchema.safeParse(input ?? {});

  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await cancelEventRegistration(parsed.data.slug ?? DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to cancel registration.'),
    };
  }
}

export async function restoreRegistrationAction(input?: {
  slug?: string;
}): Promise<ActionResult> {
  const parsed = slugOnlySchema.safeParse(input ?? {});

  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await restoreEventRegistration(parsed.data.slug ?? DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to restore registration.'),
    };
  }
}

export async function updateReminderAction(input: {
  slug?: string;
  reminderChannel: ReminderChannel;
}): Promise<ActionResult<{ reminderChannel: ReminderChannel; summary: string }>> {
  const parsed = reminderSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please choose a valid reminder option.',
    };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
    );

    revalidatePath('/');

    return {
      ok: true,
      data: {
        reminderChannel: result.readiness.reminderChannel,
        summary: result.readiness.summary,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to update reminder preference.'),
    };
  }
}

export async function inviteFriendAction(input: {
  slug?: string;
  email: string;
}): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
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
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
    );

    revalidatePath('/');

    return {
      ok: true,
      data: {
        invitedEmail: result.invitedEmail,
        invitedEmails: result.invitedEmails,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to send invitation.'),
    };
  }
}

export async function contactHostAction(input: {
  slug?: string;
  message: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = contactHostSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a message for the host.',
    };
  }

  try {
    const result = await sendHostMessage(
      parsed.data.message,
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
    );

    revalidatePath('/');

    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to send message to the host.'),
    };
  }
}

export async function reportEventAction(input: {
  slug?: string;
  reason: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = reportEventSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please provide a reason for reporting this event.',
    };
  }

  try {
    const result = await reportEvent(
      parsed.data.reason,
      parsed.data.slug ?? DEFAULT_EVENT_SLUG,
    );

    revalidatePath('/');

    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    return {
      ok: false,
      error: extractErrorMessage(error, 'Failed to submit event report.'),
    };
  }
}
