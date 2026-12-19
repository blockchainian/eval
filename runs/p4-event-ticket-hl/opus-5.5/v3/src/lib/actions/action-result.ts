export interface ActionResult {
  status: 'idle' | 'success' | 'error';
  message: string;
}

export const IDLE_RESULT: ActionResult = { status: 'idle', message: '' };
