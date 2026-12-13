import { z } from 'zod';

export const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);

export const inviteSchema = z.object({
  email: z
    .string({ error: 'Enter an email address.' })
    .trim()
    .min(1, { error: 'Enter an email address.' })
    .pipe(z.email({ error: 'Enter a valid email address, like name@example.com.' })),
});
