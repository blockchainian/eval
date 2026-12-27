export class SchedulerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class DuplicateTaskError extends SchedulerError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Task "${taskId}" is already registered`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleDetectedError extends SchedulerError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle detected: ${cycle.join(' -> ')}`);
    this.cycle = [...cycle];
  }
}

export class InvalidConfigError extends SchedulerError {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.field = field;
  }
}
