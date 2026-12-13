'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import {
  ApiRequestError,
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const slugSchema = z.object({
  slug: z.string().min(1).default(DEFAULT_EVENT_SLUG),
});

const reminderSchema = z.object({
  slug: z.string().min(1).default(DEFAULT_EVENT_SLUG),
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteSchema = z.object({
  slug: z.string().min(1).default(DEFAULT_EVENT_SLUG),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.'),
});

export interface RegistrationActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function cancelRegistration(input: {
  slug?: string;
}): Promise<RegistrationActionResult<{ status: 'going' | 'cancelled' }>> {
  const parsed = slugSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: 'Invalid cancellation request.' };
  }

  try {
    const result = await cancelEventRegistration(parsed.data.slug);

    revalidatePath('/');

    return { ok: true, data: { status: result.registration.status } };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not cancel registration. Please try again.';

    return { ok: false, error: message };
  }
}

export async function restoreRegistration(input: {
  slug?: string;
}): Promise<RegistrationActionResult<{ status: 'going' | 'cancelled' }>> {
  const parsed = slugSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: 'Invalid registration request.' };
  }

  try {
    const result = await restoreEventRegistration(parsed.data.slug);

    revalidatePath('/');

    return { ok: true, data: { status: result.registration.status } };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not restore registration. Please try again.';

    return { ok: false, error: message };
  }
}

export async function saveReminderChannel(input: {
  slug?: string;
  reminderChannel: ReminderChannel;
}): Promise<RegistrationActionResult<{ readiness: RegistrationReadiness }>> {
  const parsed = reminderSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: 'Please select a valid reminder channel.' };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      parsed.data.slug,
    );

    revalidatePath('/');

    return { ok: true, data: { readiness: result.readiness } };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not update reminder preference. Please try again.';

    return { ok: false, error: message };
  }
}

export async function sendFriendInvite(input: {
  slug?: string;
  email: string;
}): Promise<RegistrationActionResult<{ invitedEmail: string; invitedEmails: string[] }>> {
  const parsed = inviteSchema.safeParse(input);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Please enter a valid email address.';
    return { ok: false, error: firstIssue };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email, parsed.data.slug);

    revalidatePath('/');

    return {
      ok: true,
      data: {
        invitedEmail: result.invitedEmail,
        invitedEmails: result.invitedEmails,
      },
    };
  } catch (error) {
    const message =
      error instanceof ApiRequestError
        ? error.message
        : 'Could not send invite. Please try again.';

    return { ok: false, error: message };
  }
}
