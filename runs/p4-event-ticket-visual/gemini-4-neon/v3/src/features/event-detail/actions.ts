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

export interface ActionResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
}

const subscriptionSchema = z.object({
  subscribed: z.boolean(),
});

const reminderSchema = z.object({
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const messageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the host.')
    .max(1000, 'Message must be 1,000 characters or fewer.'),
});

const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please describe the reason for reporting this event.')
    .max(1000, 'Reason must be 1,000 characters or fewer.'),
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

export async function toggleSubscriptionAction(
  subscribed: boolean,
): Promise<ActionResult<{ isSubscribed: boolean }>> {
  const parsed = subscriptionSchema.safeParse({ subscribed });
  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription state.' };
  }

  try {
    const result = await toggleCommunitySubscription(
      undefined,
      parsed.data.subscribed,
    );
    revalidatePath('/');
    return { ok: true, data: { isSubscribed: result.isSubscribed } };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function updateReminderAction(
  reminderChannel: ReminderChannel,
): Promise<ActionResult<{ reminderChannel: ReminderChannel; summary: string }>> {
  const parsed = reminderSchema.safeParse({ reminderChannel });
  if (!parsed.success) {
    return { ok: false, error: 'Please choose Email, SMS, or None.' };
  }

  try {
    const result = await updateReminderPreference(parsed.data.reminderChannel);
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

export async function cancelRegistrationAction(): Promise<
  ActionResult<{ status: 'going' | 'cancelled' }>
> {
  try {
    const result = await cancelEventRegistration();
    revalidatePath('/');
    return { ok: true, data: { status: result.registration.status } };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function restoreRegistrationAction(): Promise<
  ActionResult<{ status: 'going' | 'cancelled' }>
> {
  try {
    const result = await restoreEventRegistration();
    revalidatePath('/');
    return { ok: true, data: { status: result.registration.status } };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function inviteFriendAction(
  email: string,
): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteSchema.safeParse({ email });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a valid email address.',
    };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email);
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

export async function contactHostAction(
  message: string,
): Promise<ActionResult<{ id: string }>> {
  const parsed = messageSchema.safeParse({ message });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please enter a message for the host.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message);
    revalidatePath('/');
    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function reportEventAction(
  reason: string,
): Promise<ActionResult<{ id: string }>> {
  const parsed = reportSchema.safeParse({ reason });
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please describe the reason for reporting this event.',
    };
  }

  try {
    const result = await reportEvent(parsed.data.reason);
    revalidatePath('/');
    return { ok: true, data: { id: result.entry.id } };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}
