'use client';

import { useState } from 'react';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { useIsWrongNetwork, useLockLimits, useUsdPrices, useVaultActions, useVaultStatus, useWalletBalances, explorerTxUrl } from '@/hooks/useContract';
import { ASSETS, ASSET_LIST, type AssetSymbol } from '@/lib/assets';
import { LOCK_DURATIONS, NETWORK_CONFIG } from '@/lib/contracts';
import { describeLock, resolveDuration, type DurationChoice } from '@/lib/lock-duration';
import { cn, formatAmount, formatShortDate, formatUsd, sanitizeAmountInput, toUsd, tryParseAmount } from '@/lib/utils';
import { getTxErrorMessage } from '@/lib/tx-errors';
import { useNow } from '@/hooks/useNow';
import { AssetIcon } from '@/components/AssetIcon';
import { DurationPicker } from '@/components/DurationPicker';
import { Sheet } from '@/components/Sheet';

// Anything longer than the longest plan needs an explicit confirmation.
const LONGEST_PLAN = Math.max(...Object.values(LOCK_DURATIONS));

const primaryButton =
  'inline-flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-brand text-base font-semibold text-brand-foreground transition-colors duration-200 hover:bg-ink disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground';

type Receipt = { hash: string; amount: string; symbol: AssetSymbol; unlockAt: number };

export function DepositForm({ onCreated }: { onCreated?: () => void }) {
  const balances = useWalletBalances();
  const prices = useUsdPrices();
  const { deposit, pending, isBusy } = useVaultActions();
  const { isPaused } = useVaultStatus();
  const wrongNetwork = useIsWrongNetwork();
  const limits = useLockLimits();
  const now = useNow();

  const [symbol, setSymbol] = useState<AssetSymbol>('USDC');
  const [amount, setAmount] = useState('');
  const [choice, setChoice] = useState<DurationChoice>({ kind: 'plan', plan: '3 months' });
  const [reviewing, setReviewing] = useState(false);
  const [acceptedLong, setAcceptedLong] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);

  const asset = ASSETS[symbol];
  const balance = balances[symbol];
  const parsed = tryParseAmount(amount, asset.decimals);
  const insufficient = parsed !== null && balance !== undefined && parsed > balance;
  const { seconds, error: durationError } = resolveDuration(choice, limits);
  const unlockAt = seconds === null ? null : now + seconds;
  const isLong = seconds !== null && seconds > LONGEST_PLAN;
  const usd = parsed && prices ? formatUsd(toUsd(parsed, asset.decimals, prices[symbol])) : null;

  const blocker = (() => {
    if (wrongNetwork) return `Switch to ${NETWORK_CONFIG.name} first`;
    if (isPaused) return 'Vault paused';
    if (!amount) return 'Enter an amount';
    if (!parsed) return 'Enter a valid amount';
    if (insufficient) return `Not enough ${symbol}`;
    if (seconds === null) return 'Choose how long to lock';
    return null;
  })();

  const openReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (blocker) return;
    setError(null);
    setAcceptedLong(false);
    setReviewing(true);
  };

  const confirm = async () => {
    if (!parsed || seconds === null) return;
    setError(null);
    try {
      const hash = await deposit(symbol, parsed, BigInt(seconds));
      setReceipt({ hash, amount, symbol, unlockAt: Date.now() / 1000 + seconds });
    } catch (err) {
      console.error('Deposit failed:', err);
      setError(getTxErrorMessage(err, 'Could not create the lock. Please try again.'));
    }
  };

  const closeSheet = () => {
    setReviewing(false);
    if (receipt) {
      setReceipt(null);
      setAmount('');
      onCreated?.();
    }
  };

  return (
    <form onSubmit={openReview}>
      <h2 className="font-display text-2xl font-bold tracking-tight">New lock</h2>

      <fieldset className="mt-5">
        <legend className="sr-only">Asset</legend>
        <div className="grid grid-cols-3">
          {ASSET_LIST.map((a) => {
            const active = a.symbol === symbol;
            return (
              <button
                key={a.symbol}
                type="button"
                onClick={() => {
                  setSymbol(a.symbol);
                  setAmount('');
                }}
                aria-pressed={active}
                className={cn(
                  'flex h-12 items-center justify-center gap-2 border-b-2 text-sm font-semibold transition-colors duration-200',
                  active ? 'border-brand text-foreground' : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <AssetIcon asset={a} className="h-6 w-6 text-xs" />
                {a.symbol}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6">
        <label htmlFor="amount" className="text-sm font-semibold">
          Amount
        </label>
        <div
          className={cn(
            'mt-1 flex items-baseline gap-2 border-b-2 transition-colors duration-200',
            insufficient ? 'border-destructive' : 'border-input focus-within:border-brand'
          )}
        >
          <input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(sanitizeAmountInput(e.target.value, asset.decimals))}
            className="h-16 w-0 min-w-0 flex-1 bg-transparent font-display text-5xl font-bold tracking-tight tabular outline-none placeholder:text-muted-foreground/40"
          />
          <span className="text-lg font-semibold text-muted-foreground">{symbol}</span>
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="tabular">
            {balance === undefined ? '' : `${formatAmount(balance, asset.decimals, asset.displayDecimals)} ${symbol} in wallet`}
            {usd && symbol !== 'USDC' && ` · ${usd}`}
          </span>
          {/* ETH max is left out on purpose: the wallet needs some ETH for gas. */}
          {symbol !== 'ETH' && balance !== undefined && balance > 0n && (
            <button
              type="button"
              onClick={() => setAmount(formatAmount(balance, asset.decimals, asset.decimals).replace(/,/g, ''))}
              className="-mr-2 h-11 shrink-0 rounded-lg px-2 font-semibold text-brand transition-colors duration-200 hover:bg-secondary"
            >
              Use all
            </button>
          )}
        </div>
      </div>

      <DurationPicker value={choice} onChange={setChoice} limits={limits} error={durationError} />

      {unlockAt !== null && (
        <p className="mt-6 flex items-baseline justify-between gap-3 border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">Unlocks on</span>
          <span className="font-display text-xl font-bold">{formatShortDate(unlockAt)}</span>
        </p>
      )}

      <button type="submit" disabled={!!blocker || isBusy} className={cn(primaryButton, 'mt-5')}>
        {blocker ?? 'Review lock'}
      </button>

      <Sheet
        open={reviewing}
        onOpenChange={(open) => !open && closeSheet()}
        locked={isBusy}
        title={receipt ? 'Your savings are locked' : 'Review your lock'}
      >
        {receipt ? (
          <div className="pt-5">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-brand-foreground">
              <Check className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <p className="mt-4 text-lg">
              {receipt.amount} {receipt.symbol} will be ready to withdraw on {formatShortDate(receipt.unlockAt)}.
            </p>
            <a
              href={explorerTxUrl(receipt.hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex h-11 items-center text-sm font-semibold text-brand underline underline-offset-4"
            >
              View transaction
            </a>
            <button type="button" onClick={closeSheet} className={cn(primaryButton, 'mt-4')}>
              Done
            </button>
          </div>
        ) : (
          seconds !== null &&
          unlockAt !== null && (
            <div className="pt-4">
              <p className="font-display text-4xl font-bold tracking-tight tabular">
                {amount} <span className="text-2xl text-muted-foreground">{symbol}</span>
              </p>
              {usd && symbol !== 'USDC' && <p className="mt-1 text-sm text-muted-foreground">About {usd}</p>}

              <dl className="mt-5 divide-y divide-border border-y border-border text-sm">
                {[
                  ['Locked for', describeLock(seconds)],
                  ['Unlocks on', formatShortDate(unlockAt)],
                  ['Withdraw early', 'No'],
                  ['Interest', 'None'],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>

              {isLong && (
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={acceptedLong}
                    disabled={isBusy}
                    onChange={(e) => setAcceptedLong(e.target.checked)}
                    className="h-6 w-6 shrink-0 accent-brand"
                  />
                  <span className="pt-0.5">I understand I can’t withdraw this for {describeLock(seconds)}.</span>
                </label>
              )}

              {error && (
                <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </p>
              )}

              <button type="button" onClick={confirm} disabled={isBusy || !!blocker || (isLong && !acceptedLong)} className={cn(primaryButton, 'mt-5')}>
                {isBusy && <Loader2 className="h-5 w-5 animate-spin" />}
                {isBusy ? (pending?.step === 'approve' ? `Approve ${symbol} in your wallet` : 'Confirm in your wallet') : `Lock ${amount} ${symbol}`}
              </button>
            </div>
          )
        )}
      </Sheet>
    </form>
  );
}
