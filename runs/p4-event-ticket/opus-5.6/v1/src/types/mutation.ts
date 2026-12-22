export type MutationResult = { ok: true } | { ok: false; errorMessage: string };

export type TextFormState =
  | { status: 'idle' }
  | { status: 'success'; submittedText: string }
  | { status: 'error'; submittedText: string; errorMessage: string };
