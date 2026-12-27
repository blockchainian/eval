'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError,
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type {
  EventRegistration,
  RegistrationReadiness,
  ReminderChannel,
} from '@/types/event';

export type RegistrationStatusActionResult =
  | { ok: true; registration: EventRegistration }
  | { ok: false; error: string };

export type ReminderChannelActionResult =
  | { ok: true; readiness: RegistrationReadiness }
  | { ok: false; error: string };

export type InviteFriendActionResult =
  | { ok: true; invitedEmail: string; invitedEmails: string[] }
  | { ok: false; error: string };

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);
const inviteEmailSchema = z
  .string()
  .trim()
  .email('Please provide a valid email address.');

export async function cancelRegistrationAction(): Promise<RegistrationStatusActionResult> {
  try {
    const registrationResult = await cancelEventRegistration();
    revalidatePath('/');
    return { ok: true, registration: registrationResult.registration };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(
        error,
        'Unable to cancel registration. Please try again.',
      ),
    };
  }
}

export async function restoreRegistrationAction(): Promise<RegistrationStatusActionResult> {
  try {
    const registrationResult = await restoreEventRegistration();
    revalidatePath('/');
    return { ok: true, registration: registrationResult.registration };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(
        error,
        'Unable to restore registration. Please try again.',
      ),
    };
  }
}

export async function updateReminderChannelAction(
  channel: ReminderChannel,
): Promise<ReminderChannelActionResult> {
  const parsedChannel = reminderChannelSchema.safeParse(channel);
  if (!parsedChannel.success) {
    return {
      ok: false,
      error: 'Please select a valid reminder preference.',
    };
  }

  try {
    const readinessResult = await updateReminderPreference(parsedChannel.data);
    revalidatePath('/');
    return { ok: true, readiness: readinessResult.readiness };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(
        error,
        'Unable to update reminder preference. Please try again.',
      ),
    };
  }
}

export async function inviteFriendAction(
  email: string,
): Promise<InviteFriendActionResult> {
  const parsedEmail = inviteEmailSchema.safeParse(email);
  if (!parsedEmail.success) {
    return {
      ok: false,
      error:
        parsedEmail.error.issues[0]?.message ??
        'Please provide a valid email address.',
    };
  }

  try {
    const inviteResult = await inviteFriendToEvent(parsedEmail.data);
    revalidatePath('/');
    return {
      ok: true,
      invitedEmail: inviteResult.invitedEmail,
      invitedEmails: inviteResult.invitedEmails,
    };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(
        error,
        'Unable to send invitation. Please try again.',
      ),
    };
  }
}

function formatActionError(error: unknown, fallbackMessage: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}
