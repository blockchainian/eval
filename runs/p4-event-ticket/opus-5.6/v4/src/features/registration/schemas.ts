import { z } from 'zod';

export const reminderChannels = ['Email', 'SMS', 'None'] as const;

export const reminderChannelSchema = z.enum(reminderChannels, {
  error: 'Choose Email, SMS, or None.',
});

export const friendEmailSchema = z
  .string()
  .trim()
  .pipe(z.email('Please provide a valid email address.'));
