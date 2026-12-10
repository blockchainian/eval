export type ValidationIssue =
  | { readonly code: 'invalid-configuration'; readonly setting: string; readonly taskId?: string }
  | { readonly code: 'duplicate-task'; readonly taskId: string }
  | { readonly code: 'unknown-dependency'; readonly taskId: string; readonly dependencyId: string }
  | { readonly code: 'dependency-cycle'; readonly cycle: readonly string[] };

function describe(issue: ValidationIssue): string {
  switch (issue.code) {
    case 'invalid-configuration':
      return `Invalid configuration: ${issue.setting}${issue.taskId === undefined ? '' : ` for task ${JSON.stringify(issue.taskId)}`}`;
    case 'duplicate-task':
      return `Duplicate task ID ${JSON.stringify(issue.taskId)}`;
    case 'unknown-dependency':
      return `Task ${JSON.stringify(issue.taskId)} has unknown dependency ${JSON.stringify(issue.dependencyId)}`;
    case 'dependency-cycle':
      return `Dependency cycle: ${JSON.stringify(issue.cycle)}`;
  }
}

export class ValidationError extends Error {
  readonly issue: ValidationIssue;

  constructor(issue: ValidationIssue) {
    super(describe(issue));
    this.name = 'ValidationError';
    this.issue = issue;
  }
}
