'use server';

import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';
import type { ReminderChannel } from '@/types/event';

const noInputSchema = z.undefined();
const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Choose Email, SMS, or None.',
});
const inviteEmailSchema = z.string().trim().pipe(z.email('Please enter a valid email address.'));

export async function cancelRegistration(): Promise<ActionResult> {
  return runMutation(noInputSchema, undefined, () => cancelEventRegistration());
}

export async function restoreRegistration(): Promise<ActionResult> {
  return runMutation(noInputSchema, undefined, () => restoreEventRegistration());
}

export async function updateReminderChannel(channel: ReminderChannel): Promise<ActionResult> {
  return runMutation(reminderChannelSchema, channel, (value) => updateReminderPreference(value));
}

export async function inviteFriend(email: string): Promise<ActionResult> {
  return runMutation(inviteEmailSchema, email, (value) => inviteFriendToEvent(value));
}
