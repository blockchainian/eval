import type {
  LifecycleEvent,
  LifecycleListener,
  Unsubscribe,
} from './types.ts';

interface Subscription {
  readonly listener: LifecycleListener;
}

export class LifecycleBus {
  private readonly subscriptions = new Set<Subscription>();

  subscribe(listener: LifecycleListener): Unsubscribe {
    const subscription: Subscription = { listener };

    this.subscriptions.add(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  emit(event: LifecycleEvent): void {
    const snapshot = Array.from(this.subscriptions);

    for (const subscription of snapshot) {
      if (this.subscriptions.has(subscription)) {
        subscription.listener(event);
      }
    }
  }
}
