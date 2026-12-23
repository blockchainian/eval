'use server';

import { restoreEventRegistration } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { MutationResult } from '@/types/mutation';

export async function restoreRegistration(): Promise<MutationResult> {
  return runEventMutation(() => restoreEventRegistration());
}
