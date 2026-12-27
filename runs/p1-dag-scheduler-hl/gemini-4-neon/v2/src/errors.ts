export class TaskSchedulerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidTaskConfigError extends TaskSchedulerError {
  readonly setting: string;

  constructor(setting: string, reason: string) {
    super(`Invalid task scheduler configuration for "${setting}": ${reason}`);
    this.setting = setting;
  }
}

export class DuplicateTaskIdError extends TaskSchedulerError {
  readonly taskId: string;

  constructor(taskId: string) {
    super(`Duplicate task ID: "${taskId}"`);
    this.taskId = taskId;
  }
}

export class UnknownTaskDependencyError extends TaskSchedulerError {
  readonly taskId: string;
  readonly missingDependencyId: string;

  constructor(taskId: string, missingDependencyId: string) {
    super(`Task "${taskId}" depends on unknown task "${missingDependencyId}"`);
    this.taskId = taskId;
    this.missingDependencyId = missingDependencyId;
  }
}

export class TaskDependencyCycleError extends TaskSchedulerError {
  readonly cycleTaskIds: readonly string[];

  constructor(cycleTaskIds: readonly string[]) {
    super(`Dependency cycle detected: ${cycleTaskIds.join(' -> ')}`);
    this.cycleTaskIds = Object.freeze([...cycleTaskIds]);
  }
}
