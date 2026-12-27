export interface MutationResult {
  errorMessage?: string;
}

export type SubmissionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; submittedText: string };

export type SubmissionAction = (
  previousState: SubmissionState,
  formData: FormData,
) => Promise<SubmissionState>;
