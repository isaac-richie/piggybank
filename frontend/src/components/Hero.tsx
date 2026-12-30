'use client';

import { useEffect, useState } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { ArrowRight } from 'lucide-react';
import { IS_TESTNET, LOCK_DURATIONS, NETWORK_CONFIG } from '@/lib/contracts';
import { useLockLimits } from '@/hooks/useContract';
import { describeLock } from '@/lib/lock-duration';
import { cn, formatShortDate } from '@/lib/utils';

const PLANS = Object.entries(LOCK_DURATIONS);

export function Hero() {
  const limits = useLockLimits();
  const steps = [
    { title: 'Pick an asset', body: 'USDC, ETH or WBTC, straight from your wallet.' },
    {
      title: 'Choose a lock',
      body: limits
        ? `3, 6, 9 or 12 months, or your own length from ${describeLock(limits.min)} to ${describeLock(limits.max)}. Add more until it unlocks.`
        : '3, 6, 9 or 12 months. Add more until it unlocks.',
    },
    { title: 'Withdraw at unlock', body: 'Take it to your wallet, or send it to another one.' },
  ];

  return (
    <>
      <section className="bg-ink text-white">
        <div className="container grid gap-12 pb-12 pt-10 sm:pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-20 lg:pb-20 lg:pt-24">
          <div className="animate-fade-up">
            <h1 className="font-display text-[min(2.75rem,10.6vw)] font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Lock your crypto.
              <br />
              Keep your promise.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/80">
              Put USDC, ETH or WBTC away for a fixed time. The smart contract holds you to it.
            </p>
            <div className="mt-8 grid sm:justify-start">
              <ConnectButton.Custom>
                {({ openConnectModal, mounted }) => (
                  <button
                    type="button"
                    onClick={openConnectModal}
                    disabled={!mounted}
                    className="inline-flex h-14 items-center justify-center gap-2 rounded-lg bg-white px-6 text-base font-semibold text-ink transition-colors duration-200 hover:bg-white/85"
                  >
                    Connect wallet to start
                    <ArrowRight className="h-5 w-5" />
                  </button>
                )}
              </ConnectButton.Custom>
            </div>
          </div>

          <UnlockDate />
        </div>
      </section>

      <section id="how-it-works" className="container scroll-mt-20 py-12 sm:py-20">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
        <ol className="mt-8 grid border-t-2 border-foreground md:grid-cols-3 md:gap-12">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-5 border-b border-border py-6 md:block md:border-0">
              <span className="w-5 shrink-0 font-display text-3xl font-bold leading-none text-brand">{i + 1}</span>
              <div className="md:mt-4">
                <h3 className="font-display text-xl font-bold leading-tight">{step.title}</h3>
                <p className="mt-1.5 max-w-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-12 md:mt-16">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">Before you lock</h2>
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {[
                'You can’t withdraw before the unlock date.',
                'You get back exactly what you put in. There’s no interest.',
              ].map((line) => (
                <li key={line} className="py-3.5 leading-snug">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {IS_TESTNET && <p className="mt-8 text-sm text-muted-foreground">You’re on {NETWORK_CONFIG.name}, a test network.</p>}
      </section>
    </>
  );
}

/** Lets visitors try a plan and see the real date it would open. */
function UnlockDate() {
  const [seconds, setSeconds] = useState<number>(PLANS[1][1]);
  // Set after mount: the page is prerendered, so a date from build time would be wrong.
  const [today, setToday] = useState<number | null>(null);
  useEffect(() => setToday(Math.floor(Date.now() / 1000)), []);

  return (
    <div className="border-t border-white/25 pt-5">
      <p id="unlock-label" className="text-sm text-white/75">
        Lock today for
      </p>
      <div role="group" aria-labelledby="unlock-label" className="mt-2 grid grid-cols-4">
        {PLANS.map(([label, value]) => {
          const active = value === seconds;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              aria-label={label}
              onClick={() => setSeconds(value)}
              className={cn(
                'h-16 border-b-2 text-left transition-colors duration-200',
                active ? 'border-white' : 'border-white/25 text-white/70 hover:text-white'
              )}
            >
              <span className="block font-display text-2xl font-bold leading-tight">{label.split(' ')[0]}</span>
              <span className="block text-xs">months</span>
            </button>
          );
        })}
      </div>
      <p className="mt-5 text-sm text-white/75">It opens on</p>
      <p aria-live="polite" className="min-h-12 font-display text-4xl font-bold tracking-tight tabular">
        {today === null ? '' : formatShortDate(today + seconds)}
      </p>
    </div>
  );
}
