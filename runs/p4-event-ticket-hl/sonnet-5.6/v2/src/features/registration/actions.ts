'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionState } from '@/types/action';
import type { ReminderChannel } from '@/types/event';

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);
const invitedEmailSchema = z.email('Enter a valid email address.');

async function runMutation(mutate: () => Promise<unknown>, successMessage: string): Promise<ActionState> {
  try {
    await mutate();
  } catch {
    return { status: 'error', message: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { status: 'success', message: successMessage };
}

export async function cancelRegistration(): Promise<ActionState> {
  return runMutation(() => cancelEventRegistration(), 'Registration canceled.');
}

export async function restoreRegistration(): Promise<ActionState> {
  return runMutation(() => restoreEventRegistration(), 'Registration restored.');
}

export async function updateReminder(reminderChannel: ReminderChannel): Promise<ActionState> {
  const parsedChannel = reminderChannelSchema.safeParse(reminderChannel);
  if (!parsedChannel.success) {
    return { status: 'error', message: 'Choose Email, SMS, or None.' };
  }

  return runMutation(() => updateReminderPreference(parsedChannel.data), 'Reminder updated.');
}

export async function inviteFriend(_previousState: ActionState, formData: FormData): Promise<ActionState> {
  const parsedEmail = invitedEmailSchema.safeParse(formData.get('email'));
  if (!parsedEmail.success) {
    return { status: 'error', message: parsedEmail.error.issues[0].message };
  }

  return runMutation(() => inviteFriendToEvent(parsedEmail.data), `Invitation sent to ${parsedEmail.data}.`);
}
