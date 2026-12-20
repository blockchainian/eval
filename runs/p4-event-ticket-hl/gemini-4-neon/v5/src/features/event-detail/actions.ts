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

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const slugSchema = z.string().min(1).default(DEFAULT_EVENT_SLUG);

const toggleSubscriptionSchema = z.object({
  slug: slugSchema.optional(),
  subscribed: z.boolean().optional(),
});

const reminderSchema = z.object({
  slug: slugSchema.optional(),
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteFriendSchema = z.object({
  slug: slugSchema.optional(),
  email: z.string().trim().email('Please enter a valid email address.'),
});

const contactHostSchema = z.object({
  slug: slugSchema.optional(),
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the host.')
    .max(2000, 'Message is too long.'),
});

const reportEventSchema = z.object({
  slug: slugSchema.optional(),
  reason: z
    .string()
    .trim()
    .min(1, 'Please provide a reason for reporting this event.')
    .max(2000, 'Reason is too long.'),
});

const registrationSlugSchema = z.object({
  slug: slugSchema.optional(),
});

function formatActionError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}

export async function toggleSubscriptionAction(input: {
  slug?: string;
  subscribed?: boolean;
}): Promise<ActionResult<{ isSubscribed: boolean }>> {
  const parsed = toggleSubscriptionSchema.safeParse(input);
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
    return { ok: false, error: formatActionError(error) };
  }
}

export async function cancelRegistrationAction(input: {
  slug?: string;
} = {}): Promise<ActionResult> {
  const parsed = registrationSlugSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event slug.' };
  }

  try {
    await cancelEventRegistration(parsed.data.slug ?? DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function restoreRegistrationAction(input: {
  slug?: string;
} = {}): Promise<ActionResult> {
  const parsed = registrationSlugSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event slug.' };
  }

  try {
    await restoreEventRegistration(parsed.data.slug ?? DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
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
      error: parsed.error.issues[0]?.message ?? 'Select a valid reminder channel.',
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
    return { ok: false, error: formatActionError(error) };
  }
}

export async function inviteFriendAction(input: {
  slug?: string;
  email: string;
}): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteFriendSchema.safeParse(input);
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
    return { ok: false, error: formatActionError(error) };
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
      error: parsed.error.issues[0]?.message ?? 'Please enter a message.',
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
    return { ok: false, error: formatActionError(error) };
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
      error: parsed.error.issues[0]?.message ?? 'Please provide a reason.',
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
    return { ok: false, error: formatActionError(error) };
  }
}
