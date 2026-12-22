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
import type { ReminderChannel } from '@/types/event';

const slugSchema = z.object({
  slug: z.string().trim().min(1),
});

const reminderChannelSchema = z.object({
  slug: z.string().trim().min(1),
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteFriendSchema = z.object({
  slug: z.string().trim().min(1),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.'),
});

export async function cancelRegistrationAction(input: {
  slug: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = slugSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await cancelEventRegistration(parsed.data.slug);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to cancel registration.';
    return { ok: false, error: message };
  }
}

export async function restoreRegistrationAction(input: {
  slug: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = slugSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid event identifier.' };
  }

  try {
    await restoreEventRegistration(parsed.data.slug);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to restore registration.';
    return { ok: false, error: message };
  }
}

export async function updateReminderChannelAction(input: {
  slug: string;
  reminderChannel: ReminderChannel;
}): Promise<
  | { ok: true; reminderChannel: ReminderChannel; summary: string }
  | { ok: false; error: string }
> {
  const parsed = reminderChannelSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Please choose a valid reminder option.',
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
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to update reminder preference.';
    return { ok: false, error: message };
  }
}

export async function inviteFriendAction(input: {
  slug: string;
  email: string;
}): Promise<
  | { ok: true; invitedEmail: string; invitedEmails: string[] }
  | { ok: false; error: string }
> {
  const parsed = inviteFriendSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Please enter a valid email address.',
    };
  }

  try {
    const result = await inviteFriendToEvent(
      parsed.data.email,
      parsed.data.slug,
    );
    revalidatePath('/');
    return {
      ok: true,
      invitedEmail: result.invitedEmail,
      invitedEmails: result.invitedEmails,
    };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Unable to send invitation.';
    return { ok: false, error: message };
  }
}
