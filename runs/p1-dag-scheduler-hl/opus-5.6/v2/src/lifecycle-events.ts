export type TaskStatus = 'succeeded' | 'failed' | 'skipped' | 'cancelled';

export interface TaskStartEvent {
  readonly type: 'start';
  readonly taskId: string;
  /** 1-based number of the attempt about to be invoked. */
  readonly attempt: number;
}

export interface TaskRetryEvent {
  readonly type: 'retry';
  readonly taskId: string;
  /** 1-based number of the attempt that failed. */
  readonly attempt: number;
  readonly error: unknown;
}

export interface TaskCompleteEvent {
  readonly type: 'complete';
  readonly taskId: string;
  readonly status: TaskStatus;
  /** Total number of invocations. */
  readonly attempts: number;
}

export type LifecycleEvent = TaskStartEvent | TaskRetryEvent | TaskCompleteEvent;
export type LifecycleListener = (event: LifecycleEvent) => void;

export class LifecycleEventPublisher {
  readonly #subscriptions = new Set<{ readonly listener: LifecycleListener }>();

  /** Returns an idempotent function that removes only this subscription. */
  subscribe(listener: LifecycleListener): () => void {
    const subscription = { listener };
    this.#subscriptions.add(subscription);
    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  /** Delivers the event to every listener and returns the errors they threw. */
  publish(event: LifecycleEvent): unknown[] {
    Object.freeze(event);
    const listenerErrors: unknown[] = [];

    // Listeners may subscribe or unsubscribe during delivery, so iterate over a copy.
    for (const subscription of [...this.#subscriptions]) {
      if (!this.#subscriptions.has(subscription)) {
        continue;
      }
      try {
        subscription.listener(event);
      } catch (error) {
        listenerErrors.push(error);
      }
    }

    return listenerErrors;
  }
}
