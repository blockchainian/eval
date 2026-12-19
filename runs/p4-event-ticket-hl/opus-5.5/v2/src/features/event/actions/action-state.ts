export interface ActionState {
  status: 'idle' | 'success' | 'error';
  message: string;
}

export const IDLE_ACTION_STATE: ActionState = { status: 'idle', message: '' };

export type FormAction = (
  previousState: ActionState,
  formData: FormData,
) => Promise<ActionState>;
