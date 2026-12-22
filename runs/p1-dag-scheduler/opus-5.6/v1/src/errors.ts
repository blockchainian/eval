export class SchedulerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchedulerError';
  }
}

export class DuplicateTaskError extends SchedulerError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Task "${taskId}" is already registered`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleDetectedError extends SchedulerError {
  /** Task IDs along the cycle, starting and ending with the same ID. */
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle detected: ${cycle.join(' -> ')}`);
    this.name = 'CycleDetectedError';
    this.cycle = cycle;
  }
}

export class InvalidConfigError extends SchedulerError {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = 'InvalidConfigError';
    this.field = field;
  }
}
