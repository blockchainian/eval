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

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string };

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .default(DEFAULT_EVENT_SLUG);

const toggleSubscriptionSchema = z.object({
  slug: slugSchema,
  subscribed: z.boolean().optional(),
});

const reminderSchema = z.object({
  slug: slugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteFriendSchema = z.object({
  slug: slugSchema,
  email: z.string().trim().email('Please enter a valid email address.'),
});

const contactHostSchema = z.object({
  slug: slugSchema,
  message: z
    .string()
    .trim()
    .min(3, 'Please write a short message for the host.')
    .max(1000, 'Message must be 1,000 characters or fewer.'),
});

const reportEventSchema = z.object({
  slug: slugSchema,
  reason: z
    .string()
    .trim()
    .min(3, 'Please tell us why you are reporting this event.')
    .max(1000, 'Report details must be 1,000 characters or fewer.'),
});

function formatActionError(error: unknown, fallback: string): string {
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
  const parsed = toggleSubscriptionSchema.safeParse({
    slug: input.slug ?? DEFAULT_EVENT_SLUG,
    subscribed: input.subscribed,
  });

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
    return { ok: true, data: { isSubscribed: result.isSubscribed } };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to update subscription.'),
    };
  }
}

export async function cancelRegistrationAction(
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<ActionResult> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await cancelEventRegistration(parsed.data);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to cancel registration.'),
    };
  }
}

export async function restoreRegistrationAction(
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<ActionResult> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await restoreEventRegistration(parsed.data);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to restore registration.'),
    };
  }
}

export async function updateReminderAction(input: {
  slug?: string;
  reminderChannel: ReminderChannel;
}): Promise<ActionResult<{ reminderChannel: ReminderChannel; summary: string }>> {
  const parsed = reminderSchema.safeParse({
    slug: input.slug ?? DEFAULT_EVENT_SLUG,
    reminderChannel: input.reminderChannel,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid reminder preference.',
    };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      parsed.data.slug,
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
      error: formatActionError(error, 'Failed to update reminder preference.'),
    };
  }
}

export async function inviteFriendAction(input: {
  slug?: string;
  email: string;
}): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteFriendSchema.safeParse({
    slug: input.slug ?? DEFAULT_EVENT_SLUG,
    email: input.email,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a valid email address.',
    };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email, parsed.data.slug);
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
      error: formatActionError(error, 'Failed to send invitation.'),
    };
  }
}

export async function contactHostAction(input: {
  slug?: string;
  message: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = contactHostSchema.safeParse({
    slug: input.slug ?? DEFAULT_EVENT_SLUG,
    message: input.message,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a message.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message, parsed.data.slug);
    revalidatePath('/');
    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to send message to the host.'),
    };
  }
}

export async function reportEventAction(input: {
  slug?: string;
  reason: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = reportEventSchema.safeParse({
    slug: input.slug ?? DEFAULT_EVENT_SLUG,
    reason: input.reason,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please provide a reason.',
    };
  }

  try {
    const result = await reportEvent(parsed.data.reason, parsed.data.slug);
    revalidatePath('/');
    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to submit report.'),
    };
  }
}
