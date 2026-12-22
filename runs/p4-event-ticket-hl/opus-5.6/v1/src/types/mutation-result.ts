export type MutationResult =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; errorMessage: string; submittedText?: string };

export const IDLE_MUTATION_RESULT: MutationResult = { status: 'idle' };
