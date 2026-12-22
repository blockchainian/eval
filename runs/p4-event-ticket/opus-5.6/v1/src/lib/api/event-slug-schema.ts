import { z } from 'zod';

export const eventSlugSchema = z
  .string('Event is missing.')
  .regex(/^[a-z0-9-]+$/, 'Event is invalid.');
