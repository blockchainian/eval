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

export type EventActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string };

const subscriptionInputSchema = z.boolean();
const reminderChannelInputSchema = z.enum(['Email', 'SMS', 'None']);
const inviteEmailInputSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a valid email address.')
  .pipe(z.email({ error: 'Please enter a valid email address.' }));
const hostMessageInputSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a message for the host.')
  .max(1000, 'Message must be 1000 characters or fewer.');
const eventReportReasonInputSchema = z
  .string()
  .trim()
  .min(1, 'Please describe why you are reporting this event.')
  .max(1000, 'Report reason must be 1000 characters or fewer.');

export async function toggleCommunitySubscriptionAction(
  subscribed: boolean,
): Promise<EventActionResult<{ isSubscribed: boolean }>> {
  const parsedSubscription = subscriptionInputSchema.safeParse(subscribed);
  if (!parsedSubscription.success) {
    return { ok: false, error: 'Invalid subscription state.' };
  }

  try {
    const subscriptionResult = await toggleCommunitySubscription(
      DEFAULT_EVENT_SLUG,
      parsedSubscription.data,
    );
    revalidatePath('/');

    return {
      ok: true,
      data: { isSubscribed: subscriptionResult.isSubscribed },
    };
  } catch (error) {
    return toEventActionError(
      error,
      'Unable to update community subscription.',
    );
  }
}

export async function cancelRegistrationAction(): Promise<EventActionResult> {
  try {
    await cancelEventRegistration(DEFAULT_EVENT_SLUG);
    revalidatePath('/');

    return { ok: true };
  } catch (error) {
    return toEventActionError(error, 'Unable to cancel registration.');
  }
}

export async function restoreRegistrationAction(): Promise<EventActionResult> {
  try {
    await restoreEventRegistration(DEFAULT_EVENT_SLUG);
    revalidatePath('/');

    return { ok: true };
  } catch (error) {
    return toEventActionError(error, 'Unable to restore registration.');
  }
}

export async function updateReminderChannelAction(
  reminderChannel: ReminderChannel,
): Promise<
  EventActionResult<{ reminderChannel: ReminderChannel; summary: string }>
> {
  const parsedReminderChannel =
    reminderChannelInputSchema.safeParse(reminderChannel);
  if (!parsedReminderChannel.success) {
    return { ok: false, error: 'Please select a valid reminder channel.' };
  }

  try {
    const reminderResult = await updateReminderPreference(
      parsedReminderChannel.data,
      DEFAULT_EVENT_SLUG,
    );
    revalidatePath('/');

    return {
      ok: true,
      data: {
        reminderChannel: reminderResult.readiness.reminderChannel,
        summary: reminderResult.readiness.summary,
      },
    };
  } catch (error) {
    return toEventActionError(error, 'Unable to update reminder preference.');
  }
}

export async function inviteFriendAction(
  email: string,
): Promise<
  EventActionResult<{ invitedEmail: string; invitedEmails: string[] }>
> {
  const parsedInviteEmail = inviteEmailInputSchema.safeParse(email);
  if (!parsedInviteEmail.success) {
    return {
      ok: false,
      error:
        parsedInviteEmail.error.issues[0]?.message ??
        'Please enter a valid email address.',
    };
  }

  try {
    const inviteResult = await inviteFriendToEvent(
      parsedInviteEmail.data,
      DEFAULT_EVENT_SLUG,
    );
    revalidatePath('/');

    return {
      ok: true,
      data: {
        invitedEmail: inviteResult.invitedEmail,
        invitedEmails: inviteResult.invitedEmails,
      },
    };
  } catch (error) {
    return toEventActionError(error, 'Unable to send event invitation.');
  }
}

export async function contactHostAction(
  message: string,
): Promise<EventActionResult<{ id: string }>> {
  const parsedHostMessage = hostMessageInputSchema.safeParse(message);
  if (!parsedHostMessage.success) {
    return {
      ok: false,
      error:
        parsedHostMessage.error.issues[0]?.message ??
        'Please enter a message for the host.',
    };
  }

  try {
    const hostMessageResult = await sendHostMessage(
      parsedHostMessage.data,
      DEFAULT_EVENT_SLUG,
    );
    revalidatePath('/');

    return {
      ok: true,
      data: { id: hostMessageResult.entry.id },
    };
  } catch (error) {
    return toEventActionError(error, 'Unable to send message to the host.');
  }
}

export async function reportEventAction(
  reason: string,
): Promise<EventActionResult<{ id: string }>> {
  const parsedReportReason = eventReportReasonInputSchema.safeParse(reason);
  if (!parsedReportReason.success) {
    return {
      ok: false,
      error:
        parsedReportReason.error.issues[0]?.message ??
        'Please describe why you are reporting this event.',
    };
  }

  try {
    const eventReportResult = await reportEvent(
      parsedReportReason.data,
      DEFAULT_EVENT_SLUG,
    );
    revalidatePath('/');

    return {
      ok: true,
      data: { id: eventReportResult.entry.id },
    };
  } catch (error) {
    return toEventActionError(error, 'Unable to submit event report.');
  }
}

function toEventActionError(
  error: unknown,
  fallbackMessage: string,
): { ok: false; error: string } {
  if (error instanceof ApiRequestError) {
    return { ok: false, error: error.message };
  }

  return { ok: false, error: fallbackMessage };
}
