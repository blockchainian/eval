import 'server-only';

import { ApiRequestError } from '@/lib/api/client';
import type { ActionState } from '@/types/action';

/** Converts a failed API call into form state, keeping messages the API wrote for the user. */
export function buildActionErrorState(error: unknown): ActionState {
  const message =
    error instanceof ApiRequestError
      ? error.message
      : 'Something went wrong. Please try again.';

  return { status: 'error', message };
}
