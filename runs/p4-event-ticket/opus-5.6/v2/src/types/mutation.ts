export type MutationResult =
  | { status: 'success' }
  | { status: 'error'; message: string };

/** State of a single-field form; the submitted text lets a rejected form keep its input. */
export type FormSubmissionState =
  | { status: 'idle' }
  | (MutationResult & { submittedText: string });
