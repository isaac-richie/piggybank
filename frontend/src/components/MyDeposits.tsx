'use client';

import { useState } from 'react';
import { isAddress, type Address } from 'viem';
import { AlertCircle, ChevronDown, Loader2, Send } from 'lucide-react';
import { explorerTxUrl, isUnsafeRecipient, useIsWrongNetwork, useVaultActions, useVaultStatus, useWalletBalances, type Lock as LockData } from '@/hooks/useContract';
import { useNow } from '@/hooks/useNow';
import { assetById } from '@/lib/assets';
import { describeLock } from '@/lib/lock-duration';
import { cn, formatAmount, formatShortDate, sanitizeAmountInput, tryParseAmount } from '@/lib/utils';
import { getTxErrorMessage } from '@/lib/tx-errors';
import { toast } from '@/hooks/use-toast';
import { AssetIcon } from '@/components/AssetIcon';
import { Skeleton } from '@/components/ui/skeleton';

export type LockView = 'open' | 'closed';
type Status = 'locked' | 'ready' | 'closed';

const statusOf = (lock: LockData, now: number): Status =>
  lock.isWithdrawn ? 'closed' : now >= lock.unlockTime ? 'ready' : 'locked';

type Props = {
  locks: LockData[];
  isLoading: boolean;
  view: LockView;
  onViewChange: (view: LockView) => void;
  onStart: () => void;
};

export function MyDeposits({ locks, isLoading, view, onViewChange, onStart }: Props) {
  const now = useNow();
  const by = (status: Status) => locks.filter((l) => statusOf(l, now) === status).sort((a, b) => a.unlockTime - b.unlockTime);
  const ready = by('ready');
  const locked = by('locked');
  const closed = by('closed').reverse();
  const isEmpty = view === 'open' ? ready.length + locked.length === 0 : closed.length === 0;

  return (
    <section>
      {/* Phones switch views from the bottom nav. */}
      <div role="tablist" className="mb-8 hidden gap-8 border-b border-border lg:flex">
        {([['open', 'Your locks', ready.length + locked.length], ['closed', 'History', closed.length]] as const).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => onViewChange(id)}
            className={cn(
              '-mb-px border-b-2 pb-3 font-display text-2xl font-bold tracking-tight transition-colors duration-200',
              view === id ? 'border-brand' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {label} <span className="font-sans text-base font-medium text-muted-foreground">{count}</span>
          </button>
        ))}
      </div>
      {view === 'closed' && <h2 className="mb-2 font-display text-2xl font-bold tracking-tight lg:hidden">History</h2>}

      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : isEmpty ? (
        <EmptyState view={view} onStart={onStart} />
      ) : view === 'closed' ? (
        <LockGroup locks={closed} now={now} />
      ) : (
        <div className="space-y-8">
          {ready.length > 0 && <LockGroup title="Ready to withdraw" locks={ready} now={now} />}
          {locked.length > 0 && <LockGroup title="Locked" locks={locked} now={now} />}
        </div>
      )}
    </section>
  );
}

function LockGroup({ title, locks, now }: { title?: string; locks: LockData[]; now: number }) {
  return (
    <div>
      {title && <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>}
      <ul className="divide-y divide-border">
        {locks.map((lock) => (
          <LockRow key={lock.id} lock={lock} now={now} />
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ view, onStart }: { view: LockView; onStart: () => void }) {
  if (view === 'closed') {
    return <p className="py-6 text-muted-foreground">Locks you withdraw will be listed here.</p>;
  }
  return (
    <div className="py-6">
      <p className="font-display text-xl font-bold">Start your first lock</p>
      <p className="mt-1 max-w-sm text-muted-foreground">Choose an amount and a date.</p>
      <button
        type="button"
        onClick={onStart}
        className="mt-5 h-12 rounded-lg bg-brand px-6 font-semibold text-brand-foreground transition-colors duration-200 hover:bg-ink lg:hidden"
      >
        New lock
      </button>
    </div>
  );
}

function formatCountdown(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.max(1, Math.floor((seconds % 3600) / 60));
  if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'}`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes} min`;
}

function LockRow({ lock, now }: { lock: LockData; now: number }) {
  const asset = assetById(Number(lock.assetType));
  const status = statusOf(lock, now);
  const start = Number(lock.depositTime);
  const progress = Math.min(100, Math.max(0, ((now - start) / Number(lock.lockDuration)) * 100));

  const { topUp, withdraw, forward, pending, isBusy } = useVaultActions();
  const { isPaused } = useVaultStatus();
  const wrongNetwork = useIsWrongNetwork();
  const balances = useWalletBalances();

  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<'topup' | 'forward' | null>(null);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [forwardTo, setForwardTo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const blocked = isBusy || wrongNetwork;
  // A pause stops money coming in; withdrawals always stay open.
  const topUpBlocked = blocked || isPaused;
  const parsedTopUp = tryParseAmount(topUpAmount, asset.decimals);
  const balance = balances[asset.symbol];
  const topUpTooBig = parsedTopUp !== null && balance !== undefined && parsedTopUp > balance;
  const forwardUnsafe = isUnsafeRecipient(forwardTo);
  const forwardValid = isAddress(forwardTo) && !forwardUnsafe;
  const isPendingKey = (key: string) => pending?.key === `${key}-${lock.id}`;

  const togglePanel = (next: 'topup' | 'forward') => {
    setError(null);
    setPanel((current) => (current === next ? null : next));
  };

  const runAction = async (action: () => Promise<string>, title: string, onDone?: () => void) => {
    setError(null);
    try {
      const hash = await action();
      toast({
        title,
        description: (
          <a className="font-semibold underline" href={explorerTxUrl(hash)} target="_blank" rel="noopener noreferrer">
            View transaction
          </a>
        ),
      });
      onDone?.();
    } catch (err) {
      console.error(`${title} failed:`, err);
      setError(getTxErrorMessage(err));
    }
  };

  const showDetails = expanded || status === 'ready';
  const amountText = formatAmount(lock.amount, asset.decimals, asset.displayDecimals);

  const outlineButton =
    'inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-input px-4 text-sm font-semibold transition-colors duration-200 hover:border-foreground disabled:opacity-50 sm:flex-none sm:px-6';

  const summary = (
    <>
      <AssetIcon asset={asset} className={cn('h-10 w-10', status === 'closed' && 'opacity-50')} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-lg font-bold leading-tight tabular">
          {amountText} {asset.symbol}
        </span>
        <span className="block text-sm text-muted-foreground">
          {/* Closed before its date: the vault owner paid it back early. */}
          {status === 'closed' && now < lock.unlockTime
            ? 'Returned early'
            : `${status === 'locked' ? 'Unlocks' : 'Unlocked'} ${formatShortDate(lock.unlockTime)}`}
        </span>
      </span>
      {status === 'locked' && (
        <span className="shrink-0 text-sm font-semibold tabular">{formatCountdown(lock.unlockTime - now)}</span>
      )}
    </>
  );

  return (
    <li className="py-1">
      {status === 'locked' ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded((v) => !v);
            setPanel(null);
          }}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          {summary}
          <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200', expanded && 'rotate-180')} />
        </button>
      ) : (
        <div className="flex items-center gap-3 py-4">{summary}</div>
      )}

      {status !== 'closed' && showDetails && (
        <div className="pb-5">
          {status === 'locked' && (
            <>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-accent"
                role="progressbar"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Lock progress"
              >
                <div className="h-full bg-brand" style={{ width: `${progress}%` }} />
              </div>
              <p className="mb-4 mt-3 text-sm text-muted-foreground">
                Locked for {describeLock(Number(lock.lockDuration))}, since {formatShortDate(start)}
              </p>
              <button
                type="button"
                onClick={() => togglePanel('topup')}
                disabled={topUpBlocked && panel !== 'topup'}
                className={cn(outlineButton, 'w-full sm:w-auto')}
              >
                {panel === 'topup' ? 'Cancel' : 'Add money'}
              </button>
            </>
          )}

          {status === 'ready' && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => runAction(() => withdraw(lock.id), 'Withdrawn to your wallet')}
                disabled={blocked}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground transition-colors duration-200 hover:bg-ink disabled:opacity-50 sm:flex-none sm:px-8"
              >
                {isPendingKey('withdraw') && <Loader2 className="h-4 w-4 animate-spin" />}
                {isPendingKey('withdraw') ? 'Withdrawing…' : 'Withdraw'}
              </button>
              <button type="button" onClick={() => togglePanel('forward')} disabled={blocked && panel !== 'forward'} className={outlineButton}>
                {panel === 'forward' ? 'Cancel' : 'Send elsewhere'}
              </button>
            </div>
          )}

      {panel === 'topup' && status === 'locked' && (
        <div className="mt-5">
          <label htmlFor={`topup-${lock.id}`} className="text-sm font-semibold">
            Add {asset.symbol} to this lock
            {balance !== undefined && (
              <span className="ml-1 font-normal text-muted-foreground">
                · balance {formatAmount(balance, asset.decimals, asset.displayDecimals)}
              </span>
            )}
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <div className={cn('flex h-12 items-center rounded-lg border bg-card px-3 sm:flex-1', topUpTooBig ? 'border-destructive' : 'border-input')}>
              <input
                id={`topup-${lock.id}`}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(sanitizeAmountInput(e.target.value, asset.decimals))}
                className="w-0 min-w-0 flex-1 bg-transparent font-display text-lg font-semibold tabular outline-none"
              />
              <span className="text-sm font-semibold text-muted-foreground">{asset.symbol}</span>
            </div>
            <button
              type="button"
              disabled={topUpBlocked || !parsedTopUp || topUpTooBig}
              onClick={() =>
                parsedTopUp &&
                runAction(() => topUp(asset.symbol, lock.id, parsedTopUp), `Added ${topUpAmount} ${asset.symbol}`, () => {
                  setTopUpAmount('');
                  setPanel(null);
                })
              }
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {isPendingKey('topup') && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPendingKey('topup')
                ? pending?.step === 'approve'
                  ? `Approving ${asset.symbol}…`
                  : 'Adding…'
                : topUpTooBig
                  ? `Not enough ${asset.symbol}`
                  : 'Add money'}
            </button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">The unlock date stays the same.</p>
        </div>
      )}

      {panel === 'forward' && status === 'ready' && (
        <div className="mt-5">
          <label htmlFor={`forward-${lock.id}`} className="text-sm font-semibold">
            Destination address
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id={`forward-${lock.id}`}
              autoComplete="off"
              spellCheck={false}
              placeholder="0x…"
              value={forwardTo}
              onChange={(e) => setForwardTo(e.target.value.trim())}
              className={cn(
                'h-12 w-full min-w-0 rounded-lg sm:flex-1 border bg-card px-3 font-mono text-base outline-none sm:text-sm',
                forwardTo && !forwardValid ? 'border-destructive' : 'border-input'
              )}
            />
            <button
              type="button"
              disabled={blocked || !forwardValid}
              onClick={() =>
                runAction(() => forward(lock.id, forwardTo as Address), 'Funds sent', () => {
                  setForwardTo('');
                  setPanel(null);
                })
              }
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {isPendingKey('forward') ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {isPendingKey('forward') ? 'Sending…' : 'Send'}
            </button>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {forwardUnsafe
              ? 'That’s a contract, not a wallet. Funds sent there would be lost.'
              : forwardTo && !forwardValid
              ? 'That doesn’t look like a valid address.'
              : `Sends the full ${amountText} ${asset.symbol}. Double-check the address — this can’t be undone.`}
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-3 flex items-start gap-2.5 rounded-lg bg-destructive-soft p-3.5 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}
        </div>
      )}
    </li>
  );
}
