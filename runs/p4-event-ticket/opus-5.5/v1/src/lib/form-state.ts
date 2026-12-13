export type FormState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'success'; message: string; items?: string[] };

export const idleFormState: FormState = { status: 'idle' };

export function toErrorState(error: unknown, fallback: string): FormState {
  if (error instanceof Error && error.name === 'ApiRequestError') {
    return { status: 'error', message: error.message };
  }

  return { status: 'error', message: fallback };
}
