export type ActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string };

export const IDLE_ACTION_STATE: ActionState = { status: 'idle' };
