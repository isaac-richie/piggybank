'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Header wallet control, styled for the dark header bar. */
export function WalletButton() {
  return (
    <ConnectButton.Custom>
      {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
        const connected = mounted && account && chain;
        const wrong = connected && chain.unsupported;
        return (
          <button
            type="button"
            disabled={!mounted}
            onClick={!connected ? openConnectModal : wrong ? openChainModal : openAccountModal}
            className={cn(
              'inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors duration-200',
              connected && !wrong ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white text-ink hover:bg-white/85'
            )}
          >
            {!connected ? 'Connect wallet' : wrong ? 'Switch network' : account.displayName}
            {connected && !wrong && <ChevronDown className="h-4 w-4 opacity-70" />}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
