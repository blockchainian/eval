'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import {
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent as submitReport,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ReminderChannel } from '@/types/event';

const text = z.string().trim().min(1);
const emailAddress = z.string().trim().pipe(z.email());
const reminderChannel = z.enum(['Email', 'SMS', 'None']);

export async function changeRegistration(going: boolean) {
  if (z.boolean().parse(going)) {
    await restoreEventRegistration();
  } else {
    await cancelEventRegistration();
  }

  revalidatePath('/');
}

export async function changeSubscription(subscribed: boolean) {
  await toggleCommunitySubscription(undefined, z.boolean().parse(subscribed));

  revalidatePath('/');
}

export async function changeReminder(channel: ReminderChannel) {
  await updateReminderPreference(reminderChannel.parse(channel));

  revalidatePath('/');
}

export async function inviteFriend(email: string) {
  await inviteFriendToEvent(emailAddress.parse(email));

  revalidatePath('/');
}

export async function contactHost(message: string) {
  await sendHostMessage(text.parse(message));

  revalidatePath('/');
}

export async function reportEvent(reason: string) {
  await submitReport(text.parse(reason));

  revalidatePath('/');
}
