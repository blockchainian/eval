import type { LifecycleEvent, LifecycleListener } from './types.ts';

interface Subscription {
  readonly listener: LifecycleListener;
}

/** Delivers lifecycle events synchronously, in subscription order. */
export class LifecycleNotifier {
  readonly #subscriptions = new Set<Subscription>();

  /** Returns a function that removes this subscription; calling it again does nothing. */
  subscribe(listener: LifecycleListener): () => void {
    const subscription: Subscription = { listener };
    this.#subscriptions.add(subscription);

    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  notify(event: LifecycleEvent): void {
    // The copy keeps listeners subscribed during delivery from receiving this event.
    for (const subscription of [...this.#subscriptions]) {
      if (!this.#subscriptions.has(subscription)) {
        continue;
      }

      try {
        subscription.listener(event);
      } catch {
        // An observer's failure must not change the outcome of the run.
      }
    }
  }
}
