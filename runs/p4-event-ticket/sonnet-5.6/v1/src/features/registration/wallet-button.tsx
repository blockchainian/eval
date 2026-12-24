'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function WalletButton() {
  const [isNoteShown, setIsNoteShown] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        size="icon"
        className="max-md:size-11"
        aria-label="Add to Apple Wallet"
        onClick={() => setIsNoteShown(true)}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} unoptimized />
      </Button>
      <p
        role="status"
        className="order-last w-full text-xs text-[var(--text-secondary)] empty:sr-only"
      >
        {isNoteShown ? 'Apple Wallet passes are not available yet.' : ''}
      </p>
    </>
  );
}
