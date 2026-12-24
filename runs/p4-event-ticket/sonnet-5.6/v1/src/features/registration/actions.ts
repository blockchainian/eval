'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ActionResult } from '@/lib/actions/action-result';
import {
  ApiRequestError,
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';

const inviteEmailSchema = z
  .string()
  .trim()
  .pipe(z.email('Please enter a valid email address.'));

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Choose Email, SMS, or None.',
});

async function runRegistrationMutation(
  mutate: () => Promise<unknown>,
): Promise<ActionResult> {
  try {
    await mutate();
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/');
  return { ok: true };
}

export async function cancelRegistration(): Promise<ActionResult> {
  return runRegistrationMutation(() => cancelEventRegistration());
}

export async function restoreRegistration(): Promise<ActionResult> {
  return runRegistrationMutation(() => restoreEventRegistration());
}

export async function changeReminderChannel(
  reminderChannel: string,
): Promise<ActionResult> {
  const parsed = reminderChannelSchema.safeParse(reminderChannel);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  return runRegistrationMutation(() => updateReminderPreference(parsed.data));
}

export async function inviteFriend(email: string): Promise<ActionResult> {
  const parsed = inviteEmailSchema.safeParse(email);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  return runRegistrationMutation(() => inviteFriendToEvent(parsed.data));
}
