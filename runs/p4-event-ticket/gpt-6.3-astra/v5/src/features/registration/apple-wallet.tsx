import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function AppleWallet() {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Apple Wallet"
        className={buttonVariants({
          variant: 'secondary',
          size: 'icon',
          className: 'max-md:size-11',
        })}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={22} height={19} />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Apple Wallet</DialogTitle>
        <DialogDescription className="my-4">
          This event doesn’t offer a Wallet pass. Show your ticket QR code at check-in.
        </DialogDescription>
        <DialogClose className={buttonVariants({ size: 'lg', className: 'w-full' })}>
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
