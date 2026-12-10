export type ValidationErrorCode =
  | 'INVALID_CONFIG'
  | 'DUPLICATE_TASK'
  | 'UNKNOWN_DEPENDENCY'
  | 'CYCLE_DETECTED';

export class DagValidationError extends Error {
  readonly code: ValidationErrorCode;

  constructor(code: ValidationErrorCode, message: string) {
    super(message);

    this.name = new.target.name;
    this.code = code;
  }
}

export class InvalidConfigError extends DagValidationError {
  readonly setting: string;

  constructor(setting: string, reason: string) {
    super('INVALID_CONFIG', `Invalid configuration for "${setting}": ${reason}`);

    this.setting = setting;
  }
}

export class DuplicateTaskError extends DagValidationError {
  readonly taskId: string;

  constructor(taskId: string) {
    super('DUPLICATE_TASK', `Duplicate task identifier "${taskId}"`);

    this.taskId = taskId;
  }
}

export class UnknownDependencyError extends DagValidationError {
  readonly taskId: string;
  readonly dependencyId: string;

  constructor(taskId: string, dependencyId: string) {
    super(
      'UNKNOWN_DEPENDENCY',
      `Task "${taskId}" depends on unknown task "${dependencyId}"`,
    );

    this.taskId = taskId;
    this.dependencyId = dependencyId;
  }
}

export class CycleDetectedError extends DagValidationError {
  readonly cycle: readonly string[];

  constructor(cycle: readonly string[]) {
    super('CYCLE_DETECTED', `Dependency cycle detected: ${cycle.join(' -> ')}`);

    this.cycle = Object.freeze([...cycle]);
  }
}
