export type ActionResult = { ok: true } | { ok: false; message: string };

export type SubmissionState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; message: string; submittedText: string };
