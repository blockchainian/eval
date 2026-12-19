export type ActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; value?: string };

export const IDLE_ACTION_STATE: ActionState = { status: 'idle' };
