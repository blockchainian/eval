import { QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from '@/lib/api/client';

const MAX_RETRIES = 1;

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ApiRequestError && error.status < 500) {
    return false;
  }

  return failureCount < MAX_RETRIES;
}

export function createQueryClient(
  overrides: { retry?: boolean; gcTime?: number } = {},
): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: overrides.retry === false ? false : shouldRetry,
        gcTime: overrides.gcTime,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
