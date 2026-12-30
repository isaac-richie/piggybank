'use client';

import { ASSET_LIST, type AssetSymbol } from '@/lib/assets';
import { formatAmount, formatShortDate, formatUsd, toUsd } from '@/lib/utils';
import { useUsdPrices } from '@/hooks/useContract';
import { AssetIcon } from '@/components/AssetIcon';
import { Skeleton } from '@/components/ui/skeleton';

type Props = {
  locked: Record<AssetSymbol, bigint>;
  activeCount: number;
  readyCount: number;
  nextUnlock: number | null;
  isLoading: boolean;
};

export function Balance({ locked, activeCount, readyCount, nextUnlock, isLoading }: Props) {
  const prices = useUsdPrices();
  const value = (symbol: AssetSymbol, decimals: number) => (prices ? toUsd(locked[symbol], decimals, prices[symbol]) : null);
  const total = prices ? ASSET_LIST.reduce((sum, a) => sum + value(a.symbol, a.decimals)!, 0) : null;

  // Only what they hold: rows of zeros say nothing.
  const held = ASSET_LIST.filter((a) => locked[a.symbol] > 0n);

  const status =
    readyCount > 0
      ? `${readyCount} ${readyCount === 1 ? 'lock is' : 'locks are'} ready to withdraw`
      : nextUnlock
        ? `Next unlock ${formatShortDate(nextUnlock)}`
        : 'Nothing locked yet';

  return (
    <section className="bg-ink text-white">
      <div className="container grid gap-8 pb-8 pt-6 sm:pt-10 lg:grid-cols-2 lg:items-end lg:gap-16 lg:pb-12">
        <div className="animate-fade-up">
          <h1 className="text-sm text-white/75">Total saved</h1>
          {isLoading ? (
            <Skeleton className="mt-2 h-12 w-48 bg-white/10" />
          ) : (
            <p className="mt-1 font-display text-5xl font-bold tracking-tight tabular sm:text-6xl">
              {total !== null ? formatUsd(total) : `${activeCount} ${activeCount === 1 ? 'lock' : 'locks'}`}
            </p>
          )}
          {!isLoading && <p className="mt-3 text-sm text-white/75">{status}</p>}
        </div>

        {held.length > 0 && (
          <dl className="divide-y divide-white/15 border-y border-white/15">
            {held.map((asset) => {
              const usd = value(asset.symbol, asset.decimals);
              return (
                <div key={asset.symbol} className="flex items-center gap-3 py-3">
                  <AssetIcon asset={asset} className="h-8 w-8 text-sm" />
                  <dt className="text-sm font-medium">{asset.symbol}</dt>
                  <dd className="ml-auto text-right tabular">
                    <span className="font-semibold">{formatAmount(locked[asset.symbol], asset.decimals, asset.displayDecimals)}</span>
                    {usd !== null && asset.symbol !== 'USDC' && (
                      <span className="block text-xs text-white/70">{formatUsd(usd)}</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
    </section>
  );
}
