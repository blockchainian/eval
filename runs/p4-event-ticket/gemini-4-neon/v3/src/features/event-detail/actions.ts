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
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const subscriptionSchema = z.object({
  subscribed: z.boolean(),
});

const reminderSchema = z.object({
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter an email address.')
    .email('Please provide a valid email address.'),
});

const contactHostSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(2000, 'Message must be 2000 characters or fewer.'),
});

const reportEventSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please provide a reason for reporting this event.')
    .max(2000, 'Reason must be 2000 characters or fewer.'),
});

export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export async function toggleSubscriptionAction(input: {
  subscribed: boolean;
}): Promise<ActionResult<{ isSubscribed: boolean }>> {
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription request.' };
  }

  try {
    const result = await toggleCommunitySubscription(
      undefined,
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

export async function updateReminderAction(input: {
  reminderChannel: ReminderChannel;
}): Promise<ActionResult<{ readiness: RegistrationReadiness }>> {
  const parsed = reminderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Please choose Email, SMS, or None for reminders.',
    };
  }

  try {
    const result = await updateReminderPreference(parsed.data.reminderChannel);
    revalidatePath('/');
    return { ok: true, readiness: result.readiness };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to update reminder preference.'),
    };
  }
}

export async function cancelRegistrationAction(): Promise<ActionResult> {
  try {
    await cancelEventRegistration();
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to cancel registration.'),
    };
  }
}

export async function restoreRegistrationAction(): Promise<ActionResult> {
  try {
    await restoreEventRegistration();
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to restore registration.'),
    };
  }
}

export async function inviteFriendAction(input: {
  email: string;
}): Promise<ActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please provide a valid email address.',
    };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email);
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
  message: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = contactHostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Message cannot be empty.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message);
    revalidatePath('/');
    return { ok: true, id: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to send message to the host.'),
    };
  }
}

export async function reportEventAction(input: {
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
    const result = await reportEvent(parsed.data.reason);
    revalidatePath('/');
    return { ok: true, id: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to submit event report.'),
    };
  }
}
