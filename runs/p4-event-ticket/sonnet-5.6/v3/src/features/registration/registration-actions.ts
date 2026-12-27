'use server';

import { z } from 'zod';
import { runMutation } from '@/lib/actions/run-mutation';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionResult } from '@/types/action';
import type { ReminderChannel } from '@/types/event';

const inviteEmailSchema = z.string().trim().pipe(z.email('Please provide a valid email address.'));

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Please choose Email, SMS, or None.',
});

export async function cancelRegistration(): Promise<ActionResult> {
  return runMutation(() => cancelEventRegistration());
}

export async function restoreRegistration(): Promise<ActionResult> {
  return runMutation(() => restoreEventRegistration());
}

export async function updateReminderChannel(reminderChannel: ReminderChannel): Promise<ActionResult> {
  const parsedChannel = reminderChannelSchema.safeParse(reminderChannel);
  if (!parsedChannel.success) {
    return { ok: false, error: parsedChannel.error.issues[0].message };
  }

  return runMutation(() => updateReminderPreference(parsedChannel.data));
}

export async function inviteFriend(email: string): Promise<ActionResult> {
  const parsedEmail = inviteEmailSchema.safeParse(email);
  if (!parsedEmail.success) {
    return { ok: false, error: parsedEmail.error.issues[0].message };
  }

  return runMutation(() => inviteFriendToEvent(parsedEmail.data));
}
