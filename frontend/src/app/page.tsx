'use client';

import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { History, Plus, Vault } from 'lucide-react';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { DepositForm } from '@/components/DepositForm';
import { MyDeposits, type LockView } from '@/components/MyDeposits';
import { Balance } from '@/components/Balance';
import { StatusBanner } from '@/components/StatusBanner';
import { Footer } from '@/components/Footer';
import { useLocks, usePortfolio } from '@/hooks/useContract';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/utils';

type View = 'new' | LockView;

export default function Home() {
  const { isConnected } = useAccount();

  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main>{isConnected ? <Dashboard /> : <Hero />}</main>
      {/* Keeps the footer clear of the fixed mobile nav. */}
      <div className={cn('mt-auto', isConnected && 'pb-20 lg:pb-0')}>
        <Footer />
      </div>
    </div>
  );
}

function Dashboard() {
  const portfolio = usePortfolio();
  const { locks, isLoading: locksLoading } = useLocks(portfolio.depositCount);
  const now = useNow();
  const [chosen, setView] = useState<View | null>(null);

  // Connecting swaps the landing page for this one, so don't keep its scroll position.
  // Braces matter: newer browsers return a promise from scrollTo, which React would treat as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Runs after the new view renders, so it isn't undone by the browser's scroll anchoring.
  useEffect(() => {
    if (chosen && window.matchMedia('(max-width: 1023px)').matches) window.scrollTo({ top: 0 });
  }, [chosen]);

  const open = locks.filter((l) => !l.isWithdrawn);
  const readyCount = open.filter((l) => now >= l.unlockTime).length;
  const upcoming = open.filter((l) => now < l.unlockTime).map((l) => l.unlockTime);
  const nextUnlock = upcoming.length ? Math.min(...upcoming) : null;

  // Until the user picks a tab, new savers land on the form and everyone else on their savings.
  const view: View = chosen ?? (portfolio.depositCount === 0 && !portfolio.isLoading ? 'new' : 'open');

  return (
    <>
      <div className={cn('lg:block', view === 'open' ? 'block' : 'hidden')}>
        <Balance
          locked={portfolio.locked}
          activeCount={portfolio.activeCount}
          readyCount={readyCount}
          nextUnlock={nextUnlock}
          isLoading={portfolio.isLoading}
        />
      </div>

      <div className="container flex flex-col gap-8 pb-12 pt-6 lg:pt-12">
        <StatusBanner />
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-20">
          <div className={cn('min-w-0 lg:block', view === 'new' ? 'hidden' : 'block')}>
            <MyDeposits
              locks={locks}
              isLoading={portfolio.isLoading || locksLoading}
              view={view === 'closed' ? 'closed' : 'open'}
              onViewChange={setView}
              onStart={() => setView('new')}
            />
          </div>
          <div className={cn('min-w-0 lg:block', view === 'new' ? 'block' : 'hidden')}>
            <DepositForm onCreated={() => setView('open')} />
          </div>
        </div>
      </div>

      <MobileNav view={view} onChange={setView} readyCount={readyCount} />
    </>
  );
}

function MobileNav({ view, onChange, readyCount }: { view: View; onChange: (v: View) => void; readyCount: number }) {
  const items = [
    { id: 'open' as const, label: 'Savings', icon: Vault },
    { id: 'new' as const, label: 'New lock', icon: Plus },
    { id: 'closed' as const, label: 'History', icon: History },
  ];

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-safe lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-3">
        {items.map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors duration-200',
                active ? 'text-brand' : 'text-muted-foreground'
              )}
            >
              {active && <span className="absolute inset-x-8 top-0 h-0.5 bg-brand" />}
              <span className="relative">
                <item.icon className="h-6 w-6" strokeWidth={active ? 2.25 : 1.75} />
                {item.id === 'open' && readyCount > 0 && (
                  <span className="absolute -right-3 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-brand-foreground">
                    {readyCount}
                    <span className="sr-only"> ready</span>
                  </span>
                )}
              </span>
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
