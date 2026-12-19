import { ApiRequestError } from '@/lib/api/client';

export function describeApiError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}
