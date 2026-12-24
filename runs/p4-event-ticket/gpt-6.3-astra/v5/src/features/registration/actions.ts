'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';

const attendanceSchema = z.enum(['cancelled', 'going']);
const reminderSchema = z.enum(['Email', 'SMS', 'None']);

export async function changeAttendance(nextStatus: string) {
  const status = attendanceSchema.safeParse(nextStatus);
  if (!status.success) {
    return 'Invalid registration status.';
  }

  try {
    if (status.data === 'going') {
      await restoreEventRegistration();
    } else {
      await cancelEventRegistration();
    }
  } catch {
    return 'Could not update your registration. Please try again.';
  }

  revalidatePath('/');
  return null;
}

export async function changeReminder(nextChannel: string) {
  const channel = reminderSchema.safeParse(nextChannel);
  if (!channel.success) {
    return 'Select a reminder option.';
  }

  try {
    await updateReminderPreference(channel.data);
  } catch {
    return 'Could not save your reminder. Please try again.';
  }

  revalidatePath('/');
  return null;
}
