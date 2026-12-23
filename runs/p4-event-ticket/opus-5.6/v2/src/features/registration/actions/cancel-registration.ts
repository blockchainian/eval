'use server';

import { cancelEventRegistration } from '@/lib/api/client';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { MutationResult } from '@/types/mutation';

export async function cancelRegistration(): Promise<MutationResult> {
  return runEventMutation(() => cancelEventRegistration());
}
