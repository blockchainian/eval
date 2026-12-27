export type ActionResult =
  | { status: 'success' }
  | { status: 'error'; message: string };
