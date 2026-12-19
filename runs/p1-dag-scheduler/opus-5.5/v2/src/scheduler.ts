import { DuplicateTaskError, InvalidConfigError } from './errors.ts';
import { executeRun, type RegisteredTask } from './execution.ts';
import { validateGraph } from './graph.ts';
import type { FailureMode, RunEvent, RunSummary, SchedulerOptions, TaskDefinition } from './types.ts';
import { validateTaskFields } from './validation.ts';

const FAILURE_MODES: readonly FailureMode[] = ['fail-fast', 'continue-on-error'];

export class DagScheduler {
  readonly #concurrency: number;
  readonly #failureMode: FailureMode;
  readonly #signal: AbortSignal | undefined;
  readonly #tasks = new Map<string, RegisteredTask>();
  readonly #listeners = new Set<(event: RunEvent) => void>();

  constructor(options: SchedulerOptions = {}) {
    const { concurrency = Infinity, failureMode = 'fail-fast', signal } = options;

    if (concurrency !== Infinity && !(Number.isInteger(concurrency) && concurrency >= 1)) {
      throw new InvalidConfigError('concurrency', 'concurrency must be Infinity or a positive integer');
    }
    if (!FAILURE_MODES.includes(failureMode)) {
      throw new InvalidConfigError('failureMode', `failureMode must be one of: ${FAILURE_MODES.join(', ')}`);
    }

    this.#concurrency = concurrency;
    this.#failureMode = failureMode;
    this.#signal = signal;
  }

  addTask<T>(task: TaskDefinition<T>): this {
    validateTaskFields(task);
    if (this.#tasks.has(task.id)) {
      throw new DuplicateTaskError(task.id);
    }

    this.#tasks.set(task.id, { definition: task, deps: [...new Set(task.deps ?? [])] });

    return this;
  }

  onEvent(listener: (event: RunEvent) => void): () => void {
    const entry = (event: RunEvent): void => listener(event);
    this.#listeners.add(entry);

    return () => {
      this.#listeners.delete(entry);
    };
  }

  validate(): void {
    validateGraph([...this.#tasks.values()].map((task) => task.definition));
  }

  async run(signal?: AbortSignal): Promise<RunSummary> {
    this.validate();

    return executeRun({
      tasks: new Map(this.#tasks),
      concurrency: this.#concurrency,
      failureMode: this.#failureMode,
      signals: [this.#signal, signal],
      emit: (event) => {
        for (const listener of [...this.#listeners]) {
          listener(event);
        }
      },
    });
  }
}
