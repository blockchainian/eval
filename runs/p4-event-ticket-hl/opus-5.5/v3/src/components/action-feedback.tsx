import type { ActionResult } from '@/lib/actions/action-result';
import { cn } from '@/utils/cn';

export function ActionFeedback({ id, result, className }: { id?: string; result: ActionResult; className?: string }) {
  if (result.status === 'idle') {
    return null;
  }

  const isError = result.status === 'error';

  return (
    <p
      id={id}
      role={isError ? 'alert' : 'status'}
      className={cn('text-sm font-medium', isError ? 'text-red-700' : 'text-emerald-800', className)}
    >
      {result.message}
    </p>
  );
}
