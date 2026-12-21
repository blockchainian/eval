'use server';

import 'server-only';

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

export interface FormActionState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldError?: string;
}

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
    .min(1, 'Reason cannot be empty.')
    .max(2000, 'Reason must be 2000 characters or fewer.'),
});

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  return fallback;
}

export async function toggleSubscriptionAction(
  subscribed: boolean,
): Promise<{ ok: boolean; isSubscribed?: boolean; error?: string }> {
  const parsed = subscriptionSchema.safeParse({ subscribed });
  if (!parsed.success) {
    return { ok: false, error: 'Invalid subscription state.' };
  }

  try {
    const result = await toggleCommunitySubscription(
      DEFAULT_EVENT_SLUG,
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

export async function cancelRegistrationAction(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    await cancelEventRegistration(DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to cancel registration.'),
    };
  }
}

export async function restoreRegistrationAction(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    await restoreEventRegistration(DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to restore registration.'),
    };
  }
}

export async function updateReminderAction(
  reminderChannel: ReminderChannel,
): Promise<{ ok: boolean; reminderChannel?: ReminderChannel; error?: string }> {
  const parsed = reminderSchema.safeParse({ reminderChannel });
  if (!parsed.success) {
    return { ok: false, error: 'Please select a valid reminder channel.' };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      DEFAULT_EVENT_SLUG,
    );
    revalidatePath('/');
    return {
      ok: true,
      reminderChannel: result.readiness.reminderChannel,
    };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, 'Failed to update reminder preference.'),
    };
  }
}

export async function inviteFriendAction(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const parsed = inviteSchema.safeParse({
    email: typeof formData.get('email') === 'string' ? formData.get('email') : '',
  });

  if (!parsed.success) {
    const fieldError = parsed.error.issues[0]?.message ?? 'Please provide a valid email address.';
    return {
      status: 'error',
      fieldError,
    };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email, DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return {
      status: 'success',
      message: `Invitation sent to ${result.invitedEmail}.`,
    };
  } catch (error) {
    return {
      status: 'error',
      fieldError: getErrorMessage(error, 'Failed to send invitation.'),
    };
  }
}

export async function contactHostAction(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const parsed = contactHostSchema.safeParse({
    message:
      typeof formData.get('message') === 'string' ? formData.get('message') : '',
  });

  if (!parsed.success) {
    const fieldError = parsed.error.issues[0]?.message ?? 'Message cannot be empty.';
    return {
      status: 'error',
      fieldError,
    };
  }

  try {
    await sendHostMessage(parsed.data.message, DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return {
      status: 'success',
      message: 'Your message has been sent to the host.',
    };
  } catch (error) {
    return {
      status: 'error',
      fieldError: getErrorMessage(error, 'Failed to send message to the host.'),
    };
  }
}

export async function reportEventAction(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const parsed = reportEventSchema.safeParse({
    reason:
      typeof formData.get('reason') === 'string' ? formData.get('reason') : '',
  });

  if (!parsed.success) {
    const fieldError = parsed.error.issues[0]?.message ?? 'Reason cannot be empty.';
    return {
      status: 'error',
      fieldError,
    };
  }

  try {
    await reportEvent(parsed.data.reason, DEFAULT_EVENT_SLUG);
    revalidatePath('/');
    return {
      status: 'success',
      message: 'Thank you. Your report has been submitted for review.',
    };
  } catch (error) {
    return {
      status: 'error',
      fieldError: getErrorMessage(error, 'Failed to submit report.'),
    };
  }
}
