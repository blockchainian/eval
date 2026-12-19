import { X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { DialogClose, DialogTitle } from '@/components/ui/dialog';

export function DialogHeading({ title }: { title: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <DialogTitle>{title}</DialogTitle>
      <DialogClose
        aria-label="Close dialog"
        className={buttonVariants({ size: 'icon', variant: 'ghost', className: 'size-11' })}
      >
        <X aria-hidden="true" size={18} />
      </DialogClose>
    </div>
  );
}
