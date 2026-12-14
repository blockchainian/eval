import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/utils/cn';

export const cardButtonClassName = cn(
  buttonVariants({ variant: 'secondary' }),
  'h-11 bg-control px-3 text-[13.5px] text-ink-secondary hover:bg-[#e5e4e9] hover:text-ink active:bg-[#dedde3] md:h-[30px] [&_svg]:size-4',
);

export const cardIconButtonClassName = cn(cardButtonClassName, 'w-11 px-0 md:w-[30px]');
