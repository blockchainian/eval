import type { LifecycleEvent, LifecycleListener } from './types.ts';

interface Subscription {
  readonly listener: LifecycleListener;
}

/** Delivers lifecycle events synchronously, in subscription order. */
export class LifecycleNotifier {
  readonly #subscriptions = new Set<Subscription>();

  /** Returns an idempotent function that removes only this subscription. */
  subscribe(listener: LifecycleListener): () => void {
    const subscription: Subscription = { listener };
    this.#subscriptions.add(subscription);

    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  notify(event: LifecycleEvent): void {
    // Iterate over a copy so that listeners added by a listener wait for the next event.
    for (const subscription of [...this.#subscriptions]) {
      if (!this.#subscriptions.has(subscription)) {
        continue;
      }
      try {
        subscription.listener(event);
      } catch {
        // Listeners only observe: a failing one must not affect the run or other listeners.
      }
    }
  }
}
