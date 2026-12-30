import { NETWORK_CONFIG } from '@/lib/contracts';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border">
      <p className="container py-8 text-sm text-muted-foreground">
        A smart contract on {NETWORK_CONFIG.name}, not a bank. No interest, not insured.
      </p>
    </footer>
  );
}
