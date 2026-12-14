export interface ActionResult {
  status: 'idle' | 'success' | 'error';
  message: string;
}

export const IDLE_ACTION_RESULT: ActionResult = { status: 'idle', message: '' };
