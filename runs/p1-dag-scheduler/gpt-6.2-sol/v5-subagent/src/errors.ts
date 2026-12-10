export class SchedulerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchedulerError';
  }
}

export class DuplicateTaskError extends SchedulerError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID: ${taskId}`);
    this.name = 'DuplicateTaskError';
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends SchedulerError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" has an unknown dependency "${dependencyId}"`);
    this.name = 'UnknownDependencyError';
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleDetectedError extends SchedulerError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle: ${cycle.join(' -> ')}`);
    this.name = 'CycleDetectedError';
    this.cycle = [...cycle];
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
