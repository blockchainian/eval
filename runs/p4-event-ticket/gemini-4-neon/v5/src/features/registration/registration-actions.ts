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
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const slugInputSchema = z
  .object({
    slug: z.string().trim().min(1).optional(),
  })
  .optional();

const updateReminderChannelSchema = z.object({
  slug: z.string().trim().min(1).optional(),
  reminderChannel: z.enum(['Email', 'SMS', 'None']),
});

const inviteFriendSchema = z.object({
  slug: z.string().trim().min(1).optional(),
  email: z.string().trim().email('Please provide a valid email address.'),
});

function formatActionError(error: unknown, fallbackMessage: string): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallbackMessage;
}

export async function cancelRegistrationAction(
  input?: { slug?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = slugInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid cancellation request.',
    };
  }

  try {
    await cancelEventRegistration(parsed.data?.slug);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to cancel your registration.'),
    };
  }
}

export async function restoreRegistrationAction(
  input?: { slug?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = slugInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid registration request.',
    };
  }

  try {
    await restoreEventRegistration(parsed.data?.slug);
    revalidatePath('/');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to restore your registration.'),
    };
  }
}

export async function updateReminderChannelAction(input: {
  slug?: string;
  reminderChannel: ReminderChannel;
}): Promise<
  { ok: true; readiness: RegistrationReadiness } | { ok: false; error: string }
> {
  const parsed = updateReminderChannelSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please choose a valid reminder channel.',
    };
  }

  try {
    const result = await updateReminderPreference(
      parsed.data.reminderChannel,
      parsed.data.slug,
    );
    revalidatePath('/');
    return { ok: true, readiness: result.readiness };
  } catch (error) {
    return {
      ok: false,
      error: formatActionError(error, 'Failed to update reminder settings.'),
    };
  }
}

export async function inviteFriendAction(input: {
  slug?: string;
  email: string;
}): Promise<
  | { ok: true; invitedEmail: string; invitedEmails: string[] }
  | { ok: false; error: string }
> {
  const parsed = inviteFriendSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please provide a valid email address.',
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
    return {
      ok: false,
      error: formatActionError(error, 'Failed to send invitation.'),
    };
  }
}
