'use server';

import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None'], 'Choose Email, SMS, or None.');
const friendEmailSchema = z.string().trim().pipe(z.email('Please provide a valid email address.'));

export async function cancelRegistration() {
  return runMutation(z.undefined(), undefined, () => cancelEventRegistration());
}

export async function restoreRegistration() {
  return runMutation(z.undefined(), undefined, () => restoreEventRegistration());
}

export async function updateReminderChannel(reminderChannel: string) {
  return runMutation(reminderChannelSchema, reminderChannel, (channel) =>
    updateReminderPreference(channel),
  );
}

export async function inviteFriend(email: string) {
  return runMutation(friendEmailSchema, email, (friendEmail) => inviteFriendToEvent(friendEmail));
}
