'use server';

import { z } from 'zod';
import { runAction } from '@/lib/actions/run-action';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

const noInputSchema = z.undefined();

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], {
  error: 'Choose Email, SMS, or None.',
});

const inviteEmailSchema = z
  .string({ error: 'Enter an email address.' })
  .trim()
  .min(1, 'Enter an email address.')
  .pipe(z.email({ error: 'Enter a valid email address.' }));

export async function cancelRegistration(): Promise<ActionState> {
  return runAction(
    noInputSchema,
    undefined,
    () => cancelEventRegistration(),
    'Your registration has been canceled.',
  );
}

export async function restoreRegistration(): Promise<ActionState> {
  return runAction(
    noInputSchema,
    undefined,
    () => restoreEventRegistration(),
    "You're registered again.",
  );
}

export async function updateReminderChannel(channel: unknown): Promise<ActionState> {
  return runAction(
    reminderChannelSchema,
    channel,
    (value) => updateReminderPreference(value),
    'Reminder preference updated.',
  );
}

export async function inviteFriend(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    inviteEmailSchema,
    formData.get('email'),
    (email) => inviteFriendToEvent(email),
    (email) => `Invitation sent to ${email}.`,
  );
}
