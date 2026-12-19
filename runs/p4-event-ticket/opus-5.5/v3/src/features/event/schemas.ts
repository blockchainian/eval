import { z } from 'zod';

export const emptyInputSchema = z.undefined();

export const subscriptionSchema = z.boolean();

export const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);

export const inviteEmailSchema = z
  .string()
  .trim()
  .pipe(z.email({ error: 'Enter a valid email address.' }));

export const hostMessageSchema = z
  .string()
  .trim()
  .min(1, { error: 'Write a message for the host.' })
  .max(2000, { error: 'Keep your message under 2000 characters.' });

export const reportReasonSchema = z
  .string()
  .trim()
  .min(1, { error: 'Tell us what is wrong with this event.' })
  .max(2000, { error: 'Keep your report under 2000 characters.' });
