'use server';

import { cancelEventRegistration, restoreEventRegistration } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';

export async function cancelRegistration(): Promise<ActionResult> {
  return runMutation(() => cancelEventRegistration(), 'Registration cancelled.');
}

export async function restoreRegistration(): Promise<ActionResult> {
  return runMutation(() => restoreEventRegistration(), 'Registration restored.');
}
