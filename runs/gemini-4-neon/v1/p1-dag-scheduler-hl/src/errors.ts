export class DagSchedulerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidConfigError extends DagSchedulerError {
  readonly setting: string;
  readonly taskId?: string;

  constructor(setting: string, message: string, taskId?: string) {
    super(message);
    this.setting = setting;
    if (taskId !== undefined) {
      this.taskId = taskId;
    }
  }
}

export class DuplicateTaskError extends DagSchedulerError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task identifier: "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends DagSchedulerError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${dependencyId}"`);
    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleDetectedError extends DagSchedulerError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super(`Dependency cycle detected: ${cycle.join(' -> ')}`);
    this.cycle = Object.freeze([...cycle]);
  }
}
