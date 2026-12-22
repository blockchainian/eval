import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/utils/cn';

export const registrationControl = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-11 gap-1.5 bg-[var(--surface-control)] px-3 text-[var(--text-secondary)] md:h-[30px]',
);
