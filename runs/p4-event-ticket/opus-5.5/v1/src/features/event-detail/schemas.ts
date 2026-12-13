import { z } from 'zod';

export const subscriptionSchema = z.boolean();

export const hostMessageSchema = z.object({
  message: z
    .string({ error: 'Write a message for the hosts.' })
    .trim()
    .min(1, { error: 'Write a message for the hosts.' })
    .max(1000, { error: 'Keep your message under 1,000 characters.' }),
});

export const reportSchema = z.object({
  reason: z
    .string({ error: 'Tell us what is wrong with this event.' })
    .trim()
    .min(1, { error: 'Tell us what is wrong with this event.' })
    .max(1000, { error: 'Keep your report under 1,000 characters.' }),
});
