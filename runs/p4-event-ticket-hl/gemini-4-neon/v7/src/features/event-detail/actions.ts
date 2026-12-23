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

const slugSchema = z.string().trim().min(1, 'Event slug is required.');

const subscriptionSchema = z.object({
  slug: slugSchema,
  subscribed: z.boolean(),
});

const reminderSchema = z.object({
  slug: slugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteFriendSchema = z.object({
  slug: slugSchema,
  email: z.string().trim().email('Please provide a valid email address.'),
});

const contactHostSchema = z.object({
  slug: slugSchema,
  message: z.string().trim().min(1, 'Message cannot be empty.'),
});

const reportEventSchema = z.object({
  slug: slugSchema,
  reason: z.string().trim().min(1, 'Reason cannot be empty.'),
});

export type ActionResult<T = Record<string, never>> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

function extractErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}

export async function toggleSubscriptionAction(
  slug: string,
  subscribed: boolean,
): Promise<ActionResult<{ isSubscribed: boolean }>> {
  const parsed = subscriptionSchema.safeParse({ slug, subscribed });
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
    return { ok: false, error: extractErrorMessage(error) };
  }
}

export async function updateReminderChannelAction(
  slug: string,
  reminderChannel: ReminderChannel,
): Promise<ActionResult<{ reminderChannel: ReminderChannel; summary: string }>> {
  const parsed = reminderSchema.safeParse({ slug, reminderChannel });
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
    return {
      ok: true,
      reminderChannel: result.readiness.reminderChannel,
      summary: result.readiness.summary,
    };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error) };
  }
}

export async function cancelRegistrationAction(
  slug: string,
): Promise<ActionResult<{ status: 'going' | 'cancelled' }>> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid event.',
    };
  }

  try {
    const result = await cancelEventRegistration(parsed.data);
    revalidatePath('/');
    return { ok: true, status: result.registration.status };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error) };
  }
}

export async function restoreRegistrationAction(
  slug: string,
): Promise<ActionResult<{ status: 'going' | 'cancelled' }>> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid event.',
    };
  }

  try {
    const result = await restoreEventRegistration(parsed.data);
    revalidatePath('/');
    return { ok: true, status: result.registration.status };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error) };
  }
}

export async function inviteFriendAction(
  slug: string,
  email: string,
): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteFriendSchema.safeParse({ slug, email });
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Please provide a valid email address.',
    };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email, parsed.data.slug);
    revalidatePath('/');
    return {
      ok: true,
      invitedEmail: result.invitedEmail,
      invitedEmails: result.invitedEmails,
    };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error) };
  }
}

export async function contactHostAction(
  slug: string,
  message: string,
): Promise<ActionResult<{ messageId: string }>> {
  const parsed = contactHostSchema.safeParse({ slug, message });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Message cannot be empty.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message, parsed.data.slug);
    revalidatePath('/');
    return { ok: true, messageId: result.entry.id };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error) };
  }
}

export async function reportEventAction(
  slug: string,
  reason: string,
): Promise<ActionResult<{ reportId: string }>> {
  const parsed = reportEventSchema.safeParse({ slug, reason });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Reason cannot be empty.',
    };
  }

  try {
    const result = await reportEvent(parsed.data.reason, parsed.data.slug);
    revalidatePath('/');
    return { ok: true, reportId: result.entry.id };
  } catch (error) {
    return { ok: false, error: extractErrorMessage(error) };
  }
}
