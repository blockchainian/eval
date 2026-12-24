'use server';

import { z } from 'zod';
import { updateReminderPreference } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';
import type { ReminderChannel } from '@/types/event';

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);

export async function updateReminder(reminderChannel: ReminderChannel): Promise<ActionResult> {
  const parsedChannel = reminderChannelSchema.safeParse(reminderChannel);

  if (!parsedChannel.success) {
    return { status: 'error', message: 'Choose Email, SMS, or None.' };
  }

  return runMutation(() => updateReminderPreference(parsedChannel.data), 'Reminder updated.');
}
