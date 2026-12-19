import type { TaskDefinition } from './types.ts';

export function indexDependents(tasks: Iterable<TaskDefinition>): Map<string, string[]> {
  const dependents = new Map<string, string[]>();
  for (const { id, deps = [] } of tasks) {
    for (const dependency of deps) {
      const children = dependents.get(dependency);
      if (children === undefined) {
        dependents.set(dependency, [id]);
      } else {
        children.push(id);
      }
    }
  }
  return dependents;
}
