'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';

async function persist(change: () => Promise<unknown>) {
  try {
    await change();
  } catch {
    return 'Something went wrong. Please try again.';
  }

  revalidatePath('/');
  return null;
}

export async function changeRegistration(status: string) {
  const result = z.enum(['going', 'cancelled']).safeParse(status);
  if (!result.success) {
    return 'Invalid registration status.';
  }

  return persist(result.data === 'going' ? restoreEventRegistration : cancelEventRegistration);
}

export async function saveReminder(channel: string) {
  const result = z.enum(['Email', 'SMS', 'None']).safeParse(channel);
  if (!result.success) {
    return 'Choose a valid reminder channel.';
  }

  return persist(() => updateReminderPreference(result.data));
}

export async function sendInvitation(email: string) {
  const result = z.string().trim().pipe(z.email()).safeParse(email);
  if (!result.success) {
    return 'Enter a valid email address.';
  }

  return persist(() => inviteFriendToEvent(result.data));
}
