'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ReminderChannel } from '@/types/event';

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);
const inviteEmailSchema = z
  .string()
  .trim()
  .email('Please provide a valid email address.');

export async function cancelRegistrationAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  try {
    await cancelEventRegistration();
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to cancel your registration right now.',
    };
  }
}

export async function restoreRegistrationAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  try {
    await restoreEventRegistration();
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to restore your registration right now.',
    };
  }
}

export async function updateReminderAction(
  reminderChannel: ReminderChannel,
): Promise<
  | { ok: true; reminderChannel: ReminderChannel; summary: string }
  | { ok: false; error: string }
> {
  const parsedChannel = reminderChannelSchema.safeParse(reminderChannel);
  if (!parsedChannel.success) {
    return {
      ok: false,
      error: 'Please select a valid reminder channel.',
    };
  }

  try {
    const response = await updateReminderPreference(parsedChannel.data);
    revalidatePath('/');
    return {
      ok: true,
      reminderChannel: response.readiness.reminderChannel,
      summary: response.readiness.summary,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to update your reminder preference right now.',
    };
  }
}

export async function inviteFriendAction(
  email: string,
): Promise<
  | { ok: true; invitedEmail: string; invitedEmails: string[] }
  | { ok: false; error: string }
> {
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
    const response = await inviteFriendToEvent(parsedEmail.data);
    revalidatePath('/');
    return {
      ok: true,
      invitedEmail: response.invitedEmail,
      invitedEmails: response.invitedEmails,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to send the invitation right now.',
    };
  }
}
