'use client';

import Link from 'next/link';
import { PiggyBank } from 'lucide-react';
import { useOwnership } from '@/hooks/useContract';
import { ADMIN_ENABLED } from '@/lib/contracts';
import { cn } from '@/lib/utils';
import { WalletButton } from '@/components/WalletButton';

/** `compact` drops the name on phones, where the owner's Admin link needs the room. */
function Logo({ compact }: { compact: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <PiggyBank className="h-6 w-6" strokeWidth={1.75} />
      <span className={cn('font-display text-lg font-bold tracking-tight', compact && 'hidden sm:inline')}>AssetStrategy</span>
    </span>
  );
}

const linkClass =
  'inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-white/75 transition-colors duration-200 hover:text-white';

export function Header() {
  const { isOwner, isPendingOwner } = useOwnership();
  const canAdmin = ADMIN_ENABLED && (isOwner || isPendingOwner);

  return (
    <header className="sticky top-0 z-40 bg-ink text-white">
      <div className="container flex h-16 items-center justify-between gap-2">
        <Link href="/" aria-label="AssetStrategy home" className="inline-flex h-11 items-center">
          <Logo compact={canAdmin} />
        </Link>

        <div className="flex items-center sm:gap-1">
          {canAdmin && (
            <Link href="/admin" className={linkClass}>
              Admin
            </Link>
          )}
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
