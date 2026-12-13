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
import type {
  EventGoingSummary,
  EventRegistration,
  EventTicket,
  RegistrationReadiness,
  ReminderChannel,
} from '@/types/event';

const toggleSubscriptionSchema = z.object({
  subscribed: z.boolean().optional(),
});

const reminderChannelSchema = z.object({
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteFriendSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const contactHostSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a message for the hosts.')
    .max(1000, 'Message must be 1,000 characters or fewer.'),
});

const reportEventSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please tell us why you are reporting this event.')
    .max(1000, 'Reason must be 1,000 characters or fewer.'),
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

export async function toggleSubscriptionAction(
  subscribed?: boolean,
): Promise<
  | { ok: true; isSubscribed: boolean }
  | { ok: false; error: string }
> {
  const parsed = toggleSubscriptionSchema.safeParse({ subscribed });
  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription state.' };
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
      error: formatActionError(error, 'Could not update subscription.'),
    };
  }
}

export async function cancelRegistrationAction(): Promise<
  | {
      ok: true;
      registration: EventRegistration;
      ticket: EventTicket;
      going: EventGoingSummary;
    }
  | { ok: false; error: string }
> {
  try {
    const result = await cancelEventRegistration();
    revalidatePath('/');
    return { ok: true, ...result };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Could not cancel registration.'),
    };
  }
}

export async function restoreRegistrationAction(): Promise<
  | {
      ok: true;
      registration: EventRegistration;
      ticket: EventTicket;
      going: EventGoingSummary;
    }
  | { ok: false; error: string }
> {
  try {
    const result = await restoreEventRegistration();
    revalidatePath('/');
    return { ok: true, ...result };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Could not restore registration.'),
    };
  }
}

export async function updateReminderAction(
  reminderChannel: ReminderChannel,
): Promise<
  | { ok: true; readiness: RegistrationReadiness }
  | { ok: false; error: string }
> {
  const parsed = reminderChannelSchema.safeParse({ reminderChannel });
  if (!parsed.success) {
    return { ok: false, error: 'Select Email, SMS, or None.' };
  }

  try {
    const result = await updateReminderPreference(parsed.data.reminderChannel);
    revalidatePath('/');
    return { ok: true, readiness: result.readiness };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Could not update reminder preference.'),
    };
  }
}

export async function inviteFriendAction(email: string): Promise<
  | { ok: true; invitedEmail: string; invitedEmails: string[] }
  | { ok: false; error: string }
> {
  const parsed = inviteFriendSchema.safeParse({ email });
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Please enter a valid email address.',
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
      error: formatActionError(error, 'Could not send invite.'),
    };
  }
}

export async function contactHostAction(message: string): Promise<
  | { ok: true; entryId: string }
  | { ok: false; error: string }
> {
  const parsed = contactHostSchema.safeParse({ message });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Message cannot be empty.',
    };
  }

  try {
    const result = await sendHostMessage(parsed.data.message);
    revalidatePath('/');
    return { ok: true, entryId: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Could not send message to hosts.'),
    };
  }
}

export async function reportEventAction(reason: string): Promise<
  | { ok: true; entryId: string }
  | { ok: false; error: string }
> {
  const parsed = reportEventSchema.safeParse({ reason });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Reason cannot be empty.',
    };
  }

  try {
    const result = await reportEvent(parsed.data.reason);
    revalidatePath('/');
    return { ok: true, entryId: result.entry.id };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Could not submit report.'),
    };
  }
}
