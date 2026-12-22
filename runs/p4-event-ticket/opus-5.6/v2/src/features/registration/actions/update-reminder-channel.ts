'use server';

import { z } from 'zod';
import { REMINDER_CHANNELS } from '@/features/registration/reminder-channels';
import { updateReminderPreference } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { ReminderChannel } from '@/types/event';
import type { MutationResult } from '@/types/mutation';

const reminderChannelSchema = z.enum(REMINDER_CHANNELS);

export async function updateReminderChannel(
  reminderChannel: ReminderChannel,
): Promise<MutationResult> {
  const parsedChannel = reminderChannelSchema.safeParse(reminderChannel);

  if (!parsedChannel.success) {
    return { status: 'error', message: 'Please choose Email, SMS, or None.' };
  }

  return runEventMutation(() => updateReminderPreference(parsedChannel.data));
}
