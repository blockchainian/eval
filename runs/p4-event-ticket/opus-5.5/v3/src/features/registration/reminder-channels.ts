import type { ReminderChannel } from '@/types/event';

export const REMINDER_CHANNELS = ['Email', 'SMS', 'None'] as const satisfies readonly ReminderChannel[];
